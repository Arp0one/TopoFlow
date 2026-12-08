import { useState } from "react";
import { AlertTriangle, Download, History, FolderOpen, Network, Plus, Trash2, Upload } from "lucide-react";
import type { Project } from "../domain/model";
import { t, type Language } from "../i18n";
import { fileSavingSupported } from "../persistence/projectFile";
import { repository, type UnreadableProject } from "../persistence/storage";
import { download, fileName } from "../shared/lib/download";
import { Modal } from "../shared/ui/Modal";

/**
 * « Mes projets »: the projects saved in this browser, to open or delete, the ones that no longer
 * load (offered as a download), and erasing every TopoFlow data of the browser. Each deletion is
 * confirmed; the open project cannot be deleted from here.
 */
export function ProjectsDialog({
  project,
  initialProjects,
  initialUnreadable,
  readOnly,
  language,
  onClose,
  onNew,
  onImport,
  onOpenFile,
  onOpen,
  onEraseAll,
  onHistory,
  onError,
}: {
  /** The project being edited. */
  project: Project;
  initialProjects: Project[];
  initialUnreadable: UnreadableProject[];
  readOnly: boolean;
  language: Language;
  onClose: () => void;
  onNew: () => void;
  onImport: () => void;
  /** Opens a project from a file, which it then stays saved in. */
  onOpenFile: () => void;
  onOpen: (project: Project) => void;
  /** Erases every project, logo and preference of this browser. */
  onEraseAll: () => Promise<void>;
  /** Opens the earlier versions of the current project. */
  onHistory: () => void;
  onError: (message: string) => void;
}) {
  const [projects, setProjects] = useState(initialProjects);
  const [unreadable, setUnreadable] = useState(initialUnreadable);
  const [pendingErase, setPendingErase] = useState<{ id: string; name: string } | "all">();
  const erase = async () => {
    const target = pendingErase;
    setPendingErase(undefined);
    try {
      if (target === "all") return await onEraseAll();
      if (!target) return;
      await repository.deleteProject(target.id);
      const stored = await repository.list();
      setProjects(stored.projects);
      setUnreadable(stored.unreadable);
    } catch {
      onError("Suppression impossible dans le stockage local.");
    }
  };
  const deleteButton = (target: { id: string; name: string }, disabled: boolean, title: string) => (
    <button
      type="button"
      className="icon-button project-delete"
      disabled={disabled}
      aria-label={`${t("Supprimer le projet")} ${target.name}`}
      title={title}
      onClick={() => setPendingErase(target)}
    >
      <Trash2 size={16} />
    </button>
  );
  return (
    <Modal title={t("Mes projets")} onClose={onClose} wide>
      <div className="modal-body">
        <div className="modal-actions">
          <button className="primary" disabled={readOnly} onClick={onNew}>
            <Plus size={17} /> {t("Nouveau projet")}{" "}
          </button>
          {fileSavingSupported() && (
            <button className="secondary" disabled={readOnly} onClick={onOpenFile}>
              <FolderOpen size={16} /> {t("Ouvrir un fichier")}
            </button>
          )}
          <button className="secondary" disabled={readOnly} onClick={onImport}>
            <Upload size={16} /> {t("Importer JSON")}{" "}
          </button>
          <button className="secondary" onClick={onHistory}>
            <History size={16} /> {t("Historique")}
          </button>
        </div>
        <div className="project-list">
          {projects.map((p) => (
            <div key={p.id} className="project-row">
              <button className="project-open" onClick={() => onOpen(p)}>
                <span className="project-symbol">
                  <Network size={23} />
                </span>
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {p.devices.length} {t("équipements · Modifié le")}{" "}
                    {new Date(p.updatedAt).toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB")}
                  </small>
                </span>
                {project.id === p.id ? <span className="project-tag">{t("Ouvert")}</span> : <FolderOpen size={17} />}
              </button>
              {/* The open project is not deleted from here: create or open another one first. */}
              {deleteButton(
                p,
                readOnly || project.id === p.id,
                project.id === p.id ? t("Ouvrez un autre projet pour supprimer celui-ci.") : `${t("Supprimer le projet")} ${p.name}`,
              )}
            </div>
          ))}
          {unreadable.map((p, index) => (
            <div key={p.id || `unreadable-${index}`} className="project-row">
              <button
                className="project-open project-unreadable"
                title={t("Télécharger une copie")}
                onClick={() =>
                  download(new Blob([JSON.stringify(p.record, null, 2)], { type: "application/json" }), `${fileName(p.name)}.topoflow.json`)
                }
              >
                <span className="project-symbol">
                  <AlertTriangle size={23} />
                </span>
                <span>
                  <strong>{p.name}</strong>
                  <small>{t("Projet illisible : téléchargez une copie pour la conserver.")}</small>
                </span>
                <Download size={17} />
              </button>
              {p.id && deleteButton(p, readOnly, `${t("Supprimer le projet")} ${p.name}`)}
            </div>
          ))}
        </div>
        {pendingErase === "all" ? (
          // Erasing everything replaces its own button: what goes, then the two choices.
          <div className="project-erase-confirm" role="alertdialog" aria-label={t("Confirmer la suppression")}>
            <div className="project-erase-message">
              <AlertTriangle size={20} aria-hidden="true" />
              <p>
                <strong>{t("Vous êtes sur le point de tout effacer.")}</strong> {t("Projets, logos et préférences seront supprimés.")}
              </p>
            </div>
            <div className="project-erase-actions">
              <button type="button" className="secondary" onClick={() => setPendingErase(undefined)}>
                {t("Annuler")}
              </button>
              <button type="button" className="danger-button" onClick={() => void erase()}>
                {t("Tout effacer")}
              </button>
            </div>
          </div>
        ) : (
          <>
            {pendingErase && (
              <div className="project-erase-confirm" role="alertdialog" aria-label={t("Confirmer la suppression")}>
                <p>{`${t("Supprimer le projet")} « ${pendingErase.name} » ? ${t("Cette action ne peut pas être annulée.")}`}</p>
                <div className="project-erase-actions">
                  <button type="button" className="secondary" onClick={() => setPendingErase(undefined)}>
                    {t("Annuler")}
                  </button>
                  <button type="button" className="danger-button" onClick={() => void erase()}>
                    {t("Supprimer")}
                  </button>
                </div>
              </div>
            )}
            <button
              type="button"
              className="project-erase-all"
              disabled={readOnly}
              title={t("Projets, logos et préférences de TopoFlow uniquement : le reste du navigateur n’est pas touché.")}
              onClick={() => setPendingErase("all")}
            >
              <Trash2 size={15} /> {t("Supprimer toutes les données")}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

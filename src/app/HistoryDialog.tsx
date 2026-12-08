import { useEffect, useState } from "react";
import type { Project } from "../domain/model";
import { diffProjects } from "../domain/projectDiff";
import { t, type Language } from "../i18n";
import { repository, type ProjectVersion } from "../persistence/storage";
import { Modal } from "../shared/ui/Modal";

/** Earlier versions of the project: what changed since each one, and how to go back to it. */
export function HistoryDialog({
  project,
  language,
  onRestore,
  onClose,
}: {
  project: Project;
  language: Language;
  onRestore: (version: Project) => void;
  onClose: () => void;
}) {
  const [versions, setVersions] = useState<ProjectVersion[]>();
  const [open, setOpen] = useState<ProjectVersion>();
  useEffect(() => {
    void repository.versions(project.id).then(setVersions);
  }, [project.id]);
  const diff = open && diffProjects(open.project, project);
  const nothing = diff && !diff.added.length && !diff.removed.length && !diff.changed.length && !diff.cables.added && !diff.cables.removed;
  const when = (at: string) => new Date(at).toLocaleString(language === "fr" ? "fr-FR" : "en-GB", { dateStyle: "short", timeStyle: "short" });
  return (
    <Modal title={t("Historique des versions")} onClose={onClose}>
      <div className="modal-body history-dialog">
        {versions?.length === 0 && <p className="muted">{t("Aucune version pour l’instant : elles s’ajoutent au fil de vos modifications.")}</p>}
        <ul>
          {versions?.map((version) => (
            <li key={version.at}>
              <button type="button" className={open === version ? "active" : ""} onClick={() => setOpen(version)}>
                <strong>{when(version.at)}</strong>
                <small>
                  {version.project.devices.length} {t("équipement(s)")}
                </small>
              </button>
            </li>
          ))}
        </ul>
        {open && diff && (
          <section aria-label={t("Différences avec la version actuelle")}>
            <h3>{t("Depuis cette version")}</h3>
            {nothing && <p className="muted">{t("Aucune différence sur les équipements et les câbles.")}</p>}
            {diff.added.length > 0 && (
              <p>
                {t("Ajoutés :")} {diff.added.join(", ")}
              </p>
            )}
            {diff.removed.length > 0 && (
              <p>
                {t("Retirés :")} {diff.removed.join(", ")}
              </p>
            )}
            {diff.changed.length > 0 && (
              <p>
                {t("Modifiés :")} {diff.changed.join(", ")}
              </p>
            )}
            {(diff.cables.added > 0 || diff.cables.removed > 0) && (
              <p>
                {t("Câbles :")} +{diff.cables.added} / −{diff.cables.removed}
              </p>
            )}
            <button type="button" className="primary" onClick={() => onRestore(open.project)}>
              {t("Restaurer cette version")}
            </button>
          </section>
        )}
      </div>
    </Modal>
  );
}

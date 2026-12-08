import { t } from "../i18n";
import { Modal } from "../shared/ui/Modal";
import type { useProject } from "../state/useProject";
import type { useProjectFile } from "./useProjectFile";

type Keep = "mine" | "theirs";

function ConflictDialog({
  title,
  explanation,
  theirsLabel,
  onKeep,
  onClose,
}: {
  title: string;
  explanation: string;
  theirsLabel: string;
  onKeep: (keep: Keep) => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="modal-body">
        <p>{explanation}</p>
        <p className="muted">{t("L’autre version restera dans « Mes projets », « Historique ».")}</p>
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={() => onKeep("theirs")}>
            {theirsLabel}
          </button>
          <button type="button" className="primary" onClick={() => onKeep("mine")}>
            {t("Garder ma version")}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** The project changed in two places at once, another tab or its file: nothing is overwritten before the person chooses. */
export function ConflictDialogs({
  store,
  file,
  setError,
  setNotice,
}: {
  store: ReturnType<typeof useProject>;
  file: ReturnType<typeof useProjectFile>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  if (store.conflict)
    return (
      <ConflictDialog
        title={t("Projet modifié dans un autre onglet")}
        explanation={t("Ce projet a été modifié en même temps dans un autre onglet. Vos derniers changements ne sont pas encore enregistrés.")}
        theirsLabel={t("Prendre la version de l’autre onglet")}
        onKeep={(keep) => void store.resolveConflict(keep)}
        onClose={store.dismissConflict}
      />
    );
  if (!file.asking) return null;
  const resolve = async (keep: Keep) => {
    try {
      const done = await file.resolveChange(keep, store.commit);
      if (done && keep === "theirs") setNotice("Version du fichier ouverte. Ctrl / ⌘ Z pour annuler.");
    } catch (problem) {
      console.error("TopoFlow: the changed file could not be handled.", problem);
      setError("Le fichier n’a pas pu être lu comme un projet TopoFlow. Votre version est intacte dans ce navigateur.");
    }
  };
  return (
    <ConflictDialog
      title={t("Fichier modifié ailleurs")}
      explanation={`${t("Ce fichier a changé depuis le dernier enregistrement de TopoFlow (autre ordinateur, collègue ou programme) :")} ${file.name}`}
      theirsLabel={t("Ouvrir la version du fichier")}
      onKeep={(keep) => void resolve(keep)}
      onClose={() => file.ask(false)}
    />
  );
}

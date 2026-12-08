import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, FileJson, FolderOpen, Save, Unlink } from "lucide-react";
import { t } from "../i18n";
import { fileSavingSupported } from "../persistence/projectFile";
import type { ProjectFileStatus } from "./useProjectFile";

/** What can be done with the project's file, under the « Enregistré » status. */
function FileMenu({
  saving,
  fileName,
  onSaveAs,
  onOpenFile,
  onUnlink,
}: {
  saving: boolean;
  fileName?: string;
  onSaveAs: () => void;
  onOpenFile: () => void;
  onUnlink: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);
  const hint = saving ? t("Enregistrement…") : `${t("Enregistré dans")} ${fileName}`;
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <div className="save-menu" ref={root}>
      <button
        type="button"
        className={`save-status ${saving ? "is-saving" : "is-saved"}`}
        aria-label={hint}
        aria-expanded={open}
        title={hint}
        onClick={() => setOpen(!open)}
      >
        <i className="save-dot" aria-hidden="true" />
        <span>{saving ? t("En cours…") : t("Enregistré")}</span>
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && (
        <div className="save-menu-list" role="menu" aria-label={t("Fichier du projet")}>
          <p className="save-menu-file">
            <FileJson size={15} aria-hidden="true" />
            <span title={fileName}>{fileName}</span>
          </p>
          <button type="button" role="menuitem" onClick={choose(onSaveAs)}>
            <Save size={15} aria-hidden="true" />
            {t("Enregistrer sous…")}
          </button>
          <button type="button" role="menuitem" onClick={choose(onOpenFile)}>
            <FolderOpen size={15} aria-hidden="true" />
            {t("Ouvrir un fichier")}
          </button>
          <button type="button" role="menuitem" onClick={choose(onUnlink)}>
            <Unlink size={15} aria-hidden="true" />
            {t("Dissocier ce fichier")}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Where the project really is, in the project zone of the header:
 * - not in a file yet: « Enregistrer sous… », a click asks where to save;
 * - saved in its file: « Enregistré », a click opens the file menu (a pulsing dot while writing);
 * - browsers without file saving: nothing, the Exporter button does the job;
 * - a clear message when something needs the user.
 * Each state keeps one width while the user works (see `.save-status`): the header must not move.
 */
export function SaveStatus({
  state,
  fileStatus,
  fileName,
  backupDue,
  onChooseFile,
  onOpenFile,
  onUnlink,
  onReconnect,
  onFileChanged,
}: {
  /** `useProject`'s save state (the browser copy). */
  state: string;
  fileStatus: ProjectFileStatus;
  fileName?: string;
  backupDue: boolean;
  onChooseFile: () => void;
  onOpenFile: () => void;
  onUnlink: () => void;
  onReconnect: () => void;
  onFileChanged: () => void;
}) {
  if (state === "Chargement…") return null;
  if (state === "Échec de sauvegarde") {
    const hint = t("Le projet n’a pas pu être enregistré dans ce navigateur. Exportez une copie JSON par sécurité.");
    return (
      <span className="save-status is-error" role="alert" title={hint}>
        <AlertTriangle size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>{t("Échec de l’enregistrement")}</span>
      </span>
    );
  }
  if (fileStatus === "failed") {
    const hint = t("Le fichier du projet n’a pas pu être écrit (déplacé ou supprimé ?). Cliquez pour en choisir un autre.");
    return (
      <button type="button" className="save-status is-error" aria-label={hint} title={hint} onClick={onChooseFile}>
        <AlertTriangle size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>{t("Fichier inaccessible")}</span>
      </button>
    );
  }
  if (fileStatus === "changed") {
    const hint = `${t("Le fichier a été modifié ailleurs. Cliquez pour choisir la version à garder :")} ${fileName}`;
    return (
      <button type="button" className="save-status is-error" aria-label={hint} title={hint} onClick={onFileChanged}>
        <AlertTriangle size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>{t("Fichier modifié ailleurs")}</span>
      </button>
    );
  }
  if (fileStatus === "permission") {
    const hint = `${t("Le navigateur demande votre accord pour continuer à enregistrer dans")} ${fileName}.`;
    return (
      <button type="button" className="save-status is-saved is-due" aria-label={hint} title={hint} onClick={onReconnect}>
        <i className="save-dot" aria-hidden="true" />
        <span>{t("Autoriser")}</span>
      </button>
    );
  }
  if (fileStatus !== "none") {
    return (
      <FileMenu
        saving={state !== "Enregistré sur cet appareil" || fileStatus === "writing"}
        fileName={fileName}
        onSaveAs={onChooseFile}
        onOpenFile={onOpenFile}
        onUnlink={onUnlink}
      />
    );
  }
  // Firefox and Safari cannot write in a file: the Exporter button is the way to save there.
  if (!fileSavingSupported()) return null;
  const due = backupDue ? "is-due" : "is-unlinked";
  const hint = t("Le projet est seulement dans ce navigateur. Cliquez pour choisir où l’enregistrer sur votre ordinateur.");
  return (
    <button type="button" className={`save-status is-saved ${due}`} aria-label={hint} title={hint} onClick={onChooseFile}>
      <Save size={15} aria-hidden="true" />
      <span>{t("Enregistrer sous…")}</span>
    </button>
  );
}

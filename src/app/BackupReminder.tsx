import { useEffect, useRef, useState } from "react";
import type { Project } from "../domain/model";
import { t, useLanguage } from "../i18n";
import { editsSinceBackup, lastBackup, needsBackup, recordEdit, snoozeBackupReminder } from "../persistence/backup";

/** Bursts of changes (typing a name, dragging) count as one modification. */
const EDIT_SETTLE_MS = 1500;

/** Shared by the Export button badge and the export dialog note, so snoozing hides both. */
export function useBackupReminder(project: Project) {
  const [, setTick] = useState(0);
  const seen = useRef({ id: project.id, updatedAt: project.updatedAt });
  useEffect(() => {
    const previous = seen.current;
    seen.current = { id: project.id, updatedAt: project.updatedAt };
    // Opening or importing another project is not a modification.
    if (previous.id !== project.id || previous.updatedAt === project.updatedAt) return;
    const timer = setTimeout(() => {
      recordEdit(project.id);
      setTick((n) => n + 1);
    }, EDIT_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [project.id, project.updatedAt]);
  return {
    due: needsBackup(project),
    edits: editsSinceBackup(project.id),
    lastExport: lastBackup(project.id),
    snooze: () => {
      snoozeBackupReminder(project.id);
      setTick((n) => n + 1);
    },
  };
}

/** One discreet line under the download button: when the project was last saved that way. */
export function LastExportNote({ id, due, lastExport, onSnooze }: { id: string; due: boolean; lastExport: string | null; onSnooze: () => void }) {
  const language = useLanguage();
  const locale = language === "fr" ? "fr-FR" : "en-GB";
  const saved = lastExport ? new Date(lastExport) : undefined;
  return (
    <small id={id} className={`export-last-copy ${due ? "is-due" : ""}`}>
      {saved
        ? `${t("Dernière sauvegarde : le")} ${saved.toLocaleDateString(locale)} ${t("à")} ${saved.toLocaleTimeString(locale, { timeStyle: "short" })}`
        : t("Pas encore sauvegardé")}
      {due && (
        <>
          {" · "}
          <button type="button" className="text-button" onClick={onSnooze}>
            {t("Me le rappeler plus tard")}
          </button>
        </>
      )}
    </small>
  );
}

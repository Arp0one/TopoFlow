import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { t } from "../../i18n";
import type { CustomIcon, Project } from "../../domain/model";
import { importIcon, LOGO_ACCEPT } from "./images";

const MAX_LOGOS = 100;

/**
 * "Import logos" button of the logo field: click to pick one or several files, or drop images on
 * it (the zone lights up while files are dragged over). Valid files are imported together (one
 * undo step); refused ones are listed with their reason.
 */
export function LogoImportButton({
  project,
  onImported,
  onError,
}: {
  project: Project;
  onImported: (icons: CustomIcon[]) => void;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const full = project.icons.length >= MAX_LOGOS;
  const importFiles = async (list?: FileList | null) => {
    const files = [...(list ?? [])];
    if (!files.length) return;
    if (full) return onError("Limite de 100 logos atteinte.");
    const room = MAX_LOGOS - project.icons.length;
    setBusy(true);
    const icons: CustomIcon[] = [];
    const refused: { name: string; reason: string }[] = [];
    try {
      for (const file of files.slice(0, room)) {
        try {
          icons.push(await importIcon(file));
        } catch (error) {
          refused.push({ name: file.name, reason: error instanceof Error ? error.message : "Import impossible." });
        }
      }
    } finally {
      setBusy(false);
    }
    if (icons.length) onImported(icons);
    const skipped = files.length - Math.min(files.length, room);
    if (files.length === 1 && refused.length) onError(refused[0].reason);
    else if (refused.length || skipped)
      onError(
        [
          ...refused.map(({ name, reason }) => `${name} : ${t(reason)}`),
          ...(skipped ? [`${skipped} ${t("fichier(s) au-delà de la limite de 100 logos.")}`] : []),
        ].join(" "),
      );
  };
  // The file input is created on demand: the page keeps a single permanent file input (project import).
  const pickFile = () => {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = LOGO_ACCEPT;
    picker.multiple = true;
    picker.addEventListener("change", () => void importFiles(picker.files), { once: true });
    picker.click();
  };
  const hasFile = (event: React.DragEvent) => event.dataTransfer.types.includes("Files");
  const hint = t("PNG, SVG ou JPG · 2 Mo maximum. Cliquez ou déposez une ou plusieurs images ici.");
  return (
    <div
      className={`logo-import-zone ${over ? "is-over" : ""}`}
      onDragEnter={(event) => {
        if (hasFile(event)) setOver(true);
      }}
      onDragOver={(event) => {
        if (!hasFile(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(event) => {
        if (!hasFile(event)) return;
        event.preventDefault();
        setOver(false);
        void importFiles(event.dataTransfer.files);
      }}
    >
      <button type="button" className="logo-import-cta" title={hint} aria-describedby="logo-import-hint" disabled={busy || full} onClick={pickFile}>
        <ImagePlus size={17} aria-hidden="true" />
        <span>{busy ? t("Import en cours…") : over ? t("Déposez les images ici") : t("Importer un logo")}</span>
      </button>
      <span id="logo-import-hint" className="sr-only">
        {hint}
      </span>
    </div>
  );
}

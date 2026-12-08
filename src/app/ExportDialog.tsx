import { Download, FileImage, FileJson, FileSpreadsheet, FileText, Network, Save, Share2 } from "lucide-react";
import type { Project } from "../domain/model";
import { RackPdfFields } from "../features/racks/RackPdfFields";
import type { RackPdfOptions } from "../features/workspace/rackPdfLayout";
import { TitleBlockFields } from "../features/workspace/TitleBlockFields";
import { t } from "../i18n";
import { MiniSwitch } from "../shared/ui/MiniSwitch";
import { Modal } from "../shared/ui/Modal";
import { LastExportNote } from "./BackupReminder";
import type { ExportFormat, Workspace } from "./exportActions";
import type { ExportViews } from "./useProjectExport";

type ExportItem = { format: ExportFormat; icon: typeof FileJson; title: string };

/** What the active workspace can be exported as (the full project JSON always comes first). */
function exportItems(workspace: Workspace, project: Project): ExportItem[] {
  const racks = project.devices.some((device) => device.type === "rack");
  const visual = (svgTitle: string): ExportItem[] => [
    { format: "svg", icon: Network, title: svgTitle },
    { format: "pdf", icon: FileText, title: "Document PDF" },
    { format: "png", icon: FileImage, title: "Image PNG" },
  ];
  const moduleTitle = {
    topology: "Sauvegarder seulement la topologie",
    racks: "Sauvegarder seulement les baies",
    plans: "Sauvegarder seulement ce plan",
  } as const;
  return [
    { format: "json", icon: FileJson, title: "Télécharger le projet" },
    ...(workspace !== "addressing" ? [{ format: "module-json" as const, icon: FileJson, title: moduleTitle[workspace] }] : []),
    ...(workspace === "topology" ? visual("Dessin SVG") : []),
    ...(workspace === "racks" && racks ? visual("Capture SVG") : []),
    ...(workspace === "plans" && project.plans.length ? visual("Capture SVG") : []),
    ...(workspace === "addressing" ? [{ format: "excel" as const, icon: FileSpreadsheet, title: "Plan d’adressage Excel" }] : []),
  ];
}

const dialogTitle: Record<Workspace, string> = {
  topology: "Exporter · Topologie",
  racks: "Exporter · Baies",
  addressing: "Exporter · Adressage",
  plans: "Exporter · Plans",
};
const moduleShort: Partial<Record<Workspace, string>> = {
  topology: "Seulement la topologie",
  racks: "Seulement les baies",
  plans: "Seulement ce plan",
};
const shareTitle: Record<Workspace, string> = {
  topology: "Partager le schéma",
  racks: "Partager les baies",
  plans: "Partager le plan",
  addressing: "Partager l’adressage",
};
const shareHint: Record<Workspace, string> = {
  topology: "Un document à lire ou à imprimer, tel que le schéma est affiché.",
  racks: "Un document à lire ou à imprimer : les baies vues de face.",
  plans: "Un document à lire ou à imprimer : le plan, ses murs et ses équipements.",
  addressing: "Un tableau à lire ou à imprimer, avec ses contrôles.",
};
// Visual and office formats of the active view, as compact buttons in a fixed order.
const formatOrder: ExportFormat[] = ["excel", "pdf", "png", "svg"];
const shortNames: Partial<Record<ExportFormat, string>> = { excel: "Excel", pdf: "PDF", png: "PNG", svg: "SVG" };
const formatKind: Partial<Record<ExportFormat, string>> = { excel: "Tableur", pdf: "Document", png: "Image", svg: "Dessin" };

/**
 * The export dialog answers two needs. « Sauvegarder le projet »: a file to open the project again
 * (the whole project, or the workspace alone). « Partager »: a document to read or print, in the
 * formats of the active workspace (with the rack or plan, the rack PDF layout and the title block).
 * The export itself is run by the editor (`onExport`).
 */
export function ExportDialog({
  project,
  workspace,
  readOnly,
  busy,
  backup,
  fileName,
  exportTarget,
  onExportTarget,
  onActivePlan,
  rackPdf,
  onRackPdf,
  redact,
  onRedact,
  views,
  onViews,
  commit,
  onExport,
  onClose,
}: {
  project: Project;
  workspace: Workspace;
  readOnly: boolean;
  /** An export is being prepared: buttons are disabled and the dialog stays open. */
  busy: boolean;
  backup: { due: boolean; lastExport: string | null; snooze: () => void };
  /** The file the project is saved in, if any. */
  fileName?: string;
  /** The rack (or "all") or the plan to export. */
  exportTarget: string;
  onExportTarget: (target: string) => void;
  onActivePlan: (planId: string) => void;
  rackPdf: RackPdfOptions;
  onRackPdf: (options: RackPdfOptions) => void;
  /** Customer version of a diagram export. */
  redact: boolean;
  onRedact: (redact: boolean) => void;
  /** The views of the diagram to export: one, or both in a PDF. */
  views: ExportViews;
  onViews: (views: ExportViews) => void;
  commit: (update: (p: Project) => Project) => void;
  onExport: (format: ExportFormat) => void;
  onClose: () => void;
}) {
  const racks = project.devices.filter((device) => device.type === "rack");
  const plans = project.plans;
  const items = exportItems(workspace, project);
  const moduleExport = items.find((item) => item.format === "module-json");
  const viewExports = items
    .filter((item) => item.format !== "json" && item.format !== "module-json")
    .sort((a, b) => formatOrder.indexOf(a.format) - formatOrder.indexOf(b.format))
    .map((item) => ({ ...item, short: shortNames[item.format] ?? item.title }));
  return (
    <Modal title={t(dialogTitle[workspace])} className="export-dialog" onClose={() => !busy && onClose()}>
      <div className="modal-body export-dialog-body">
        <section className="export-section" aria-labelledby="export-backup-title">
          <header className="export-section-head">
            <span className="export-section-icon" aria-hidden="true">
              <Save size={18} />
            </span>
            <div>
              <h3 id="export-backup-title">{t("Sauvegarder le projet")}</h3>
              <p className="export-section-hint">
                {fileName
                  ? `${t("Enregistré dans")} ${fileName}`
                  : t("Un fichier à garder en lieu sûr, pour rouvrir le projet plus tard ou sur un autre ordinateur.")}
              </p>
            </div>
          </header>
          <div className="export-save-actions">
            <button
              type="button"
              className="primary export-backup"
              disabled={busy}
              aria-describedby="export-last-copy"
              onClick={() => onExport("json")}
            >
              <Download size={17} aria-hidden="true" />
              {t("Télécharger le projet")}
            </button>
            {moduleExport && (
              <button
                type="button"
                className="secondary export-module"
                aria-label={t(moduleExport.title)}
                title={t(moduleExport.title)}
                disabled={busy || (workspace === "plans" && !plans.length)}
                onClick={() => onExport("module-json")}
              >
                {t(moduleShort[workspace] ?? "")}
              </button>
            )}
          </div>
          <LastExportNote id="export-last-copy" due={backup.due} lastExport={backup.lastExport} onSnooze={backup.snooze} />
        </section>
        {viewExports.length > 0 && (
          <section className="export-section" aria-labelledby="export-view-title">
            <header className="export-section-head">
              <span className="export-section-icon" aria-hidden="true">
                <Share2 size={18} />
              </span>
              <div>
                <h3 id="export-view-title">{t(shareTitle[workspace])}</h3>
                <p className="export-section-hint">{t(shareHint[workspace])}</p>
              </div>
            </header>
            {workspace === "racks" && racks.length > 1 && (
              <label className="field export-target">
                <span>{t("Baie à exporter")}</span>
                <select value={exportTarget} onChange={(event) => onExportTarget(event.target.value)}>
                  <option value="all">{t("Toutes les baies (export global)")}</option>
                  {racks.map((rack) => (
                    <option key={rack.id} value={rack.id}>
                      {rack.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {workspace === "plans" && plans.length > 1 && (
              <label className="field export-target">
                <span>{t("Plan à exporter")}</span>
                <select
                  value={exportTarget}
                  onChange={(event) => {
                    onExportTarget(event.target.value);
                    onActivePlan(event.target.value);
                  }}
                >
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {workspace === "racks" && racks.length > 0 && (
              <RackPdfFields
                value={rackPdf}
                rackIds={exportTarget === "all" || !racks.some((rack) => rack.id === exportTarget) ? racks.map((rack) => rack.id) : [exportTarget]}
                onChange={onRackPdf}
              />
            )}
            {workspace === "topology" && (
              <div className="export-views" role="radiogroup" aria-label={t("Vue à exporter")}>
                <span aria-hidden="true">{t("Vue à exporter")}</span>
                <div className="segmented">
                  {(
                    [
                      ["logical", "Logique"],
                      ["physical", "Physique"],
                      ["both", "Les deux"],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value} className={views === value ? "is-active" : ""}>
                      <input type="radio" name="export-views" value={value} checked={views === value} onChange={() => onViews(value)} />
                      {t(label)}
                    </label>
                  ))}
                </div>
                {views === "both" && <small>{t("Un PDF de deux pages : la vue logique puis la vue physique.")}</small>}
              </div>
            )}
            <div className="export-formats">
              {viewExports.map((item) => (
                <button
                  type="button"
                  className="export-format"
                  key={item.format}
                  aria-label={t(item.title)}
                  title={t(item.title)}
                  disabled={
                    busy ||
                    // Both views make a document of two pages: a PDF only.
                    (workspace === "topology" && views === "both" && item.format !== "pdf")
                  }
                  onClick={() => onExport(item.format)}
                >
                  <item.icon size={20} aria-hidden="true" />
                  <strong>{item.short}</strong>
                  <small>{t(formatKind[item.format] ?? "")}</small>
                </button>
              ))}
            </div>
            {viewExports.some((item) => item.format === "png" || item.format === "pdf") && (
              <TitleBlockFields project={project} commit={commit} readOnly={readOnly} />
            )}
            {workspace === "topology" && (
              <div className="export-redact">
                <MiniSwitch checked={redact} label={t("Version client")} onChange={onRedact} />
                <small>{t("Masque les adresses IP, numéros de série, MAC, liens et notes.")}</small>
                {/* Free text is the client's to read: what stays is said before sending. */}
                {redact && (
                  <small className="export-redact-kept" role="note">
                    {t("Restent visibles : VLAN, modèles, noms des zones et libellés des câbles. Relisez-les avant l’envoi.")}
                  </small>
                )}
              </div>
            )}
          </section>
        )}
        {busy && (
          <p role="status" className="export-busy">
            {t("Préparation de l’export…")}
          </p>
        )}
      </div>
    </Modal>
  );
}

import type { ReactNode } from "react";
import { ChevronDown, Download, Eye, Pencil, Presentation, Search } from "lucide-react";
import { t } from "../i18n";
import { LanguageMenu, ThemeToggle, type ThemePreference } from "../shared/ui/HeaderPreferences";
import { ProjectTitleEditor } from "./ProjectTitleEditor";

/** The releases of TopoFlow, with what each one changed. */
const RELEASES_URL = "https://github.com/Arp0one/TopoFlow/releases";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const searchShortcut = isMac ? "⌘ K" : "Ctrl K";

/**
 * The bar at the top of the app: logo, project name and save status, quick search, Edit /
 * Lecture, presentation mode, theme, language and the Exporter button (with its backup reminder).
 */
export function AppHeader({
  projectName,
  readOnly,
  saveStatus,
  onRename,
  onOpenProjects,
  onSearch,
  onToggleReadOnly,
  onPresent,
  theme,
  onThemeChange,
  backupDue,
  editsSinceBackup,
  onExport,
}: {
  projectName: string;
  readOnly: boolean;
  /** Shown right after the project name. */
  saveStatus: ReactNode;
  onRename: (name: string) => void;
  /** Opens « Mes projets ». */
  onOpenProjects: () => void;
  onSearch: () => void;
  onToggleReadOnly: () => void;
  onPresent: () => void;
  theme: ThemePreference;
  onThemeChange: (theme: ThemePreference) => void;
  /** Many changes since the last JSON export: the Exporter button shows a dot. */
  backupDue: boolean;
  editsSinceBackup: number;
  onExport: () => void;
}) {
  return (
    <header className="app-header">
      <div className="brand">
        <img className="brand-symbol" src="/logos/topoflow/topoflow-logo.png" alt="" />
        <span className="brand-name">
          Topo
          <span className="brand-light">Flow</span>
        </span>
        {/* The version leads to what each release brought. */}
        <a
          className="brand-version"
          href={RELEASES_URL}
          target="_blank"
          rel="noopener noreferrer"
          title={t("Voir les versions publiées")}
          aria-label={`${t("Version")} ${__APP_VERSION__} · ${t("Voir les versions publiées")}`}
        >
          v{__APP_VERSION__}
        </a>
      </div>
      <ProjectTitleEditor projectName={projectName} disabled={readOnly} onCommit={onRename} onOpenProjects={onOpenProjects}>
        {saveStatus}
      </ProjectTitleEditor>
      <button
        type="button"
        className="header-search"
        aria-label={t("Recherche rapide")}
        aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
        title={`${t("Recherche rapide")} (${searchShortcut})`}
        onClick={onSearch}
      >
        <Search size={17} aria-hidden="true" />
        <span className="header-search-label">{t("Rechercher…")}</span>
        <kbd>{searchShortcut}</kbd>
      </button>
      <div className="mode-switch" role="group" aria-label={t("Mode")}>
        <button type="button" aria-pressed={!readOnly} title={t("Modifier le projet")} onClick={() => readOnly && onToggleReadOnly()}>
          <Pencil size={16} aria-hidden="true" />
          <span>{t("Édition")}</span>
        </button>
        <button
          type="button"
          aria-pressed={readOnly}
          title={t("Consulter sans risque de modification")}
          onClick={() => !readOnly && onToggleReadOnly()}
        >
          <Eye size={16} aria-hidden="true" />
          <span>{t("Lecture")}</span>
        </button>
      </div>
      <button
        type="button"
        className="icon-button present-button"
        aria-label={t("Mode présentation")}
        title={t("Mode présentation")}
        onClick={onPresent}
      >
        <Presentation size={19} />
      </button>
      <ThemeToggle theme={theme} onThemeChange={onThemeChange} />
      <LanguageMenu />
      <button
        className="primary export-button"
        aria-label={t("Exporter")}
        title={backupDue ? `${t("Exporter")} · ${editsSinceBackup} ${t("modifications depuis la dernière sauvegarde")}` : t("Exporter")}
        onClick={onExport}
      >
        <Download size={17} />
        <span>{t("Exporter")}</span>
        <ChevronDown size={14} />
        {backupDue && <span className="export-badge" aria-hidden="true" />}
      </button>
    </header>
  );
}

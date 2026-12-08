import type { ReactNode } from "react";
import { ZoomControl } from "./ZoomControl";
import { t } from "../../i18n";
import { ToolMenu } from "../../shared/ui/ToolMenu";
import {
  Network,
  MousePointer2,
  Hand,
  Undo2,
  Redo2,
  Copy,
  Trash2,
  AlignStartVertical,
  AlignStartHorizontal,
  AlignHorizontalSpaceAround,
  Grid2X2,
  Activity,
  FileSpreadsheet,
  Magnet,
  Maximize,
  PanelRight,
  PanelLeft,
  Ellipsis,
  Filter,
  ListChecks,
} from "lucide-react";
import { FiltersMenu } from "./FiltersMenu";
import { filterOptions, filtersActive, type TopologyFilters } from "../../domain/topologyFilters";
import type { Project } from "../../domain/model";
import type { TopologyLayer } from "../../domain/physicalView";
import type { Selection } from "./selection";
export function EditorToolbar({
  onImportInventory,
  layer,
  setLayer,
  libraryOpen,
  toggleLibrary,
  tool,
  setTool,
  project,
  selection,
  selectedCount,
  commit,
  undo,
  redo,
  canUndo,
  canRedo,
  duplicate,
  remove,
  align,
  inspector,
  setInspector,
  setFitToken,
  readOnly,
  filters,
  setFilters,
}: {
  onImportInventory: () => void;
  layer: TopologyLayer;
  setLayer: (layer: TopologyLayer) => void;
  libraryOpen: boolean;
  toggleLibrary: () => void;
  tool: "select" | "pan";
  setTool: (tool: "select" | "pan") => void;
  project: Project;
  selection: Selection;
  selectedCount: number;
  commit: (fn: (p: Project) => Project) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  duplicate: () => void;
  remove: () => void;
  align: (mode: "left" | "top" | "horizontal") => void;
  inspector: boolean;
  setInspector: (value: boolean) => void;
  setFitToken: React.Dispatch<React.SetStateAction<number>>;
  readOnly: boolean;
  filters: TopologyFilters;
  setFilters: (filters: TopologyFilters) => void;
}) {
  const button = (label: string, icon: ReactNode, action: () => void, disabled = false, pressed?: boolean) => (
    <button
      type="button"
      className={`icon-button ${pressed ? "active" : ""}`}
      title={t(label)}
      aria-label={t(label)}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={action}
    >
      {icon}
    </button>
  );
  const { sites } = filterOptions(project);
  // The physical view places everything itself.
  const canArrange = !readOnly && layer === "logical";
  return (
    <div className="toolbar" role="toolbar" aria-label={t("Outils du schéma")}>
      <div className="mode-switch toolbar-layer" role="group" aria-label={t("Vue du schéma")}>
        <button type="button" aria-pressed={layer === "logical"} onClick={() => setLayer("logical")}>
          <span>{t("Logique")}</span>
        </button>
        <button type="button" aria-pressed={layer === "physical"} onClick={() => setLayer("physical")}>
          <span>{t("Physique")}</span>
        </button>
      </div>
      {sites.length > 1 && (
        <select
          className="toolbar-site"
          aria-label={t("Site affiché")}
          value={filters.onlySite}
          onChange={(event) => setFilters({ ...filters, onlySite: event.target.value })}
        >
          <option value="">{t("Tous les sites")}</option>
          {sites.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        className={`icon-button ${libraryOpen ? "active" : ""}`}
        aria-label={t(libraryOpen ? "Masquer la bibliothèque" : "Afficher la bibliothèque")}
        title={t(libraryOpen ? "Masquer la bibliothèque" : "Afficher la bibliothèque")}
        aria-expanded={libraryOpen}
        aria-controls="equipment-library"
        onClick={toggleLibrary}
      >
        <PanelLeft size={19} />
      </button>
      <span className="tool-divider" />
      <div className="tool-group">
        {button("Outil de sélection", <MousePointer2 size={19} />, () => setTool("select"), false, tool === "select")}
        {button("Outil main : déplacer la vue", <Hand size={19} />, () => setTool("pan"), false, tool === "pan")}
      </div>
      <span className="tool-divider" />
      <div className="tool-group">
        {button("Annuler", <Undo2 size={19} />, undo, readOnly || !canUndo)}
        {button("Rétablir", <Redo2 size={19} />, redo, readOnly || !canRedo)}
      </div>
      <span className="tool-divider" />
      <ToolMenu label="Filtres du schéma" icon={<Filter size={18} />} active={filtersActive(filters)} className="filters-tool">
        <FiltersMenu project={project} filters={filters} onChange={setFilters} />
      </ToolMenu>
      {button("Ajuster à la vue", <Maximize size={18} />, () => setFitToken((value) => value + 1))}
      <ZoomControl />
      {/* Less frequent actions: editing the selection, layout and display options. */}
      <ToolMenu label="Plus d’actions" icon={<Ellipsis size={20} />} className="more-tool">
        <p className="tool-menu-label">{t("Sélection")}</p>
        <button disabled={readOnly || !selection.nodes.length} onClick={duplicate}>
          <Copy size={17} />
          {t("Dupliquer")}
        </button>
        <button disabled={readOnly || !selectedCount} onClick={remove}>
          <Trash2 size={17} />
          {t("Supprimer")}
        </button>
        <p className="tool-menu-label">{t("Disposition")}</p>
        <button disabled={!canArrange || selection.nodes.length < 2} onClick={() => align("left")}>
          <AlignStartVertical size={17} />
          {t("Aligner à gauche")}
        </button>
        <button disabled={!canArrange || selection.nodes.length < 2} onClick={() => align("top")}>
          <AlignStartHorizontal size={17} />
          {t("Aligner en haut")}
        </button>
        <button disabled={!canArrange || selection.nodes.length < 3} onClick={() => align("horizontal")}>
          <AlignHorizontalSpaceAround size={17} />
          {t("Répartir horizontalement")}
        </button>
        <button disabled={readOnly} onClick={onImportInventory}>
          <FileSpreadsheet size={17} />
          {t("Importer un inventaire (CSV)")}
        </button>
        <p className="tool-menu-label">{t("Affichage")}</p>
        <button
          disabled={readOnly}
          aria-pressed={project.view.grid}
          onClick={() => commit((p) => ({ ...p, view: { ...p.view, grid: !p.view.grid } }))}
        >
          <Grid2X2 size={17} />
          {t("Afficher la grille")}
          <span className="tool-check" aria-hidden="true">
            {project.view.grid ? "✓" : ""}
          </span>
        </button>
        <button
          disabled={readOnly}
          aria-pressed={project.view.snap}
          onClick={() => commit((p) => ({ ...p, view: { ...p.view, snap: !p.view.snap } }))}
        >
          <Magnet size={17} />
          {t("Aimantation à la grille")}
          <span className="tool-check" aria-hidden="true">
            {project.view.snap ? "✓" : ""}
          </span>
        </button>
        <button
          disabled={readOnly}
          aria-pressed={!!project.view.animateCables}
          onClick={() => commit((p) => ({ ...p, view: { ...p.view, animateCables: !p.view.animateCables } }))}
        >
          <Activity size={17} />
          {t("Animer les câbles")}
          <span className="tool-check" aria-hidden="true">
            {project.view.animateCables ? "✓" : ""}
          </span>
        </button>
        <button
          type="button"
          aria-pressed={!!project.view.showInterfaces}
          disabled={layer === "physical"}
          onClick={() => commit((p) => ({ ...p, view: { ...p.view, showInterfaces: !p.view.showInterfaces } }))}
        >
          <Network size={17} />
          {t("Afficher les interfaces")}
          <span className="tool-check" aria-hidden="true">
            {project.view.showInterfaces ? "✓" : ""}
          </span>
        </button>
        <button
          type="button"
          aria-pressed={!!project.view.showLegend}
          onClick={() => commit((p) => ({ ...p, view: { ...p.view, showLegend: !p.view.showLegend } }))}
        >
          <ListChecks size={17} />
          {t("Afficher la légende")}
          <span className="tool-check" aria-hidden="true">
            {project.view.showLegend ? "✓" : ""}
          </span>
        </button>
      </ToolMenu>
      {button("Panneau des propriétés", <PanelRight size={19} />, () => setInspector(!inspector), !selectedCount, inspector)}
    </div>
  );
}

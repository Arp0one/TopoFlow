import { Eye, Hand, MousePointer2, Pencil, Ruler, Trash2, Undo2, Video, Wifi } from "lucide-react";
import { wifiBands, type WifiBand } from "../../domain/wifiCoverage";
import { t } from "../../i18n";
import { ToolMenu } from "../../shared/ui/ToolMenu";

export type PlanTool = "select" | "pan" | "wall" | "calibrate" | "outlet-power" | "outlet-network";

/** A number field with its unit, as used by the toolbar for the scale and the wall inputs. */
function MetricField({
  label,
  unit,
  value,
  onChange,
  readOnly,
  min,
  max,
  step,
  placeholder,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  min: string;
  max?: string;
  step?: string;
  placeholder?: string;
}) {
  return (
    <label className="plan-metric-field">
      <span>{label}</span>
      <span>
        <input
          aria-label={label}
          type="number"
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={readOnly}
        />
        <small>{unit}</small>
      </span>
    </label>
  );
}

/**
 * The floor plan toolbar: tools (select, pan, draw walls, calibrate), wall undo and deletion,
 * the inputs of the tool in use (the scale with the ruler), and the « Affichage » menu
 * (dimensions, camera fields, Wi-Fi coverage). It holds no state: the Plans workspace owns it all.
 */
export function PlanToolbar(props: {
  tool: PlanTool;
  onTool: (tool: PlanTool) => void;
  readOnly: boolean;
  wallCount: number;
  selectedWallCount: number;
  onUndoWall: () => void;
  onDeleteWalls: () => void;
  /** The first calibration point is set. */
  calibrating: boolean;
  /** A wall is being drawn (its start is set). */
  drawing: boolean;
  calibrationLength: string;
  onCalibrationLength: (value: string) => void;
  scaleDraft: string;
  onScaleDraft: (value: string) => void;
  /** The scale field is left: the draft is applied, or reset when invalid. */
  onScaleCommit: () => void;
  wallAngle: string;
  onWallAngle: (value: string) => void;
  wallLength: string;
  onWallLength: (value: string) => void;
  wallThickness: string;
  onWallThickness: (value: string) => void;
  showDimensions: boolean;
  onShowDimensions: (show: boolean) => void;
  cameraFields: boolean;
  onCameraFields: (show: boolean) => void;
  coverageBand: WifiBand | "";
  onCoverageBand: (band: WifiBand | "") => void;
  sizeMeters: { width: number; height: number };
}) {
  const { tool, onTool, readOnly } = props;
  const toolButton = (name: PlanTool, label: string, icon: React.ReactNode, next: PlanTool = name, disabled = readOnly) => (
    <button
      type="button"
      className={`icon-button plan-tool-mode ${tool === name ? "active" : ""}`}
      aria-pressed={tool === name}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={() => onTool(next)}
    >
      {icon}
    </button>
  );
  const hint =
    tool === "calibrate"
      ? props.calibrating
        ? "Cliquez le second point de la distance connue."
        : "Saisissez la distance réelle, puis cliquez ses deux extrémités sur le plan."
      : tool === "wall"
        ? props.drawing
          ? "Cliquez pour terminer un segment et poursuivre depuis son extrémité. Double-cliquez, faites un clic droit ou appuyez sur Échap pour terminer."
          : "Cliquez pour commencer un mur ; les segments peuvent suivre n’importe quel angle."
        : tool === "outlet-power" || tool === "outlet-network"
          ? "Cliquez le long d’un mur pour poser une prise ; elle se colle au mur le plus proche. Échap pour terminer."
          : "Faites glisser les équipements depuis la liste.";
  return (
    <div className="plan-toolbar">
      <div className="plan-tool-switch" role="group" aria-label={t("Outils de plan")}>
        {toolButton("select", t("Sélectionner"), <MousePointer2 size={19} />)}
        {/* Panning only moves the view: available in read mode too. */}
        {toolButton("pan", t("Outil main : déplacer la vue"), <Hand size={19} />, "pan", false)}
        {/* The pencil toggles: a second click puts it down. */}
        {toolButton("wall", t("Tracer un mur"), <Pencil size={19} />, tool === "wall" ? "select" : "wall")}
      </div>
      <span className="tool-divider" aria-hidden="true" />
      <div className="tool-group">
        <button
          className="icon-button plan-utility-button"
          disabled={readOnly || !props.wallCount}
          title={t("Annuler le dernier mur")}
          aria-label={t("Annuler le dernier mur")}
          onClick={props.onUndoWall}
        >
          <Undo2 size={19} />
        </button>
        <button
          className="icon-button plan-delete-wall"
          disabled={readOnly || props.selectedWallCount === 0}
          title={t(props.selectedWallCount > 1 ? "Supprimer les murs sélectionnés" : "Supprimer le mur sélectionné")}
          aria-label={t(props.selectedWallCount > 1 ? "Supprimer les murs sélectionnés" : "Supprimer le mur sélectionné")}
          onClick={props.onDeleteWalls}
        >
          <Trash2 size={19} />
        </button>
      </div>
      <span className="tool-divider" aria-hidden="true" />
      <button
        className={`icon-button plan-utility-button ${tool === "calibrate" ? "active" : ""}`}
        aria-pressed={tool === "calibrate"}
        title={t("Calibrer l’échelle")}
        aria-label={t("Calibrer l’échelle")}
        disabled={readOnly}
        onClick={() => onTool("calibrate")}
      >
        <Ruler size={19} />
      </button>
      <span className="plan-toolbar-hint" hidden={tool === "select" || tool === "pan"} role="status">
        {t(hint)}
      </span>
      {/* The ruler opens the scale: typed, or measured from a known distance clicked on the plan. */}
      {tool === "calibrate" && (
        <>
          <label className="plan-metric-field plan-scale-inline">
            <span>{t("Échelle")} ·</span>
            <input
              aria-label={t("Pixels par mètre")}
              type="number"
              min="1"
              max="5000"
              step="0.01"
              value={props.scaleDraft}
              title={t("Ajustez cette valeur pour faire correspondre une distance connue du fond à sa longueur réelle.")}
              disabled={readOnly}
              onChange={(event) => props.onScaleDraft(event.target.value)}
              onBlur={props.onScaleCommit}
            />
            <small>{t("px/m")}</small>
          </label>
          <MetricField
            label={t("Distance connue")}
            unit="m"
            min="0.01"
            step="0.01"
            value={props.calibrationLength}
            onChange={props.onCalibrationLength}
            readOnly={readOnly}
          />
        </>
      )}
      {tool === "wall" && (
        <>
          <MetricField
            label={t("Angle")}
            unit="°"
            min="0"
            max="359.99"
            step="0.1"
            placeholder={t("Auto")}
            value={props.wallAngle}
            onChange={props.onWallAngle}
            readOnly={readOnly}
          />
          <MetricField
            label={t("Longueur exacte")}
            unit="m"
            min="0"
            step="0.01"
            placeholder={t("Auto")}
            value={props.wallLength}
            onChange={props.onWallLength}
            readOnly={readOnly}
          />
          <MetricField
            label={t("Épaisseur")}
            unit="cm"
            min="1"
            max="200"
            value={props.wallThickness}
            onChange={props.onWallThickness}
            readOnly={readOnly}
          />
        </>
      )}
      {/* What the plan shows: view settings, not drawing tools. */}
      <ToolMenu label="Affichage" icon={<Eye size={19} />} className="plan-display-menu">
        <p className="tool-menu-label">{t("Affichage")}</p>
        <button type="button" disabled={readOnly} aria-pressed={props.showDimensions} onClick={() => props.onShowDimensions(!props.showDimensions)}>
          <Ruler size={17} />
          {t("Cotes et surfaces")}
          <span className="tool-check" aria-hidden="true">
            {props.showDimensions ? "✓" : ""}
          </span>
        </button>
        <button type="button" aria-pressed={props.cameraFields} onClick={() => props.onCameraFields(!props.cameraFields)}>
          <Video size={17} />
          {t("Champs des caméras")}
          <span className="tool-check" aria-hidden="true">
            {props.cameraFields ? "✓" : ""}
          </span>
        </button>
        <button type="button" aria-pressed={!!props.coverageBand} onClick={() => props.onCoverageBand(props.coverageBand ? "" : "5")}>
          <Wifi size={17} />
          {t("Couverture Wi-Fi")}
          <span className="tool-check" aria-hidden="true">
            {props.coverageBand ? "✓" : ""}
          </span>
        </button>
        {props.coverageBand && (
          <select
            className="plan-wifi-band"
            aria-label={t("Bande Wi-Fi")}
            value={props.coverageBand}
            onChange={(event) => props.onCoverageBand(event.target.value as WifiBand)}
          >
            {(Object.keys(wifiBands) as WifiBand[]).map((band) => (
              <option key={band} value={band}>
                {wifiBands[band].label}
              </option>
            ))}
          </select>
        )}
      </ToolMenu>
      <span className="plan-size">
        <Ruler size={14} />
        {props.sizeMeters.width.toFixed(1)} × {props.sizeMeters.height.toFixed(1)} m
      </span>
    </div>
  );
}

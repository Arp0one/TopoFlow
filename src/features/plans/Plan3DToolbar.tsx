import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { planViews } from "../../domain/plan3d";
import { wifiBands, type WifiBand } from "../../domain/wifiCoverage";
import { t } from "../../i18n";

/** The controls of the 3D plan: floor, camera view, low walls, Wi-Fi coverage and zoom. */
export function Plan3DToolbar({
  plans,
  index,
  onSwitchPlan,
  angle,
  onView,
  lowWalls,
  onToggleLowWalls,
  hasAccessPoints,
  coverageBand,
  onCoverageBand,
  onZoomIn,
  onZoomOut,
}: {
  plans: unknown[];
  index: number;
  onSwitchPlan: (step: number) => void;
  angle: { tilt: number; yaw: number };
  onView: (view: { tilt: number; yaw: number }) => void;
  lowWalls: boolean;
  onToggleLowWalls: () => void;
  hasAccessPoints: boolean;
  coverageBand: WifiBand | "";
  onCoverageBand: (band: WifiBand | "") => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}) {
  return (
    <div className="rack3d-toolbar plan3d-toolbar" role="toolbar" aria-label={t("Vue du plan en 3D")}>
      {plans.length > 1 && (
        <span className="rack3d-racks">
          <button type="button" className="icon-button" aria-label={t("Plan précédent")} title={t("Plan précédent")} onClick={() => onSwitchPlan(-1)}>
            <ChevronLeft size={16} />
          </button>
          <span>
            {index + 1} / {plans.length}
          </span>
          <button type="button" className="icon-button" aria-label={t("Plan suivant")} title={t("Plan suivant")} onClick={() => onSwitchPlan(1)}>
            <ChevronRight size={16} />
          </button>
        </span>
      )}
      {(
        [
          ["top", t("Dessus")],
          ["angle", t("3/4")],
          ["low", t("Rasant")],
        ] as const
      ).map(([view, label]) => (
        <button
          key={view}
          type="button"
          aria-pressed={angle.yaw === planViews[view].yaw && angle.tilt === planViews[view].tilt}
          onClick={() => onView(planViews[view])}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        aria-pressed={lowWalls}
        title={t("Abaisser les murs pour voir l’intérieur des pièces")}
        onClick={() => onToggleLowWalls()}
      >
        {t("Murs bas")}
      </button>
      {hasAccessPoints && (
        <>
          <button
            type="button"
            aria-pressed={!!coverageBand}
            title={t("Afficher la couverture Wi-Fi estimée")}
            onClick={() => onCoverageBand(coverageBand ? "" : "5")}
          >
            {t("Wi-Fi")}
          </button>
          {coverageBand && (
            <select
              className="plan3d-band"
              aria-label={t("Bande Wi-Fi")}
              value={coverageBand}
              onChange={(event) => onCoverageBand(event.target.value as WifiBand)}
            >
              {(Object.keys(wifiBands) as WifiBand[]).map((band) => (
                <option key={band} value={band}>
                  {wifiBands[band].label}
                </option>
              ))}
            </select>
          )}
        </>
      )}
      <span className="rack3d-zoom">
        <button type="button" className="icon-button" aria-label={t("Dézoomer")} title={t("Dézoomer")} onClick={() => onZoomOut()}>
          <Minus size={15} />
        </button>
        <button type="button" className="icon-button" aria-label={t("Zoomer")} title={t("Zoomer")} onClick={() => onZoomIn()}>
          <Plus size={15} />
        </button>
      </span>
    </div>
  );
}

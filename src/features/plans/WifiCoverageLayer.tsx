import { useEffect, useMemo, useRef } from "react";
import type { FloorPlan, Project } from "../../domain/model";
import { coverageColor, coverageGrid, coverageLevels, planAccessPoints, type WifiBand } from "../../domain/wifiCoverage";
import { t } from "../../i18n";

const channels = (hex: string) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));

/**
 * The estimated coverage of the plan's access points, drawn on a canvas stretched over the plan
 * (one pixel per grid cell, smoothed by the browser when scaled up).
 */
export function WifiCoverageLayer({ project, plan, band }: { project: Project; plan: FloorPlan; band: WifiBand }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const aps = planAccessPoints(project, plan, band);
  const key = JSON.stringify([band, plan.width, plan.height, plan.pixelsPerMeter, plan.walls, aps.map((ap) => [ap.x, ap.y, ap.power, ap.height])]);
  // Recomputed only when the walls, the access points or the band change: `key` holds all of
  // them, compared by value (the objects themselves are new at every render).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const grid = useMemo(() => coverageGrid(plan, aps, band), [key]);
  // Drawn at up to 1600 px with the levels interpolated between cells, so the colour bands are smooth.
  const scale = Math.min(1, 1600 / Math.max(plan.width, plan.height));
  const width = Math.max(1, Math.round(plan.width * scale));
  const height = Math.max(1, Math.round(plan.height * scale));
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    canvas.width = width;
    canvas.height = height;
    const image = context.createImageData(width, height);
    const palette = new Map<string, number[]>();
    const { cell, columns, rows, values } = grid;
    // Out of reach counts as a very weak level, so edges fade instead of being cut.
    const at = (column: number, row: number) => {
      const value = values[Math.min(rows - 1, Math.max(0, row)) * columns + Math.min(columns - 1, Math.max(0, column))];
      return value === -Infinity ? -120 : value;
    };
    for (let y = 0; y < height; y++) {
      const gy = (y + 0.5) / scale / cell - 0.5;
      const row = Math.floor(gy);
      const fy = gy - row;
      for (let x = 0; x < width; x++) {
        const gx = (x + 0.5) / scale / cell - 0.5;
        const column = Math.floor(gx);
        const fx = gx - column;
        const level =
          (at(column, row) * (1 - fx) + at(column + 1, row) * fx) * (1 - fy) + (at(column, row + 1) * (1 - fx) + at(column + 1, row + 1) * fx) * fy;
        const color = coverageColor(level);
        if (!color) continue;
        let rgb = palette.get(color);
        if (!rgb) palette.set(color, (rgb = channels(color)));
        const index = (y * width + x) * 4;
        image.data[index] = rgb[0];
        image.data[index + 1] = rgb[1];
        image.data[index + 2] = rgb[2];
        image.data[index + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }, [grid, width, height, scale]);
  if (!aps.length) return null;
  const ppm = plan.pixelsPerMeter ?? 50;
  const announced = aps.filter((ap) => ap.radius);
  return (
    <>
      <canvas
        ref={canvasRef}
        className="plan-wifi-coverage"
        style={{ width: plan.width, height: plan.height }}
        aria-label={t("Couverture Wi-Fi estimée")}
        role="img"
      />
      {/* The area announced by the maker, as a disc around the access point (walls not counted). */}
      {announced.length > 0 && (
        <svg className="plan-wifi-zones" width={plan.width} height={plan.height} viewBox={`0 0 ${plan.width} ${plan.height}`} aria-hidden="true">
          {announced.map((ap) => {
            const radius = (ap.radius ?? 0) * ppm;
            return (
              <g key={ap.device.id}>
                <circle cx={ap.x} cy={ap.y} r={radius} />
                <text x={ap.x} y={ap.y - radius - 6}>
                  {t("Surface annoncée")} · {Math.round(ap.area ?? 0)} m²
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </>
  );
}

/** Colour scale of the coverage map, strong to weak. */
export function WifiCoverageLegend({ band, announced = false }: { band: WifiBand; announced?: boolean }) {
  return (
    <div className="plan-wifi-legend" aria-label={t("Légende de la couverture Wi-Fi")}>
      <strong>
        {t("Couverture Wi-Fi")} · {band === "2.4" ? "2,4" : band} GHz
      </strong>
      <span className="plan-wifi-scale">
        {coverageLevels.map((level) => (
          <i key={level.min} style={{ background: level.color }} title={`≥ ${level.label} dBm`} />
        ))}
      </span>
      <span className="plan-wifi-scale-labels">
        <span>{t("Fort")} −50</span>
        <span>−85 dBm {t("Faible")}</span>
      </span>
      {announced && (
        <span className="plan-wifi-legend-zone">
          <i aria-hidden="true" />
          {t("Surface annoncée par le fabricant (−67 dBm sans mur)")}
        </span>
      )}
      <small>{t("Estimation selon la distance et les murs traversés, à confirmer par une mesure sur site.")}</small>
    </div>
  );
}

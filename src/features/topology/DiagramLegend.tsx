import { Panel } from "@xyflow/react";
import { cableColors, cableDash } from "../../domain/catalog";
import { legendCableType, linkLegendLabel, type LinkLegendType } from "../../domain/legend";
import type { Vlan } from "../../domain/model";
import { vlanCaption } from "../../domain/vlans";
import { t } from "../../i18n";
import { cableColorTokens } from "../../shared/ui/cableColorTokens";

const swatchColor = (type: LinkLegendType) =>
  type === "internet"
    ? "var(--cable-internet)"
    : type === "service"
      ? "var(--cable-service)"
      : `var(${cableColorTokens[legendCableType(type)]}, ${cableColors[legendCableType(type)]})`;
const swatchDash = (type: LinkLegendType) =>
  type === "internet" ? undefined : type === "service" ? "0.1 5" : cableDash({ type: legendCableType(type) });

/** The kinds of link on the diagram shown, in their default colour and line style, then its VLANs (menu Affichage). */
export function DiagramLegend({ types, vlans }: { types: LinkLegendType[]; vlans: Pick<Vlan, "number" | "name" | "network">[] }) {
  if (!types.length && !vlans.length) return null;
  return (
    <Panel position="top-left" className="diagram-legend nodrag nopan" aria-label={t("Légende")}>
      <strong>{t("Légende")}</strong>
      <ul>
        {types.map((type) => {
          const dash = swatchDash(type);
          return (
            <li key={type}>
              <svg width="24" height="8" viewBox="0 0 24 8" aria-hidden="true">
                <line
                  x1="2"
                  y1="4"
                  x2="22"
                  y2="4"
                  stroke={swatchColor(type)}
                  strokeWidth="2.5"
                  strokeDasharray={dash}
                  strokeLinecap={dash === "0.1 5" ? "round" : "butt"}
                />
              </svg>
              {t(linkLegendLabel(type))}
            </li>
          );
        })}
      </ul>
      {vlans.length > 0 && (
        <>
          <strong>VLAN</strong>
          <ul>
            {vlans.map((vlan) => (
              <li key={vlan.number}>{vlanCaption(vlan)}</li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

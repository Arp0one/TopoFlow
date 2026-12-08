import type { PlanOutlet } from "../../domain/model";
import { OUTLET_SIZE } from "../../domain/planOutlets";
import { t } from "../../i18n";

/** Distance of the label from the outlet's centre, towards the room. */
const LABEL_DISTANCE = 26;

/** The drawn symbol: a round socket with its two pins, or a network socket with its RJ45 notch. */
export function OutletSymbol({ kind }: { kind: PlanOutlet["kind"] }) {
  return kind === "power" ? (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle className="pin" cx="8.5" cy="12" r="1.6" />
      <circle className="pin" cx="15.5" cy="12" r="1.6" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="2.5" width="19" height="19" rx="3" />
      <path className="notch" d="M7 9h10v5h-2v2.5H9V14H7z" />
    </svg>
  );
}

/** What an outlet's tag reads: its label, and how many sockets when more than one ("P01 ×2"). */
export const outletCaption = (outlet: PlanOutlet) => [outlet.label.trim(), outlet.count > 1 ? `×${outlet.count}` : ""].filter(Boolean).join(" ");

/**
 * A wall outlet on the plan: its symbol, against its wall, and its label towards the room
 * ("P01", "P01 ×2" for a double socket). Dragged to move it, clicked to open its settings.
 */
export function PlanOutletMark({
  outlet,
  selected,
  readOnly,
  onSelect,
}: {
  outlet: PlanOutlet;
  selected: boolean;
  readOnly: boolean;
  onSelect: () => void;
}) {
  const angle = ((outlet.facing ?? 90) * Math.PI) / 180;
  const name = outlet.kind === "power" ? t(outlet.ups ? "Prise électrique ondulée" : "Prise électrique") : t("Prise réseau");
  const label = outletCaption(outlet);
  return (
    <div
      className={`plan-outlet is-${outlet.kind} ${outlet.ups ? "is-ups" : ""} ${selected ? "selected" : ""}`}
      style={{ left: outlet.x - OUTLET_SIZE / 2, top: outlet.y - OUTLET_SIZE / 2, width: OUTLET_SIZE, height: OUTLET_SIZE }}
    >
      <button
        type="button"
        className="plan-outlet-symbol"
        draggable={!readOnly}
        aria-label={`${name}${label ? ` ${label}` : ""}`}
        aria-pressed={selected}
        title={name}
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onDragStart={(event) => {
          event.dataTransfer.setData("application/topoflow-outlet", outlet.id);
          event.dataTransfer.effectAllowed = "move";
        }}
      >
        <OutletSymbol kind={outlet.kind} />
      </button>
      {label && (
        <span
          className="plan-outlet-label"
          aria-hidden="true"
          style={{ left: OUTLET_SIZE / 2 + Math.cos(angle) * LABEL_DISTANCE, top: OUTLET_SIZE / 2 + Math.sin(angle) * LABEL_DISTANCE }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

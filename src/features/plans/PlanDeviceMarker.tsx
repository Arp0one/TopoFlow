import type { DragEvent } from "react";
import { RotateCcw, RotateCw, X } from "lucide-react";
import { deviceTypeLabel } from "../../domain/catalog";
import { cameraView } from "../../domain/cameraView";
import type { Device, Point, Project } from "../../domain/model";
import { deviceMounting, mountingLabels } from "../../domain/mounting";
import { planMarkerSize } from "../../domain/plan3d";
import { t } from "../../i18n";
import { deviceIcons } from "../../shared/ui/deviceIcons";
import { PlanRack } from "./PlanRack";

/** Racks, access points and cameras have a marker to scale; any other device is a card. */
const hasMarker = (device: Device) => device.type === "rack" || device.type === "wifi" || device.type === "camera";

/**
 * One device placed on the floor plan: a rack footprint, a round access point, a camera turned
 * towards what it looks at, or a card. It can be dragged to move it, takes drops like the plan,
 * and has a button to take it off the plan.
 */
export function PlanDeviceMarker({
  project,
  device,
  point,
  pixelsPerMeter,
  readOnly,
  onGrab,
  onRelease,
  onDropOn,
  onTurnCamera,
  onRemove,
  selected = false,
  onSelect,
}: {
  project: Project;
  device: Device;
  /** Top-left corner of the marker, in plan pixels. */
  point: Point;
  pixelsPerMeter: number;
  readOnly: boolean;
  /** The drag starts: the marker's screen box, to keep the grabbed point under the pointer. */
  onGrab: (event: DragEvent<HTMLDivElement>) => void;
  onRelease: () => void;
  /** Something is dropped on the marker: handled like a drop on the plan. */
  onDropOn: (event: DragEvent<HTMLDivElement>) => void;
  onTurnCamera: (step: number) => void;
  onRemove: () => void;
  /** Its settings are open in the side panel. */
  selected?: boolean;
  /** Access points and cameras: a click opens their settings. */
  onSelect?: () => void;
}) {
  const Icon = deviceIcons[device.type];
  const mounting = deviceMounting(device);
  return (
    <div
      className={`plan-device ${device.type === "rack" ? "plan-rack" : ""} ${device.type === "wifi" || device.type === "camera" ? "plan-ap" : ""} ${device.type === "camera" ? "plan-camera" : ""} ${selected ? "is-selected" : ""}`}
      draggable={!readOnly && !device.locked}
      tabIndex={hasMarker(device) ? 0 : undefined}
      role={onSelect ? "button" : undefined}
      style={{ left: point.x, top: point.y, ...(hasMarker(device) ? planMarkerSize(device, pixelsPerMeter) : {}) }}
      title={`${device.name} · ${deviceTypeLabel(device, t)}${mounting ? ` · ${t(mountingLabels[mounting])}` : ""}`}
      onDragStart={(event) => {
        event.stopPropagation();
        onGrab(event);
        event.dataTransfer.setData("application/topoflow-device", device.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={onRelease}
      onClick={(event) => {
        if (!onSelect) return;
        event.stopPropagation();
        onSelect();
      }}
      onKeyDown={(event) => {
        if (onSelect && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onSelect();
        }
      }}
      aria-pressed={onSelect ? selected : undefined}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDropOn(event);
      }}
    >
      {device.type === "rack" ? (
        <PlanRack project={project} rack={device} />
      ) : device.type === "wifi" ? (
        <>
          <span className="plan-ap-marker" aria-hidden="true">
            <Icon size={18} strokeWidth={1.8} />
          </span>
          <span className="plan-ap-label">{device.name}</span>
        </>
      ) : device.type === "camera" ? (
        <>
          {/* The camera body turns with its field of view: the lens points where it looks. */}
          <span className="plan-ap-marker plan-camera-marker" aria-hidden="true">
            <Icon size={18} strokeWidth={1.8} />
            <i className="plan-camera-lens" style={{ transform: `rotate(${cameraView(device).direction}deg)` }} />
          </span>
          <span className="plan-ap-label">{device.name}</span>
          {!readOnly && (
            <span className="plan-camera-turn">
              {[-15, 15].map((step) => (
                <button
                  key={step}
                  type="button"
                  aria-label={`${step < 0 ? t("Tourner la caméra à gauche") : t("Tourner la caméra à droite")} : ${device.name}`}
                  title={step < 0 ? t("Tourner de 15° à gauche") : t("Tourner de 15° à droite")}
                  draggable={false}
                  onDragStart={(event) => event.preventDefault()}
                  onClick={(event) => {
                    event.stopPropagation();
                    onTurnCamera(step);
                  }}
                >
                  {step < 0 ? <RotateCcw size={12} /> : <RotateCw size={12} />}
                </button>
              ))}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="plan-device-icon">
            <Icon size={18} strokeWidth={1.8} />
          </span>
          <span className="plan-device-copy">
            <strong>{device.name}</strong>
            <small>{deviceTypeLabel(device, t)}</small>
          </span>
        </>
      )}
      <button
        aria-label={`${t("Retirer du plan")} : ${device.name}`}
        disabled={readOnly}
        title={t("Retirer du plan")}
        draggable={false}
        onDragStart={(event) => event.preventDefault()}
        onClick={(event) => {
          event.stopPropagation();
          onRemove();
        }}
      >
        <X size={13} />
      </button>
    </div>
  );
}

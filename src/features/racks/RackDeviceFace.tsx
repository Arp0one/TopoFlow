import { useState } from "react";
import { X } from "lucide-react";
import { deviceTypeLabel } from "../../domain/catalog";
import type { Device, Project } from "../../domain/model";
import type { PortRef } from "../../domain/physicalLinks";
import { portGroups, portKindLabel } from "../../domain/ports";
import { minRackUnits, portLayout, rackCategory, rackPlacement } from "../../domain/racks";
import { t } from "../../i18n";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { resolveIcon } from "../../shared/logos/defaultLogos";
import { RackFacePorts } from "./RackFacePorts";
import { endRackDrag, startRackDrag } from "./rackDrag";

/** Space left on each side of a face for the U numbers. */
export const RACK_FACE_INSET = 44;

/** A device on the front of its rack: name, height, logo and ports. */
export function RackDeviceFace({
  device,
  rackId,
  project,
  capacity,
  unitSize,
  selected,
  linkFocused,
  portSelection,
  rejectedPort,
  hoveredPort,
  selectedLinkId,
  activeLinkId,
  readOnly,
  registerPort,
  onPortClick,
  onPortHover,
  onSelectDevice,
  onMount,
  onRemove,
  onHeight,
  onRenameDevice,
  onNotice,
  onDragFinished,
}: {
  device: Device;
  rackId: string;
  project: Project;
  capacity: number;
  unitSize: number;
  selected: boolean;
  /** One end of the link in focus is on this device. */
  linkFocused: boolean;
  portSelection: PortRef | null;
  rejectedPort: PortRef | null;
  hoveredPort: PortRef | null;
  selectedLinkId: string;
  activeLinkId: string;
  readOnly: boolean;
  /** Keeps each port's button, from which the cables and the tooltip are placed. */
  registerPort: (key: string, element: HTMLButtonElement | null) => void;
  onPortClick: (port: PortRef, anchor: DOMRect) => void;
  onPortHover: (port: PortRef | null) => void;
  onSelectDevice: (deviceId: string) => void;
  onMount: (deviceId: string, rackId: string, start: number) => void;
  onRemove: (deviceId: string) => void;
  onHeight: (deviceId: string, height: number) => { refused: boolean; text: string };
  onRenameDevice: (deviceId: string, name: string) => void;
  onNotice: (notice: { refused: boolean; text: string }) => void;
  onDragFinished: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const placement = rackPlacement(project, device.id)!;
  const height = placement.height;
  const topUnit = placement.start + height - 1;
  const top = (capacity - topUnit) * unitSize;
  const brandLogo = resolveIcon(project, device.iconId);
  // Rows share the face height under the header (28px), the port padding (8px) and 4px gaps.
  const { rows } = portLayout(device.ports);
  const rowHeight = Math.max(10, Math.min(24, (height * unitSize - 2 - 28 - 8 - (rows - 1) * 4) / rows));
  // A placement saved before the minimum existed keeps its own height selectable.
  const minimumHeight = Math.min(height, minRackUnits(device));
  return (
    // A focusable device: Enter selects it, the arrow keys move it (onKeyDown below).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      key={device.id}
      data-device-id={device.id}
      className={`rack-installed-device category-${rackCategory(device.type)} ${selected ? "is-selected" : ""} ${device.locked ? "rack-device-locked" : ""} ${device.type === "patch" ? "patch-panel-face" : ""} ${linkFocused ? "link-device-focused" : ""}`}
      role="group"
      tabIndex={0}
      aria-label={`${device.name} · U${placement.start} · ${height}U`}
      aria-describedby={`rack-move-hint-${rackId}`}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter") {
          event.preventDefault();
          onSelectDevice(device.id);
          return;
        }
        if (readOnly || device.locked) return;
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        onMount(device.id, rackId, placement.start + (event.key === "ArrowUp" ? 1 : -1));
      }}
      draggable={!readOnly && !device.locked}
      onDragStart={(event) => {
        event.stopPropagation();
        const grabbed = Math.floor((event.clientY - event.currentTarget.getBoundingClientRect().top) / unitSize);
        startRackDrag(event, device.id, Math.max(0, Math.min(height - 1, grabbed)));
      }}
      onDragEnd={() => {
        endRackDrag();
        onDragFinished();
      }}
      style={
        {
          top,
          height: height * unitSize - 2,
          left: RACK_FACE_INSET,
          right: RACK_FACE_INSET,
        } as React.CSSProperties
      }
      title={`${device.name} · U${placement.start} · ${height}U`}
    >
      {/* Keyboard users select the device with Entrée on the focused device (handled above). */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        className="rack-face-header"
        title={t("Cliquer pour les propriétés · double-cliquer sur le nom pour le renommer")}
        onClick={() => onSelectDevice(device.id)}
      >
        <span className="rack-face-icon">
          <NetworkSymbol type={device.type} />
        </span>
        {renaming ? (
          <input
            className="rack-face-rename"
            aria-label={t("Nom de l’équipement")}
            defaultValue={device.name}
            maxLength={160}
            autoFocus
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onBlur={(event) => {
              const next = event.currentTarget.value.trim();
              if (next && next !== device.name) onRenameDevice(device.id, next);
              setRenaming(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") setRenaming(false);
            }}
          />
        ) : (
          <strong
            onDoubleClick={(event) => {
              event.stopPropagation();
              if (!readOnly) setRenaming(true);
            }}
          >
            {device.name}
          </strong>
        )}
        <small className="rack-face-type">
          {(() => {
            // The type comes first, small, next to the name (not repeated when the name says it).
            const label = deviceTypeLabel(device, t);
            const typeShown = device.name.startsWith(label) ? "" : label;
            return [typeShown, brandLogo ? "" : device.manufacturer, device.model].filter(Boolean).join(" · ");
          })()}
        </small>
        <span className="rack-port-summary">
          {device.type === "patch"
            ? // A passive panel: a plain port count, no speed badge.
              device.ports.length > 0 && (
                <span className="rack-port-summary-plain">
                  {device.ports.length} {t("ports")}
                </span>
              )
            : portGroups(device.ports).map((group, index) => (
                <span key={index} data-port-type={group.type}>
                  <i aria-hidden="true" />
                  {group.count} × {t(portKindLabel(group.type))}
                </span>
              ))}
        </span>
        <label className="rack-device-height">
          <span className="sr-only">{t("Hauteur de l’équipement en unités U")}</span>
          <select
            aria-label={`${device.name} · ${t("Hauteur de l’équipement en unités U")}`}
            value={height}
            disabled={readOnly || device.locked}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => onNotice(onHeight(device.id, Number(event.target.value)))}
          >
            {Array.from({ length: Math.max(0, Math.min(12, capacity) - minimumHeight + 1) }, (_, index) => index + minimumHeight).map((units) => (
              <option key={units} value={units}>
                {units}U
              </option>
            ))}
          </select>
        </label>
        {brandLogo ? (
          <img className="rack-brand-logo" src={brandLogo.dataUrl} alt={`${device.manufacturer || brandLogo.name} logo`} title={brandLogo.name} />
        ) : (
          <span className="rack-brand-logo-spacer" aria-hidden="true" />
        )}
        <button
          type="button"
          disabled={readOnly}
          aria-label={t("Retirer de la baie")}
          title={t("Retirer de la baie")}
          onClick={(event) => {
            event.stopPropagation();
            onRemove(device.id);
          }}
        >
          <X size={14} />
        </button>
      </div>
      {device.ports.length > 0 && (
        <RackFacePorts
          device={device}
          project={project}
          rowHeight={rowHeight}
          portSelection={portSelection}
          rejectedPort={rejectedPort}
          hoveredPort={hoveredPort}
          selectedLinkId={selectedLinkId}
          activeLinkId={activeLinkId}
          readOnly={readOnly}
          registerPort={registerPort}
          onPortClick={onPortClick}
          onPortHover={onPortHover}
        />
      )}
    </div>
  );
}

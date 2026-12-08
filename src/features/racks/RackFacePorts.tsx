import { ArrowUp, Globe, Zap } from "lucide-react";
import type { Device, Project } from "../../domain/model";
import { linkOnPort, type PortRef } from "../../domain/physicalLinks";
import { portDisplayName, portKindLabel, portSpeed } from "../../domain/ports";
import { portLayout } from "../../domain/racks";
import { t } from "../../i18n";

/** The ports on the front of a device, in their rows. */
export function RackFacePorts({
  device,
  project,
  rowHeight,
  portSelection,
  rejectedPort,
  hoveredPort,
  selectedLinkId,
  activeLinkId,
  readOnly,
  registerPort,
  onPortClick,
  onPortHover,
}: {
  device: Device;
  project: Project;
  rowHeight: number;
  portSelection: PortRef | null;
  rejectedPort: PortRef | null;
  hoveredPort: PortRef | null;
  selectedLinkId: string;
  activeLinkId: string;
  readOnly: boolean;
  registerPort: (key: string, element: HTMLButtonElement | null) => void;
  onPortClick: (port: PortRef, anchor: DOMRect) => void;
  onPortHover: (port: PortRef | null) => void;
}) {
  const layout = portLayout(device.ports);
  const { rows, columns } = layout;
  return (
    <div
      className="rack-front-ports"
      style={{
        gridTemplateColumns: columns <= 8 ? `repeat(${columns}, 38px)` : `repeat(${columns}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, ${rowHeight}px)`,
        justifyContent: columns <= 8 ? "center" : "stretch",
      }}
      aria-label={`${device.ports.length} ${t("Ports").toLowerCase()}`}
    >
      {device.ports.map((port, index) => {
        const link = linkOnPort(project, { deviceId: device.id, portId: port.id });
        const selected = portSelection?.deviceId === device.id && portSelection.portId === port.id;
        const linkedSelected = link?.id === selectedLinkId;
        const endpointActive = link?.id === activeLinkId;
        const focusedPort = hoveredPort?.deviceId === device.id && hoveredPort.portId === port.id;
        const remoteActive = Boolean(activeLinkId && endpointActive);
        // Every port is numbered from 1 on the face; stored names are kept.
        const number = String(index + 1);
        return (
          <button
            key={port.id}
            type="button"
            ref={(element) => registerPort(`${device.id}:${port.id}`, element)}
            className={`rack-front-port ${link ? "connected" : "free"} ${selected ? "pending" : ""} ${linkedSelected ? "link-selected" : ""} ${remoteActive ? "link-focused" : ""} ${focusedPort ? "port-hovered" : ""} ${rejectedPort?.deviceId === device.id && rejectedPort.portId === port.id ? "port-incompatible" : ""}`}
            data-port-type={port.type}
            data-speed={portSpeed(port.type)}
            data-role={port.role}
            style={{
              gridRow: layout.cells[index].row,
              gridColumn: layout.cells[index].column,
            }}
            aria-label={`${device.name} · ${t("Port")} ${portDisplayName(device, port.id)} · ${t(portKindLabel(port.type))} · ${link ? t("Raccordé") : t("Libre")}`}
            aria-pressed={selected || linkedSelected}
            disabled={readOnly}
            onClick={(event) => {
              event.stopPropagation();
              onPortClick({ deviceId: device.id, portId: port.id }, event.currentTarget.getBoundingClientRect());
            }}
            onPointerEnter={() =>
              onPortHover({
                deviceId: device.id,
                portId: port.id,
              })
            }
            onPointerLeave={() => onPortHover(null)}
            onFocus={() => onPortHover({ deviceId: device.id, portId: port.id })}
            onBlur={() => onPortHover(null)}
          >
            <span className="port-number">{number}</span>
            {(port.role || port.poe) && (
              <span className="port-badges" aria-hidden="true">
                {port.role === "uplink" && <ArrowUp size={9} strokeWidth={3} />}
                {port.role === "wan" && <Globe size={9} strokeWidth={2.6} />}
                {port.poe && <Zap size={9} strokeWidth={2.6} />}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

import { cableTypeLabel } from "../../domain/cables";
import type { Project } from "../../domain/model";
import { followCable, linkOnPort, type PortRef } from "../../domain/physicalLinks";
import { portDisplayName, portKindLabel, portSpeed } from "../../domain/ports";
import { rackPlacement } from "../../domain/racks";
import { t } from "../../i18n";

/** Tooltip of the hovered port: number, kind, state and the device at the other end. */
export function RackPortTooltip({
  project,
  rackId,
  hoveredPort,
  element,
}: {
  project: Project;
  rackId: string;
  hoveredPort: PortRef | null;
  /** The port's button on the rack face, which the tooltip sits above. */
  element?: HTMLElement;
}) {
  if (!hoveredPort) return null;
  const device = project.devices.find((item) => item.id === hoveredPort.deviceId);
  const port = device?.ports.find((item) => item.id === hoveredPort.portId);
  if (!device || !port || !element || rackPlacement(project, device.id)?.rackId !== rackId) return null;
  const link = linkOnPort(project, hoveredPort);
  const rearLink = linkOnPort(project, hoveredPort, true);
  /** Each port a cable leads to, through the patch panels on the way. */
  const route = (rear: boolean) =>
    followCable(project, hoveredPort, rear).map((end) => {
      const other = project.devices.find((item) => item.id === end.deviceId);
      return other ? `${other.name} · ${t("port")} ${portDisplayName(other, end.portId)}` : "";
    });
  const rect = element.getBoundingClientRect();
  const tags = [port.role === "uplink" ? t("Uplink") : "", port.role === "wan" ? t("Internet / WAN") : "", port.poe ? "PoE" : ""].filter(Boolean);
  return (
    <div className="rack-port-tooltip" role="tooltip" style={{ left: rect.left + rect.width / 2, top: rect.top - 8 }}>
      <strong>{`${t("Port")} ${portDisplayName(device, port.id)}`}</strong>
      <span className="rack-port-tooltip-kind">
        <i className="legend-port connected" data-speed={portSpeed(port.type)} aria-hidden="true" />
        {t(portKindLabel(port.type))}
      </span>
      <span>{link || rearLink ? `${t("Connecté")} · ${t(cableTypeLabel((link ?? rearLink)!.cableType))}` : t("Libre")}</span>
      {route(false).map((peer) => (
        <span key={peer}>→ {peer}</span>
      ))}
      {rearLink && <span>{t("Arrière")}</span>}
      {route(true).map((peer) => (
        <span key={peer}>→ {peer}</span>
      ))}
      {tags.length > 0 && <em>{tags.join(" · ")}</em>}
    </div>
  );
}

import { cableTypeLabel } from "../../domain/cables";
import type { PhysicalLink, Project } from "../../domain/model";
import { cableColors, linkSpeed } from "../../domain/portColors";
import { portDisplayName, portSpeed } from "../../domain/ports";
import { t } from "../../i18n";

type CableEnd = { x: number; y: number };
/** A cable drawn on a rack: an end is missing when it leaves for another rack. */
type RackCableLine = { link: PhysicalLink; from?: CableEnd; to?: CableEnd; path: string };

/** The cables over the rack faces, in the coordinates of the board. */
export function RackCablingLayer({
  project,
  lines,
  activeLinkId,
  selectedLinkId,
  width,
  height,
  onSelectLink,
  onLinkHover,
}: {
  project: Project;
  lines: RackCableLine[];
  activeLinkId: string;
  selectedLinkId: string;
  width: number;
  height: number;
  onSelectLink: (linkId: string) => void;
  onLinkHover: (linkId: string) => void;
}) {
  return (
    <svg className="rack-cabling-layer" viewBox={`0 0 ${width} ${height}`} aria-label={t("Liaisons de brassage")}>
      {lines.map(({ link, path, from, to }) => {
        const active = link.id === activeLinkId;
        const end = (deviceId: string, portId: string) => {
          const device = project.devices.find((item) => item.id === deviceId);
          return device ? `${device.name} ${t("port")} ${portDisplayName(device, portId)}` : "?";
        };
        const accessibleName = `${t(cableTypeLabel(link.cableType))}: ${end(link.sourceDeviceId, link.sourcePortId)} → ${end(link.targetDeviceId, link.targetPortId)}`;
        // The cable takes the colour of the ports it joins (the slower one), with a dark outline
        // of the same hue; its type is told by the list and the tooltips.
        const speedOf = (deviceId: string, portId: string) => {
          const port = project.devices.find((item) => item.id === deviceId)?.ports.find((item) => item.id === portId);
          return port && portSpeed(port.type);
        };
        const { stroke, outline } = cableColors(
          linkSpeed(speedOf(link.sourceDeviceId, link.sourcePortId), speedOf(link.targetDeviceId, link.targetPortId)),
        );
        return (
          <g key={link.id} className={`rack-cable ${active ? "active" : ""} ${activeLinkId && !active ? "dimmed" : ""}`}>
            {/* About 1 px of dark outline around the green, readable on light and dark faces. */}
            <path
              d={path}
              fill="none"
              stroke={outline}
              strokeWidth={active ? 6 : 4.5}
              strokeLinecap="round"
              className="rack-cable-halo"
              aria-hidden="true"
            />
            {/* The selected / hovered cable gets a soft band of its own colour. */}
            {active && (
              <path
                d={path}
                fill="none"
                stroke={stroke}
                strokeOpacity={0.35}
                strokeWidth={12}
                strokeLinecap="round"
                className="rack-cable-halo"
                aria-hidden="true"
              />
            )}
            <path
              d={path}
              fill="none"
              stroke={stroke}
              strokeWidth={active ? 4 : 2.5}
              strokeLinecap="round"
              strokeDasharray={
                link.cableType === "Fibre multimode" || link.cableType === "Fibre monomode" || link.cableType === "AOC" ? "5 3" : undefined
              }
              className="rack-cable-visible"
              role="button"
              tabIndex={0}
              aria-label={accessibleName}
              aria-pressed={link.id === selectedLinkId}
              onClick={() => onSelectLink(link.id)}
              onPointerEnter={() => onLinkHover(link.id)}
              onPointerLeave={() => onLinkHover("")}
              onFocus={() => onLinkHover(link.id)}
              onBlur={() => onLinkHover("")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectLink(link.id);
                }
              }}
            >
              <title>{`${t(cableTypeLabel(link.cableType))} · ${from ? t("Port raccordé") : t("Vers une autre baie")}`}</title>
            </path>
            {/* A dot on each port end of the cable. */}
            {[from, to].map(
              (point, index) =>
                point && (
                  <circle
                    key={index}
                    cx={point.x}
                    cy={point.y}
                    r={active ? 4 : 3}
                    fill={stroke}
                    stroke={outline}
                    strokeWidth={1}
                    className="rack-cable-end"
                    aria-hidden="true"
                  />
                ),
            )}
          </g>
        );
      })}
    </svg>
  );
}

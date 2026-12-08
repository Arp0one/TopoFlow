import { t } from "../../i18n";
import { catalog } from "../../domain/catalog";
import { rackCapacity } from "../../domain/racks";
import type { Device, Project } from "../../domain/model";

/** The footprint lives in the domain, shared with the 3D plan view. */
export { rackFootprint as rackFootprintSize } from "../../domain/plan3d";

/**
 * A rack on a floor plan: its footprint to scale seen from above (front edge marked), with its
 * name below; hovering or focusing it reveals a small front view of its units and equipment.
 */
export function PlanRack({ project, rack }: { project: Project; rack: Device }) {
  const capacity = rackCapacity(rack);
  const unit = Math.max(3, Math.min(7, Math.floor(210 / capacity)));
  const mounted = Object.entries(project.rackPlacements)
    .filter(([, placement]) => placement.rackId === rack.id)
    .map(([id, placement]) => ({ device: project.devices.find((item) => item.id === id), ...placement }))
    .filter((item): item is typeof item & { device: Device } => !!item.device)
    .sort((a, b) => b.start - a.start);
  const used = mounted.reduce((sum, item) => sum + item.height, 0);
  return (
    <>
      <span className="plan-rack-footprint" aria-hidden="true">
        <span className="plan-rack-front" />
      </span>
      <span className="plan-rack-label">
        <strong>{rack.name}</strong>
        <small>
          {used}/{capacity}U
        </small>
      </span>
      <span className="plan-rack-facade" role="tooltip">
        <span className="plan-rack-elevation" style={{ height: capacity * unit + 6 }}>
          {mounted.map((item) => (
            <i
              key={item.device.id}
              style={{
                top: 3 + (capacity - (item.start + item.height - 1)) * unit,
                height: Math.max(2, item.height * unit - 1),
                background: catalog[item.device.type].color,
              }}
            />
          ))}
        </span>
        <span className="plan-rack-contents">
          <strong>
            {rack.name} · {capacity}U
          </strong>
          {mounted.length ? (
            mounted.map((item) => (
              <span key={item.device.id}>
                <i style={{ background: catalog[item.device.type].color }} />U{item.start}
                {item.height > 1 ? `–${item.start + item.height - 1}` : ""} · {item.device.name}
              </span>
            ))
          ) : (
            <span>{t("Baie vide")}</span>
          )}
        </span>
      </span>
    </>
  );
}

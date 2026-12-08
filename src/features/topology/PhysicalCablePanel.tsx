import { cableTypeLabel, physicalCableTypes } from "../../domain/cables";
import type { PhysicalLink, Project } from "../../domain/model";
import { findPort, setPhysicalLinkType, supportsPhysicalCable } from "../../domain/physicalLinks";
import { portDisplayName } from "../../domain/ports";
import { t } from "../../i18n";
import { SelectField } from "../../shared/ui/Fields";

/** The fields of a real cable, the same one as in the Baies workspace. */
export function PhysicalCablePanel({
  project,
  link,
  commit,
}: {
  project: Project;
  link: PhysicalLink;
  commit: (fn: (p: Project) => Project) => void;
}) {
  const from = findPort(project, { deviceId: link.sourceDeviceId, portId: link.sourcePortId });
  const to = findPort(project, { deviceId: link.targetDeviceId, portId: link.targetPortId });
  const describe = (end: typeof from, rear?: boolean) =>
    end.device && end.port ? `${end.device.name} · ${t("port")} ${portDisplayName(end.device, end.port.id)}${rear ? ` · ${t("arrière")}` : ""}` : "—";
  const allowed = physicalCableTypes.filter(
    (type) => from.port && to.port && supportsPhysicalCable(from.port, type) && supportsPhysicalCable(to.port, type),
  );
  const same = (other: PhysicalLink) =>
    [other.sourceDeviceId, other.targetDeviceId].sort().join() === [link.sourceDeviceId, link.targetDeviceId].sort().join();
  const bundled = project.physicalLinks.filter((other) => same(other) && other.cableType === link.cableType).length;
  return (
    <>
      <p className="muted">{describe(from, link.sourceRear)}</p>
      <p className="muted">{describe(to, link.targetRear)}</p>
      {bundled >= 3 && (
        <p className="muted">
          {bundled} {t("câbles dans ce faisceau : le détail est dans Baies.")}
        </p>
      )}
      <SelectField
        label={t("Type de câble")}
        value={link.cableType}
        onChange={(type) => commit((p) => setPhysicalLinkType(p, link.id, type as PhysicalLink["cableType"]) ?? p)}
        options={allowed.map((value) => ({ value, label: t(cableTypeLabel(value)) }))}
      />
    </>
  );
}

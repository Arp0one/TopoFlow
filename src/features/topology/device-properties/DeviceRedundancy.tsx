import type { Device, Project } from "../../../domain/model";
import { redundancyLabels, redundancyPeers, type RedundancyMode } from "../../../domain/redundancy";
import { t } from "../../../i18n";
import { Field, SelectField } from "../../../shared/ui/Fields";

/** Stack or high-availability pair of a device: members share a group name. */
export function DeviceRedundancy({ p, d, update }: { p: Project; d: Device; update: (patch: Partial<Device>) => void }) {
  const peers = redundancyPeers(p, d);
  return (
    <>
      <SelectField
        label={t("Redondance")}
        value={d.redundancy?.mode ?? ""}
        onChange={(mode) => update({ redundancy: mode ? { mode: mode as RedundancyMode, group: d.redundancy?.group ?? "" } : undefined })}
        options={[
          { value: "", label: t("Aucune") },
          ...(Object.keys(redundancyLabels) as RedundancyMode[]).map((value) => ({ value, label: t(redundancyLabels[value]) })),
        ]}
      />
      {d.redundancy && (
        <Field
          label={t("Nom du groupe")}
          value={d.redundancy.group}
          placeholder="HA-01"
          maxLength={40}
          onChange={(group) => update({ redundancy: { ...d.redundancy!, group } })}
        />
      )}
      {peers.length > 0 && (
        <p className="muted">
          {t("Avec")} {peers.map((peer) => peer.name).join(", ")}
        </p>
      )}
    </>
  );
}

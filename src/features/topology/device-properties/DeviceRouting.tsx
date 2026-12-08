import { parseIPv4, parseIPv6 } from "../../../domain/addressing";
import { boxModeLabels, routingLabels } from "../../../domain/interfaces";
import type { Device } from "../../../domain/model";
import { t } from "../../../i18n";
import { Field, SelectField } from "../../../shared/ui/Fields";

/** How a router or firewall routes, and the routes worth writing down. */
export function DeviceRouting({ d, update }: { d: Device; update: (patch: Partial<Device>) => void }) {
  return (
    <>
      <SelectField
        label={t("Routage")}
        value={d.routing ?? ""}
        onChange={(routing) => update({ routing: (routing || undefined) as Device["routing"] })}
        options={[
          { value: "", label: t("Non renseigné") },
          ...(Object.keys(routingLabels) as NonNullable<Device["routing"]>[]).map((value) => ({ value, label: t(routingLabels[value]) })),
        ]}
      />
      {d.routing && (
        <Field
          label={t("Routes")}
          value={d.routes ?? ""}
          placeholder="0.0.0.0/0 → 192.168.1.1"
          maxLength={2000}
          onChange={(routes) => update({ routes: routes.trim() ? routes : undefined })}
        />
      )}
    </>
  );
}

/** Whether an Internet box routes the network itself or only passes the line on. */
export function DeviceBoxMode({ d, update }: { d: Device; update: (patch: Partial<Device>) => void }) {
  return (
    <SelectField
      label={t("Mode de la box")}
      value={d.boxMode ?? ""}
      onChange={(mode) => update({ boxMode: (mode || undefined) as Device["boxMode"] })}
      options={[
        { value: "", label: t("Non renseigné") },
        ...(Object.keys(boxModeLabels) as NonNullable<Device["boxMode"]>[]).map((value) => ({ value, label: t(boxModeLabels[value]) })),
      ]}
    />
  );
}

/** An Internet box's public address (its LAN side is not documented): IPv4 or IPv6. */
export function DevicePublicIp({ d, update }: { d: Device; update: (patch: Partial<Device>) => void }) {
  const value = (d.publicIp ?? "").trim();
  const invalid = !!value && parseIPv4(value) === undefined && parseIPv6(value) === undefined;
  return (
    <>
      <Field label={t("IP publique")} value={d.publicIp ?? ""} onChange={(publicIp) => update({ publicIp: publicIp.trim() || undefined })} />
      {invalid && (
        <p className="ip-mask-error" role="alert">
          {t("Adresse IPv4 ou IPv6 attendue.")}
        </p>
      )}
    </>
  );
}

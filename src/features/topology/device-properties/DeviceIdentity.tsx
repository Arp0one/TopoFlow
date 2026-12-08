import { catalog, offeredDeviceTypes } from "../../../domain/catalog";
import { hasDeviceProperty } from "../../../domain/deviceProperties";
import { deviceStatusLabels, type DeviceStatus } from "../../../domain/lifecycle";
import { localizedDeviceName, type Device } from "../../../domain/model";
import { t } from "../../../i18n";
import { Field, SelectField } from "../../../shared/ui/Fields";
import { brandLogoPatch } from "../../../shared/logos/defaultLogos";
import type { DevicePanelProps } from "./types";

/** What a device is: name, type, status, and its maker and model, or its operator and offer. */
export function DeviceIdentity({ p, d, update }: Pick<DevicePanelProps, "p" | "d" | "update">) {
  const has = (property: Parameters<typeof hasDeviceProperty>[1]) => hasDeviceProperty(d.type, property);
  const hardware = has("manufacturer");
  const service = has("provider") || has("offer");
  return (
    <>
      <Field
        label={t("Nom de l’équipement")}
        value={localizedDeviceName(d, t(catalog[d.type].label))}
        onChange={(name) => update({ name, autoNamed: false })}
      />
      <SelectField
        label={t("Type")}
        value={d.type}
        onChange={(type) => update({ type: type as Device["type"] })}
        options={offeredDeviceTypes
          .map((type) => ({ value: type as string, label: t(catalog[type].label) }))
          .sort((a, b) => a.label.localeCompare(b.label))}
      />
      {has("serial") && (
        <SelectField
          label={t("Statut")}
          value={d.status ?? "active"}
          onChange={(status) => update({ status: status === "active" ? undefined : (status as DeviceStatus) })}
          options={(Object.keys(deviceStatusLabels) as DeviceStatus[]).map((value) => ({ value, label: t(deviceStatusLabels[value]) }))}
        />
      )}
      {has("customType") && (
        <Field
          label={t("Type affiché")}
          value={d.customType ?? ""}
          placeholder={t("Objet libre")}
          maxLength={40}
          onChange={(customType) => update({ customType: customType.trim() ? customType : undefined })}
        />
      )}
      {(hardware || service || has("os")) && (
        <div className="field-row">
          {hardware && (
            <>
              <Field
                label={t("Fabricant")}
                value={d.manufacturer}
                // The matching logo is picked automatically (see brandLogoPatch).
                onChange={(manufacturer) => update({ manufacturer, ...brandLogoPatch(p, d, manufacturer) })}
              />
              {has("model") && <Field label={t("Modèle")} value={d.model} onChange={(model) => update({ model })} />}
            </>
          )}
          {service && (
            <>
              {has("provider") && (
                <Field
                  label={t(d.type === "box" ? "Opérateur" : d.type === "domain" ? "Registrar" : "Opérateur / fournisseur")}
                  value={d.manufacturer}
                  onChange={(manufacturer) => update({ manufacturer, ...brandLogoPatch(p, d, manufacturer) })}
                />
              )}
              {has("offer") && (
                <Field
                  label={t(d.type === "box" ? "Modèle" : d.type === "domain" ? "Hébergeur DNS" : "Service / offre")}
                  value={d.model}
                  onChange={(model) => update({ model })}
                />
              )}
            </>
          )}
          {has("os") && <Field label={t("Système d’exploitation")} value={d.model} onChange={(model) => update({ model })} />}
        </div>
      )}
    </>
  );
}

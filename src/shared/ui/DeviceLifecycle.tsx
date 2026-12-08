import { ChevronRight } from "lucide-react";
import type { Device } from "../../domain/model";
import { t } from "../../i18n";
import { Field } from "./Fields";

const asDate = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

/**
 * Firmware and key dates of a device, edited in the rack properties: inventory, not part of the
 * diagram (the topology neither shows nor edits them).
 */
export function DeviceLifecycle({
  device,
  update,
  disabled = false,
}: {
  device: Device;
  update: (patch: Partial<Device>) => void;
  disabled?: boolean;
}) {
  return (
    <details className="device-lifecycle collapsible">
      <summary>
        <ChevronRight className="summary-chevron" size={14} aria-hidden="true" />
        {t("Cycle de vie")}
      </summary>
      <Field
        label={t("Version du firmware")}
        value={device.firmware ?? ""}
        readOnly={disabled}
        onChange={(firmware) => update({ firmware: firmware.trim() || undefined })}
      />
      <Field
        label={t("Date d’achat")}
        type="date"
        value={device.purchaseDate ?? ""}
        readOnly={disabled}
        onChange={(value) => update({ purchaseDate: asDate(value) })}
      />
      <Field
        label={t("Fin de garantie")}
        type="date"
        value={device.warrantyEnd ?? ""}
        readOnly={disabled}
        onChange={(value) => update({ warrantyEnd: asDate(value) })}
      />
      <Field
        label={t("Fin de support")}
        type="date"
        value={device.supportEnd ?? ""}
        readOnly={disabled}
        onChange={(value) => update({ supportEnd: asDate(value) })}
      />
    </details>
  );
}

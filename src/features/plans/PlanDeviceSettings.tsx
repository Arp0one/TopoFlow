import { X } from "lucide-react";
import { deviceTypeLabel } from "../../domain/catalog";
import type { Device } from "../../domain/model";
import { t } from "../../i18n";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { CoverageFields } from "../../shared/ui/CoverageFields";

/**
 * Settings of the access point or camera selected on the plan, at the top of the side panel:
 * mounting, announced coverage area or power, camera view. The same fields as in the topology
 * properties.
 */
export function PlanDeviceSettings({
  device,
  placed,
  readOnly,
  update,
  onRemove,
  onClose,
}: {
  device: Device;
  /** On the active plan: it can be taken off. */
  placed: boolean;
  readOnly: boolean;
  update: (patch: Partial<Device>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  return (
    <section className="plan-device-settings" aria-label={`${t("Réglages")} : ${device.name}`}>
      <header>
        <span className="device-icon">
          <NetworkSymbol type={device.type} />
        </span>
        <span>
          <strong>{device.name}</strong>
          <small>{deviceTypeLabel(device, t)}</small>
        </span>
        <button type="button" className="icon-button" aria-label={t("Fermer les réglages")} title={t("Fermer les réglages")} onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <div className="plan-device-settings-fields">
        <CoverageFields device={device} update={update} readOnly={readOnly} />
      </div>
      <p className="plan-device-settings-hint">
        {device.type === "wifi"
          ? t("Avec une surface annoncée, la couverture est calée sur elle ; laissez vide pour utiliser la puissance.")
          : t("Laissez un champ vide pour sa valeur par défaut.")}
      </p>
      {placed && (
        <button type="button" className="secondary plan-device-settings-remove" disabled={readOnly} onClick={onRemove}>
          {t("Retirer du plan")}
        </button>
      )}
    </section>
  );
}

import { X } from "lucide-react";
import { t } from "../i18n";
import { deviceTypeLabel } from "../domain/catalog";
import { formatIpMask } from "../domain/addressing";
import { deviceInterfaces, hasInterfaces } from "../domain/interfaces";
import { localizedDeviceName, type Device, type Project } from "../domain/model";
import { NetworkSymbol } from "../shared/ui/NetworkSymbol";
import { resolveIcon } from "../shared/logos/defaultLogos";

/**
 * Presentation mode: the short read-only card of the clicked device (identity, addresses,
 * services, notes), in place of the editing panel.
 */
export function PresentationCard({ project, device, onClose }: { project: Project; device: Device; onClose: () => void }) {
  const label = deviceTypeLabel(device, t);
  const icon = resolveIcon(project, device.iconId);
  const site = project.devices.find((item) => item.id === device.siteId)?.name;
  const interfaces = hasInterfaces(device.type) ? deviceInterfaces(device) : [];
  const rows: [string, string][] = [
    [t("Fabricant"), device.manufacturer],
    [t("Modèle"), device.model],
    ...(interfaces.length
      ? interfaces.map((item): [string, string] => [
          item.name,
          [formatIpMask(item.ip, item.mask), item.vlan && `VLAN ${item.vlan}`].filter(Boolean).join(" · "),
        ])
      : [[t("IP / masque"), formatIpMask(device.ip, device.mask)] as [string, string], [t("VLAN"), device.vlan] as [string, string]]),
    [t("Site"), site ?? ""],
    [t("Wi-Fi"), device.wireless ? t("Connecté en Wi-Fi") : ""],
  ];
  return (
    <aside className="presentation-card" aria-label={localizedDeviceName(device, label)}>
      <header>
        <NetworkSymbol type={device.type} className="presentation-card-symbol" />
        <div>
          <strong>{localizedDeviceName(device, label)}</strong>
          <small>{label}</small>
        </div>
        {icon && <img src={icon.dataUrl} alt="" />}
        <button type="button" className="icon-button" aria-label={t("Fermer")} title={t("Fermer")} onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <dl>
        {rows
          .filter(([, value]) => value.trim())
          .map(([name, value], index) => (
            <div key={`${name}-${index}`}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {!!device.services?.length && (
        <ul className="presentation-card-services">
          {device.services.map((service) => {
            const serviceIcon = resolveIcon(project, service.iconId);
            return (
              <li key={service.id}>
                {serviceIcon && <img src={serviceIcon.dataUrl} alt="" />}
                {service.name}
              </li>
            );
          })}
        </ul>
      )}
      {device.notes.trim() && <p className="presentation-card-notes">{device.notes.trim()}</p>}
    </aside>
  );
}

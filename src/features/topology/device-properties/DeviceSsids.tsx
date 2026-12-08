import { Plus, X } from "lucide-react";
import { SSIDS_MAX, uid, type Device } from "../../../domain/model";
import { t } from "../../../i18n";

/** The Wi-Fi networks broadcast by an access point, each with its VLAN. */
export function DeviceSsids({ d, update }: { d: Device; update: (patch: Partial<Device>) => void }) {
  const ssids = d.ssids ?? [];
  const save = (next: NonNullable<Device["ssids"]>) => update({ ssids: next.length ? next : undefined });
  const change = (id: string, patch: { name?: string; vlan?: string }) => save(ssids.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  return (
    <div className="field device-ssids">
      <span id={`ssids-${d.id}`}>{t("Réseaux Wi-Fi (SSID)")}</span>
      {ssids.length > 0 && (
        <ul aria-labelledby={`ssids-${d.id}`}>
          {ssids.map((item, index) => (
            <li key={item.id}>
              <input
                aria-label={`${t("Nom du SSID")} ${index + 1}`}
                placeholder={t("Nom du SSID")}
                maxLength={32}
                value={item.name}
                onChange={(event) => change(item.id, { name: event.target.value })}
              />
              <input
                aria-label={`${t("VLAN")} ${index + 1}`}
                placeholder={t("VLAN")}
                maxLength={60}
                value={item.vlan}
                onChange={(event) => change(item.id, { vlan: event.target.value })}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={`${t("Retirer")} ${item.name}`}
                title={`${t("Retirer")} ${item.name}`}
                onClick={() => save(ssids.filter((other) => other.id !== item.id))}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {ssids.length < SSIDS_MAX && (
        <button type="button" className="secondary device-interface-add" onClick={() => save([...ssids, { id: uid(), name: "", vlan: "" }])}>
          <Plus size={15} aria-hidden="true" /> {t("Ajouter un SSID")}
        </button>
      )}
    </div>
  );
}

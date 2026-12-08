import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { t } from "../../../i18n";
import { INTERFACES_MAX, uid, type DeviceInterface } from "../../../domain/model";
import { deviceInterfaces, interfacesPatch, primaryInterface } from "../../../domain/interfaces";
import { IpMaskInput } from "../../../shared/ui/IpMaskInput";
import type { DevicePanelProps } from "./types";

/**
 * Interfaces of a firewall or router (WAN, LAN, one per VLAN…), each with its IP / mask and
 * VLAN. The primary one is shown on the card; the device's ip / mask / vlan follow the list.
 */
export function DeviceInterfaces({ d, update }: Pick<DevicePanelProps, "d" | "update">) {
  const list = deviceInterfaces(d);
  const main = primaryInterface(list);
  const save = (next: DeviceInterface[]) => update(interfacesPatch(next));
  const change = (id: string, patch: Partial<DeviceInterface>) => save(list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const add = () =>
    save([
      ...list,
      // Named after the usual roles (LAN, then WAN), then numbered; the first one is primary.
      {
        id: uid(),
        name: ["LAN", "WAN"][list.length] ?? `Interface ${list.length + 1}`,
        ip: "",
        mask: "",
        vlan: "",
        primary: !list.length || undefined,
      },
    ]);
  const remove = (id: string) => {
    const next = list.filter((item) => item.id !== id);
    // Removing the primary interface makes the first remaining one primary.
    if (next.length && !next.some((item) => item.primary)) next[0] = { ...next[0], primary: true };
    save(next);
  };
  return (
    <div className="field device-interfaces">
      <span id={`interfaces-${d.id}`}>{t("Interfaces")}</span>
      {list.length > 0 && (
        <ul aria-labelledby={`interfaces-${d.id}`}>
          {list.map((item, index) => (
            <li key={item.id}>
              <div className="device-interface-head">
                <InterfaceName value={item.name} label={`${t("Nom de l’interface")} ${index + 1}`} onCommit={(name) => change(item.id, { name })} />
                <label className="device-interface-primary" title={t("Adresse affichée sur la carte")}>
                  <input
                    type="radio"
                    name={`primary-${d.id}`}
                    checked={main?.id === item.id}
                    onChange={() => save(list.map((other) => ({ ...other, primary: other.id === item.id || undefined })))}
                  />
                  {t("Principale")}
                </label>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${t("Retirer l’interface")} ${item.name}`}
                  title={`${t("Retirer l’interface")} ${item.name}`}
                  onClick={() => remove(item.id)}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="device-interface-address">
                <IpMaskInput
                  ip={item.ip}
                  mask={item.mask}
                  label={`${t("IP / masque")} · ${item.name}`}
                  onCommit={(value) => change(item.id, value)}
                />
                <InterfaceVlan value={item.vlan} label={`${t("VLAN")} · ${item.name}`} onCommit={(vlan) => change(item.id, { vlan })} />
              </div>
              <InterfaceVlan
                value={item.ipv6 ?? ""}
                placeholder="2001:db8::1/64"
                label={`IPv6 · ${item.name}`}
                onCommit={(ipv6) => change(item.id, { ipv6: ipv6 || undefined })}
              />
            </li>
          ))}
        </ul>
      )}
      {list.length < INTERFACES_MAX && (
        <button type="button" className="secondary device-interface-add" onClick={add}>
          <Plus size={15} aria-hidden="true" /> {t("Ajouter une interface")}
        </button>
      )}
    </div>
  );
}

/** Renamed on blur or Enter; an emptied name falls back to the previous one. */
function InterfaceName({ value, label, onCommit }: { value: string; label: string; onCommit: (name: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={label}
      maxLength={60}
      placeholder="LAN"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        const name = draft.trim();
        if (name && name !== value) onCommit(name);
        else setDraft(value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") setDraft(value);
      }}
    />
  );
}

function InterfaceVlan({
  value,
  label,
  placeholder,
  onCommit,
}: {
  value: string;
  label: string;
  placeholder?: string;
  onCommit: (vlan: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={label}
      maxLength={60}
      placeholder={placeholder ?? t("VLAN")}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => draft.trim() !== value && onCommit(draft.trim())}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") setDraft(value);
      }}
    />
  );
}

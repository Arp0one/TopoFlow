import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { t } from "../../../i18n";
import { SERVICES_MAX, uid, type DeviceService } from "../../../domain/model";
import { brandLogoPatch, logoForBrand, resolveIcon } from "../../../shared/logos/defaultLogos";
import { LogoChoice } from "../../../shared/logos/LogoPicker";
import type { DevicePanelProps } from "./types";

const NAME_MAX = 60;
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Services and applications of a device: one list for a VPN on a firewall or the apps of a
 * TrueNAS. Each entry has a name and an optional logo; the card shows them as badges. The logo
 * is picked from the name; a click on it opens the logo choice, the same as the device's.
 */
export function DeviceServices({ p, d, update, commit }: Pick<DevicePanelProps, "p" | "d" | "update" | "commit">) {
  const [choosing, setChoosing] = useState<string>();
  const services = d.services ?? [];
  const save = (next: DeviceService[]) => update({ services: next.length ? next : undefined });
  const change = (id: string, patch: Partial<DeviceService>) =>
    save(services.map((service) => (service.id === id ? { ...service, ...patch } : service)));
  const add = (typed: string) => {
    const name = typed.trim().slice(0, NAME_MAX);
    if (!name || services.length >= SERVICES_MAX) return;
    // The matching logo, if any (Nextcloud, Docker, Proxmox…), is picked automatically.
    save([...services, { id: uid(), name, iconId: logoForBrand(p, name)?.id }]);
  };
  return (
    <div className="field device-services">
      <span id={`services-${d.id}`}>{t("Services et applications")}</span>
      {services.length > 0 && (
        <ul aria-labelledby={`services-${d.id}`}>
          {services.map((service) => {
            const icon = resolveIcon(p, service.iconId);
            return (
              <li key={service.id}>
                <button
                  type="button"
                  className="device-service-logo"
                  data-logo-trigger
                  aria-expanded={choosing === service.id}
                  aria-label={`${t("Logo de")} ${service.name}`}
                  title={icon ? `${t("Logo de")} ${service.name} : ${t(icon.name)}` : `${t("Choisir un logo pour")} ${service.name}`}
                  onClick={() => setChoosing(choosing === service.id ? undefined : service.id)}
                >
                  {icon ? <img src={icon.dataUrl} alt="" /> : <span className="device-service-dot" aria-hidden="true" />}
                </button>
                <ServiceName
                  value={service.name}
                  // Renamed: an automatic logo follows the new name; one picked by hand stays.
                  onCommit={(name) =>
                    change(service.id, { name, ...brandLogoPatch(p, { iconId: service.iconId, manufacturer: service.name }, name) })
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${t("Retirer")} ${service.name}`}
                  title={`${t("Retirer")} ${service.name}`}
                  onClick={() => save(services.filter((item) => item.id !== service.id))}
                >
                  <X size={14} />
                </button>
                {choosing === service.id && (
                  <LogoChoice
                    project={p}
                    commit={commit}
                    value={service.iconId}
                    label={`${t("Logo de")} ${service.name}`}
                    onChange={(iconId) => {
                      change(service.id, { iconId });
                      setChoosing(undefined);
                    }}
                    onClose={() => setChoosing(undefined)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {services.length < SERVICES_MAX && <ServiceAdd services={services} onAdd={add} />}
    </div>
  );
}

/** Renamed on blur or Enter; an emptied name falls back to the previous one. */
function ServiceName({ value, onCommit }: { value: string; onCommit: (name: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={t("Nom du service")}
      maxLength={NAME_MAX}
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

/** The name of a new service, typed: no list to choose from. A known brand brings its logo. */
function ServiceAdd({ services, onAdd }: { services: DeviceService[]; onAdd: (name: string) => void }) {
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const isNew = !!typed && !services.some((service) => sameName(service.name, typed));
  const addTyped = () => {
    if (!isNew) return;
    onAdd(typed);
    setQuery("");
  };
  return (
    <div className="device-service-add">
      <input
        aria-label={t("Nouveau service ou application")}
        maxLength={NAME_MAX}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            addTyped();
          }
        }}
      />
      <button type="button" className="secondary" disabled={!isNew} onClick={addTyped}>
        <Plus size={15} aria-hidden="true" /> {t("Ajouter")}
      </button>
    </div>
  );
}

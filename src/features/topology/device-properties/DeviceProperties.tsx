import { dimensions } from "../../../domain/racks";
import { hasDeviceProperty, adminLink } from "../../../domain/deviceProperties";
import { t } from "../../../i18n";
import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronRight, RotateCcw } from "lucide-react";
import { catalog, deviceTypeLabel } from "../../../domain/catalog";
import { DEFAULT_DEVICE_SIZE, localizedDeviceName } from "../../../domain/model";
import { Field, SelectField } from "../../../shared/ui/Fields";
import type { DevicePanelProps } from "./types";
import { LogoPicker } from "../../../shared/logos/LogoPicker";
import { IpMaskInput } from "../../../shared/ui/IpMaskInput";
import { DeviceNotes } from "./DeviceNotes";
import { DeviceIdentity } from "./DeviceIdentity";
import { DeviceRedundancy } from "./DeviceRedundancy";
import { DeviceSsids } from "./DeviceSsids";
import { DeviceServices } from "./DeviceServices";
import { DeviceInterfaces } from "./DeviceInterfaces";
import { DeviceBoxMode, DevicePublicIp, DeviceRouting } from "./DeviceRouting";
import { hasInterfaces } from "../../../domain/interfaces";
import { CoverageFields } from "../../../shared/ui/CoverageFields";
export function DeviceProperties({ p, d, update, commit, onSelect }: DevicePanelProps) {
  const has = (property: Parameters<typeof hasDeviceProperty>[1]) => hasDeviceProperty(d.type, property);
  const size = dimensions(d, undefined, p.devices.filter((vm) => vm.hostId === d.id).length, !!d.hostId);
  const dimensionsLocked = !!d.hostId || (d.type === "hypervisor" && !!d.vmCollapsed);
  const sites = p.devices.filter((site) => site.type === "site");
  return (
    <>
      <DeviceIdentity p={p} d={d} update={update} />
      {has("address") && <Field label={t("Adresse du site")} value={d.location} onChange={(location) => update({ location })} />}
      {has("siteMembers") && (
        <>
          <div className="section-label">{t("Équipements du site")}</div>
          {p.devices
            .filter((item) => item.siteId === d.id)
            .map((item) => (
              <button className="site-member" key={item.id} onClick={() => onSelect({ nodes: [item.id] })}>
                {localizedDeviceName(item, t(catalog[item.type].label))}
                <small>{deviceTypeLabel(item, t)}</small>
              </button>
            ))}
          {!p.devices.some((item) => item.siteId === d.id) && <p className="muted">{t("Aucun équipement rattaché.")}</p>}
        </>
      )}
      {d.type === "domain" && (
        <Field
          label={t("Expiration")}
          type="date"
          value={d.expires ?? ""}
          onChange={(expires) => update({ expires: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? expires : undefined })}
        />
      )}
      {hasInterfaces(d.type) && <DeviceInterfaces d={d} update={update} />}
      {has("routing") && <DeviceRouting d={d} update={update} />}
      {has("boxMode") && <DeviceBoxMode d={d} update={update} />}
      {has("publicIp") && <DevicePublicIp d={d} update={update} />}
      {!hasInterfaces(d.type) && has("ip") && (
        <Field
          label={t("Adresse IPv6")}
          value={d.ipv6 ?? ""}
          placeholder="2001:db8::1/64"
          onChange={(ipv6) => update({ ipv6: ipv6.trim() || undefined })}
        />
      )}
      {has("ssids") && <DeviceSsids d={d} update={update} />}
      {has("redundancy") && <DeviceRedundancy p={p} d={d} update={update} />}
      {!hasInterfaces(d.type) && (has("ip") || has("vlan")) && (
        <div className="field-row field-row-network">
          {has("ip") && (
            <label className="field">
              <span>{t("IP / masque")}</span>
              <IpMaskInput ip={d.ip} mask={d.mask} label={t("IP / masque")} onCommit={(value) => update(value)} />
            </label>
          )}
          {has("vlan") && <Field label={t("VLAN")} value={d.vlan} placeholder="10, 20" onChange={(vlan) => update({ vlan })} />}
        </div>
      )}
      {has("wireless") && (
        <button
          type="button"
          className="equipment-position-switch"
          role="switch"
          aria-checked={Boolean(d.wireless)}
          onClick={() => update({ wireless: d.wireless ? undefined : true })}
        >
          <span>{t("Connecté en Wi-Fi")}</span>
          <span className="equipment-switch-track" aria-hidden="true">
            <span />
          </span>
        </button>
      )}
      {/* Floor plan settings of an access point or a camera (also editable from the Plans workspace). */}
      {(has("mounting") || has("wifiPower") || has("cameraView")) && <CoverageFields device={d} update={update} />}
      {has("adminUrl") && <AdminUrlField value={d.adminUrl} onChange={(adminUrl) => update({ adminUrl })} />}
      {has("site") && sites.length >= 2 && (
        <SelectField
          label={t("Site de rattachement")}
          value={d.siteId || ""}
          onChange={(siteId) => update({ siteId })}
          options={[
            { value: "", label: t("Partagé / hors site") },
            ...sites.map((site) => ({
              value: site.id,
              label: localizedDeviceName(site, t(catalog[site.type].label)),
            })),
          ]}
        />
      )}
      {has("vmHost") && (
        <SelectField
          label={t("Hyperviseur")}
          value={d.hostId || ""}
          onChange={(hostId) => update({ hostId: hostId || undefined })}
          options={[
            { value: "", label: t("Afficher sur le schéma") },
            ...p.devices
              .filter((h) => h.type === "hypervisor")
              .map((h) => ({
                value: h.id,
                label: localizedDeviceName(h, t(catalog[h.type].label)),
              })),
          ]}
        />
      )}
      {/* No logo on Internet either: a carrier's logo belongs to the access link, not to Internet. */}
      {d.type !== "rack" && d.type !== "cloud" && (
        <LogoPicker value={d.iconId} project={p} commit={commit} onChange={(iconId) => update({ iconId })} />
      )}
      {has("services") && <DeviceServices p={p} d={d} update={update} commit={commit} />}
      <DeviceNotes d={d} update={update} />
      <button
        type="button"
        className="equipment-position-switch"
        role="switch"
        aria-checked={Boolean(d.locked)}
        onClick={() => update({ locked: !d.locked })}
      >
        <span>{t("Verrouiller la position")}</span>
        <span className="equipment-switch-track" aria-hidden="true">
          <span />
        </span>
      </button>
      <details className="equipment-display-settings collapsible">
        <summary>
          <ChevronRight className="summary-chevron" size={14} aria-hidden="true" />
          {t("Taille sur le schéma")}
        </summary>
        {d.type !== "rack" && (
          <div className="equipment-display-dimensions">
            <Field
              label={t("Largeur (px)")}
              type="number"
              value={String(size.width)}
              readOnly={dimensionsLocked}
              onInput={(v) => {
                const n = Number(v);
                if (Number.isInteger(n) && n >= 210 && n <= 800) update({ width: n });
              }}
              onChange={(v) =>
                update({
                  width: Math.max(210, Math.min(800, Math.round(Number(v) || 210))),
                })
              }
            />
            <Field
              label={t("Hauteur (px)")}
              type="number"
              value={String(size.height)}
              readOnly={dimensionsLocked}
              onInput={(v) => {
                const n = Number(v);
                if (Number.isInteger(n) && n >= 88 && n <= 600) update({ height: n, autoHeight: undefined });
              }}
              onChange={(v) =>
                update({
                  // A typed height replaces the height that follows the content.
                  height: Math.max(88, Math.min(600, Math.round(Number(v) || 88))),
                  autoHeight: undefined,
                })
              }
            />
            <button
              type="button"
              className="dimension-reset-button"
              disabled={dimensionsLocked}
              // Back to a new card's size: 8 squares wide, height following the content.
              onClick={() =>
                update(
                  d.type === "hypervisor"
                    ? { width: undefined, height: undefined }
                    : d.type === "cloud"
                      ? { ...DEFAULT_DEVICE_SIZE, autoHeight: undefined }
                      : { width: DEFAULT_DEVICE_SIZE.width, height: undefined, autoHeight: true },
                )
              }
            >
              <RotateCcw size={13} /> {t("Rétablir par défaut")}
            </button>
          </div>
        )}
      </details>
    </>
  );
}

/** Only http(s) links are kept, so the "open" link can never run a script or open a local file. */
function AdminUrlField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const link = adminLink({ adminUrl: value });
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState(false);
  useEffect(() => {
    setDraft(value);
    setError(false);
  }, [value]);
  const commit = () => {
    const next = draft.trim();
    if (next === value) return setError(false);
    if (next && !/^https?:\/\/[^\s]+$/i.test(next)) return setError(true);
    setError(false);
    onChange(next);
  };
  return (
    <div className="field admin-url-field">
      <label htmlFor="admin-url">{t("URL d’administration")}</label>
      <div className="admin-url-row">
        <input
          id="admin-url"
          type="url"
          inputMode="url"
          maxLength={2000}
          aria-invalid={error || undefined}
          aria-describedby={error ? "admin-url-error" : undefined}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setDraft(value);
              setError(false);
            }
          }}
        />
        {link && (
          <a
            className="icon-button admin-url-open"
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("Ouvrir l’administration")}
            title={t("Ouvrir l’administration")}
          >
            <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      {error && (
        <span id="admin-url-error" className="ip-mask-error" role="alert">
          {t("Adresse http:// ou https:// uniquement.")}
        </span>
      )}
    </div>
  );
}

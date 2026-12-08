import { AlertTriangle, CheckCircle2, LocateFixed, Plus, Trash2 } from "lucide-react";
import type { AddressEntry, Project } from "../../domain/model";
import { hostDns, removeAddressEntry, updateAddressEntry, type PlanHost, type VlanSheet } from "../../domain/vlanPlan";
import { parseVlanNumber } from "../../domain/vlans";
import { t } from "../../i18n";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { Cell } from "./Cell";
import { acceptIp } from "./fields";
import { IpMaskInput } from "../../shared/ui/IpMaskInput";
import { issueParts } from "./issues";

/**
 * Lines of the addressing plan: host name, description, type, OS, IP, DNS (the VLAN's unless the
 * line has its own), MAC and location, all typed in the plan; with `all`, also the VLAN and the
 * checks. A line imported from the diagram can show its device there.
 */
export function HostTable({
  project,
  hosts,
  sheet,
  all = false,
  readOnly,
  commit,
  onLocate,
  onAdd,
  empty,
}: {
  project: Project;
  hosts: PlanHost[];
  /** The VLAN of these lines, for its DNS servers; none out of any VLAN. */
  sheet?: VlanSheet;
  /** Every line of the plan: its VLAN and its checks are shown too. */
  all?: boolean;
  readOnly: boolean;
  commit: (update: (p: Project) => Project) => void;
  onLocate: (deviceId: string) => void;
  onAdd?: () => void;
  empty: string;
}) {
  const set = (id: string, patch: Partial<AddressEntry>) => commit((p) => updateAddressEntry(p, id, patch));
  const text = (entry: AddressEntry, key: "hostname" | "description" | "type" | "os" | "mac" | "location", label: string, maxLength: number) => (
    <Cell
      value={entry[key] ?? ""}
      label={`${label} · ${entry.hostname || entry.ip || t("nouvelle ligne")}`}
      className={key === "mac" ? "" : key === "description" || key === "location" ? "is-text is-wide" : "is-text"}
      maxLength={maxLength}
      disabled={readOnly}
      onCommit={(value) => set(entry.id, { [key]: key === "os" ? value || undefined : value })}
    />
  );
  const columns = 10 + (all ? 2 : 0);
  return (
    <div className="addressing-table-scroll">
      <table className="addressing-table host-table">
        <thead>
          <tr>
            <th>{t("Nom d’hôte")}</th>
            <th>Description</th>
            <th>{t("Type")}</th>
            <th>OS</th>
            <th>{t("Adresse IP")}</th>
            {all && <th>VLAN</th>}
            <th>{t("DNS primaire")}</th>
            <th>{t("DNS secondaire")}</th>
            <th>MAC</th>
            <th>{t("Emplacement")}</th>
            {all && <th>{t("Contrôle")}</th>}
            <th aria-label={t("Actions")} />
          </tr>
        </thead>
        <tbody>
          {hosts.map(({ entry, issues }) => {
            const name = entry.hostname || entry.ip || t("nouvelle ligne");
            const dns = hostDns(entry, sheet);
            const device = entry.sourceDeviceId ? project.devices.find((item) => item.id === entry.sourceDeviceId) : undefined;
            const dnsCell = (key: "dns1" | "dns2", title: string) => (
              <Cell
                value={dns[key]}
                label={`${t(title)} · ${name}`}
                className={entry[key]?.trim() ? "" : "is-inherited"}
                title={sheet ? t("Vide : les DNS du VLAN") : undefined}
                maxLength={45}
                disabled={readOnly}
                accept={acceptIp}
                onCommit={(value) => set(entry.id, { [key]: value || undefined })}
              />
            );
            return (
              <tr key={entry.id} className={all && issues.length ? "has-issues" : ""}>
                <td>
                  <div className="addressing-device">
                    {entry.deviceType && <NetworkSymbol type={entry.deviceType} className="addressing-symbol" />}
                    {text(entry, "hostname", t("Nom d’hôte"), 160)}
                    {device && (
                      <button
                        type="button"
                        className="icon-button addressing-locate"
                        aria-label={`${t("Afficher sur le schéma")} : ${name}`}
                        title={t("Afficher sur le schéma")}
                        onClick={() => onLocate(device.id)}
                      >
                        <LocateFixed size={15} />
                      </button>
                    )}
                  </div>
                </td>
                <td>{text(entry, "description", "Description", 200)}</td>
                <td>{text(entry, "type", t("Type"), 60)}</td>
                <td>{text(entry, "os", "OS", 80)}</td>
                <td>
                  <IpMaskInput
                    className="addressing-input is-address"
                    placeholder=""
                    ip={entry.ip}
                    mask={entry.mask}
                    label={`${t("IP / masque")} · ${name}`}
                    flagged={issues.length > 0}
                    disabled={readOnly}
                    onCommit={(value) => set(entry.id, value)}
                  />
                </td>
                {all && (
                  <td>
                    <Cell
                      value={entry.vlan !== undefined ? String(entry.vlan) : ""}
                      label={`VLAN · ${name}`}
                      maxLength={9}
                      disabled={readOnly}
                      accept={(value) => (value === "" ? "" : parseVlanNumber(value) !== undefined ? String(parseVlanNumber(value)) : undefined)}
                      onCommit={(value) => set(entry.id, { vlan: value ? Number(value) : undefined })}
                    />
                  </td>
                )}
                <td>{dnsCell("dns1", "DNS primaire")}</td>
                <td>{dnsCell("dns2", "DNS secondaire")}</td>
                <td>{text(entry, "mac", "MAC", 40)}</td>
                <td>{text(entry, "location", t("Emplacement"), 160)}</td>
                {all && (
                  <td className="addressing-check">
                    {issues.length ? (
                      <ul>
                        {issues.map((issue, index) => {
                          const [message, detail] = issueParts(issue);
                          return (
                            <li key={index}>
                              <AlertTriangle size={14} aria-hidden="true" />
                              <span>
                                {t(message)} {detail}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <span className="addressing-ok">
                        <CheckCircle2 size={14} aria-hidden="true" /> OK
                      </span>
                    )}
                  </td>
                )}
                <td className="vlan-actions">
                  {!readOnly && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`${t("Supprimer la ligne")} : ${name}`}
                      title={t("Supprimer la ligne")}
                      onClick={() => commit((p) => removeAddressEntry(p, entry.id))}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
          {!hosts.length && (
            <tr>
              <td colSpan={columns} className="addressing-empty">
                {empty}
              </td>
            </tr>
          )}
          {onAdd && !readOnly && (
            <tr className="addressing-add-row">
              <td colSpan={columns}>
                <button type="button" className="addressing-add" onClick={onAdd}>
                  <Plus size={14} aria-hidden="true" />
                  {t("Ajouter une adresse")}
                </button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

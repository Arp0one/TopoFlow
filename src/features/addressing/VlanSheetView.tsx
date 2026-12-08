import type { ReactNode } from "react";
import type { Project, Vlan } from "../../domain/model";
import { addAddressEntry, newAddressEntry, type VlanSheet } from "../../domain/vlanPlan";
import { parseVlanNetwork, setVlan } from "../../domain/vlans";
import { t } from "../../i18n";
import { Cell } from "./Cell";
import { acceptIp } from "./fields";
import { HostTable } from "./HostTable";

/** One fact of the VLAN's heading: its label, then a value or a field. */
const Fact = ({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) => (
  <div className={`vlan-fact ${wide ? "is-wide" : ""}`}>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);

/**
 * The page of one VLAN: its heading (name, description, network, host range, gateway, broadcast,
 * mask, hosts, SSIDs, DNS), its reserved addresses, then its DHCP range for the clients, which are
 * not listed one by one.
 */
export function VlanSheetView({
  project,
  sheet,
  commit,
  readOnly,
  onLocate,
}: {
  project: Project;
  sheet: VlanSheet;
  commit: (update: (p: Project) => Project) => void;
  readOnly: boolean;
  onLocate: (deviceId: string) => void;
}) {
  const { vlan, facts, dhcp } = sheet;
  const set = (patch: Partial<Omit<Vlan, "number">>) => commit((p) => setVlan(p, vlan.number, patch));
  const field = (
    key: "name" | "description" | "gateway" | "dhcpStart" | "dhcpEnd" | "dns1" | "dns2" | "ssid",
    label: string,
    ip = false,
    value?: string,
  ) => (
    <Cell
      value={value ?? vlan[key] ?? ""}
      label={`${t(label)} · VLAN ${vlan.number}`}
      className={ip ? "" : "is-text"}
      maxLength={key === "description" || key === "ssid" ? 200 : key === "name" ? 40 : 45}
      disabled={readOnly}
      accept={ip ? acceptIp : undefined}
      onCommit={(next) => set({ [key]: key === "name" ? next : next || undefined })}
    />
  );
  return (
    <>
      <section className="addressing-sheet" aria-label={`VLAN ${vlan.number}`}>
        <div className="addressing-tools vlan-sheet-title">
          <h2>
            VLAN {vlan.number}
            {vlan.name.trim() && <span> · {vlan.name}</span>}
          </h2>
        </div>
        <dl className="vlan-facts">
          <Fact label={t("Nom")}>{field("name", "Nom")}</Fact>
          <Fact label="Description" wide>
            {field("description", "Description")}
          </Fact>
          <Fact label={t("Adresse réseau")}>
            <Cell
              value={vlan.network}
              label={`${t("Adresse réseau")} · VLAN ${vlan.number}`}
              maxLength={18}
              disabled={readOnly}
              accept={parseVlanNetwork}
              onCommit={(network) => set({ network })}
            />
          </Fact>
          <Fact label={t("Masque")}>{facts?.mask || "—"}</Fact>
          <Fact label={t("Plage")}>{facts ? `${facts.first} – ${facts.last}` : "—"}</Fact>
          <Fact label={t("Diffusion")}>{facts?.broadcast || "—"}</Fact>
          <Fact label={t("Hôtes disponibles")}>{facts ? facts.hosts.toLocaleString() : "—"}</Fact>
          <Fact label={sheet.gatewayFound ? `${t("Passerelle")} (${t("routeur")})` : t("Passerelle")}>
            {field("gateway", "Passerelle", true, sheet.gateway)}
          </Fact>
          <Fact label={t("DNS primaire")}>{field("dns1", "DNS primaire", true)}</Fact>
          <Fact label={t("DNS secondaire")}>{field("dns2", "DNS secondaire", true)}</Fact>
          <Fact label="SSID" wide>
            {field("ssid", "SSID")}
          </Fact>
        </dl>
      </section>
      <section className="addressing-sheet" aria-label={t("Adresses réservées")}>
        <div className="addressing-tools vlan-tools">
          <div>
            <h2>{t("Adresses réservées")}</h2>
            <p>{t("Les adresses fixes de ce VLAN, en général des serveurs.")}</p>
          </div>
        </div>
        <HostTable
          project={project}
          hosts={sheet.hosts}
          sheet={sheet}
          readOnly={readOnly}
          commit={commit}
          onLocate={onLocate}
          onAdd={() => commit((p) => addAddressEntry(p, newAddressEntry(vlan.number)))}
          empty={t("Aucune adresse fixe dans ce VLAN.")}
        />
      </section>
      <section className="addressing-sheet" aria-label={t("Adresses non réservées (DHCP)")}>
        <div className="addressing-tools vlan-tools">
          <div>
            <h2>{t("Adresses non réservées (DHCP)")}</h2>
            <p>{t("Les clients changent : seule la plage distribuée est notée.")}</p>
          </div>
        </div>
        <dl className="vlan-facts">
          <Fact label={t("Début de la plage")}>{field("dhcpStart", "Début de la plage", true)}</Fact>
          <Fact label={t("Fin de la plage")}>{field("dhcpEnd", "Fin de la plage", true)}</Fact>
          <Fact label={t("Adresses disponibles")}>
            {dhcp?.count !== undefined ? (
              dhcp.count.toLocaleString()
            ) : dhcp ? (
              <span className="ip-mask-error">{t("Plage incomplète ou inversée")}</span>
            ) : (
              "—"
            )}
          </Fact>
        </dl>
      </section>
    </>
  );
}

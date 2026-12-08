import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Search, X } from "lucide-react";
import { deviceTypeLabel } from "../../domain/catalog";
import type { Project } from "../../domain/model";
import { addAddressEntry, importAddressing, newAddressEntry, vlanPlan } from "../../domain/vlanPlan";
import { t } from "../../i18n";
import { HostTable } from "./HostTable";
import { VlanOverview } from "./VlanOverview";
import { VlanSheetView } from "./VlanSheetView";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * The addressing plan, independent of the diagram: its own VLANs and lines, typed here or copied
 * from the topology by « Importer depuis la topologie ». In pages: the VLAN overview, one page per
 * VLAN, the lines in no VLAN, and every line with its checks.
 */
export function AddressingWorkspace({
  project,
  commit,
  readOnly,
  onLocate,
}: {
  project: Project;
  commit: (update: (p: Project) => Project) => void;
  readOnly: boolean;
  onLocate: (deviceId: string) => void;
}) {
  const [tab, setTab] = useState("vlans");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const plan = useMemo(() => vlanPlan(project), [project]);
  const withIssues = plan.all.filter((host) => host.issues.length).length;
  const tabs: { key: string; label: string; count?: number }[] = [
    { key: "vlans", label: "VLAN" },
    ...plan.sheets.map((sheet) => ({
      key: `vlan:${sheet.vlan.number}`,
      label: [`VLAN ${sheet.vlan.number}`, sheet.vlan.name.trim()].filter(Boolean).join(" · "),
      count: sheet.hosts.length,
    })),
    { key: "outside", label: t("Hors VLAN"), count: plan.outside.length },
    { key: "all", label: t("Toutes les adresses"), count: plan.all.length },
  ];
  // A VLAN page whose VLAN left the list falls back to the overview.
  const shown = tabs.some((item) => item.key === tab) ? tab : "vlans";
  const openSheet = shown.startsWith("vlan:") ? plan.sheets.find((sheet) => `vlan:${sheet.vlan.number}` === shown) : undefined;
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const found = plan.all.filter(({ entry }) => {
    const text = normalize([entry.hostname, entry.description, entry.type, entry.os, entry.ip, entry.vlan, entry.mac, entry.location].join(" "));
    return words.every((word) => text.includes(word));
  });
  const importTopology = () => {
    const { added, duplicates } = importAddressing(project, (device) => deviceTypeLabel(device, t));
    commit((p) => importAddressing(p, (device) => deviceTypeLabel(device, t)).project);
    setNotice(
      added || duplicates
        ? `${added} ${t(added === 1 ? "adresse importée" : "adresses importées")}` +
            (duplicates ? ` · ${duplicates} ${t(duplicates === 1 ? "déjà dans le plan, non recopiée" : "déjà dans le plan, non recopiées")}` : "")
        : t("Aucun équipement adressé dans la topologie."),
    );
  };
  return (
    <div className="addressing-workspace">
      <header className="addressing-heading">
        <div>
          <h1>{t("Plan d’adressage")}</h1>
          <p>{t("Indépendant du schéma : saisissez les adresses ici, ou importez-les depuis la topologie.")}</p>
        </div>
        <div className="addressing-summary" role="status">
          <span>
            <strong>{plan.all.length}</strong> {t(plan.all.length === 1 ? "adresse" : "adresses")}
          </span>
          <span className={withIssues ? "has-issues" : ""}>
            {withIssues ? <AlertTriangle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
            <strong>{withIssues}</strong> {t("avec anomalie")}
          </span>
          {!readOnly && (
            <button type="button" className="secondary addressing-import" onClick={importTopology}>
              <Download size={15} aria-hidden="true" />
              {t("Importer depuis la topologie")}
            </button>
          )}
        </div>
      </header>
      {notice && (
        <div className="addressing-notice" role="status">
          {notice}
          <button type="button" aria-label={t("Fermer")} onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}
      <div className="addressing-tabs" role="tablist" aria-label={t("Pages du plan d’adressage")}>
        {tabs.map((item) => (
          <button key={item.key} type="button" role="tab" aria-selected={item.key === shown} onClick={() => setTab(item.key)}>
            {item.label}
            {item.count !== undefined && <small>{item.count}</small>}
          </button>
        ))}
      </div>
      {shown === "vlans" && <VlanOverview sheets={plan.sheets} commit={commit} readOnly={readOnly} onOpen={(number) => setTab(`vlan:${number}`)} />}
      {openSheet && <VlanSheetView project={project} sheet={openSheet} commit={commit} readOnly={readOnly} onLocate={onLocate} />}
      {shown === "outside" && (
        <section className="addressing-sheet" aria-label={t("Hors VLAN")}>
          <div className="addressing-tools vlan-tools">
            <div>
              <h2>{t("Hors VLAN")}</h2>
              <p>{t("Les adresses qui ne sont dans aucun VLAN : liens WAN, interconnexions de routeurs…")}</p>
            </div>
          </div>
          <HostTable
            project={project}
            hosts={plan.outside}
            readOnly={readOnly}
            commit={commit}
            onLocate={onLocate}
            onAdd={() => commit((p) => addAddressEntry(p, newAddressEntry()))}
            empty={t("Aucune adresse hors VLAN.")}
          />
        </section>
      )}
      {shown === "all" && (
        <section className="addressing-sheet" aria-label={t("Toutes les adresses")}>
          <div className="addressing-tools">
            <label className="addressing-search">
              <Search size={16} aria-hidden="true" />
              <input
                aria-label={t("Filtrer les adresses")}
                placeholder={t("Filtrer par nom, IP, VLAN, MAC…")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>
          <HostTable
            project={project}
            hosts={found}
            all
            readOnly={readOnly}
            commit={commit}
            onLocate={onLocate}
            empty={
              plan.all.length
                ? t("Aucune adresse ne correspond au filtre.")
                : t("Le plan est vide : ajoutez des adresses, ou importez-les depuis la topologie.")
            }
          />
        </section>
      )}
    </div>
  );
}

import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { t } from "../../i18n";
import { useState, type ReactNode } from "react";
import { Search, Plus, SquareDashed, ChevronDown, PanelLeftClose } from "lucide-react";
import { catalog, offeredDeviceTypes } from "../../domain/catalog";
import type { Device, DeviceType, Project } from "../../domain/model";
import { hasDeviceProperty } from "../../domain/deviceProperties";
import { resolveIcon } from "../../shared/logos/defaultLogos";
const descriptions: Record<DeviceType, string> = {
  firewall: "Filtrage et sécurité",
  router: "Routage et passerelle",
  box: "Box opérateur : routeur, modem et Wi-Fi",
  solar: "Production solaire connectée",
  switch: "Commutation LAN",
  wifi: "Accès sans fil",
  radio: "Liaison sans fil entre bâtiments",
  server: "Hôte physique",
  hypervisor: "Virtualisation",
  vm: "Système invité",
  nas: "Stockage de fichiers",
  san: "Stockage en blocs",
  computer: "Poste de travail",
  printer: "Impression réseau",
  phone: "Téléphonie IP",
  ups: "Alimentation secourue",
  camera: "Vidéosurveillance",
  access: "Badges et accès",
  mobile: "Téléphone mobile",
  tablet: "Terminal mobile à grand écran",
  cloud: "Réseau public",
  rack: "Armoire technique",
  patch: "Brassage cuivre / fibre",
  site: "Agence, siège ou datacenter",
  saas: "Applications hébergées (SaaS)",
  domain: "Registrar, DNS et date d’expiration",
  iot: "Capteur, thermostat, prise, domotique",
  media: "Téléviseur, box TV, console",
  nvr: "NVR, enregistrement des caméras",
  evcharger: "Recharge de véhicule électrique",
  pbx: "Standard téléphonique d’entreprise",
  alarm: "Centrale d’alarme, sirène, interphone",
  remote: "Télétravailleur, accès VPN",
  custom: "Tout équipement absent de la liste : nommez-le et donnez-lui son type",
};
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
/** What a zone carries while dragged from the library onto the diagram. */
export const ZONE_DRAG = "zone";

export function Library({
  project,
  selectedDevice,
  hidden,
  onCollapse,
  onAdd,
  onGroup,
  onSelectSite,
  readOnly = false,
}: {
  project: Project;
  selectedDevice?: Device;
  hidden: boolean;
  onCollapse: () => void;
  onAdd: (type: DeviceType) => void;
  onGroup: () => void;
  onSelectSite: (id: string) => void;
  readOnly?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const query = normalize(search);
  const section = (name: string, count: number, children: ReactNode) => {
    const expanded = !!query || !closed[name];
    const id = `library-${normalize(name).replace(/[^a-z0-9]/g, "-")}`;
    return (
      <section className="library-section" key={name}>
        <h3>
          <button
            className="library-category"
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => setClosed((v) => ({ ...v, [name]: !v[name] }))}
          >
            <ChevronDown size={14} className={expanded ? "" : "folded"} />
            <span>{t(name)}</span>
            <span className="sr-only">{count}</span>
          </button>
        </h3>
        <div id={id} hidden={!expanded}>
          {children}
        </div>
      </section>
    );
  };
  const entries = Object.entries(catalog).filter(
    ([type, m]) =>
      offeredDeviceTypes.includes(type as DeviceType) &&
      normalize(`${t(m.label)} ${t(m.category)} ${t(descriptions[type as DeviceType])}`).includes(query),
  );
  const sites = project.devices.filter((d) => d.type === "site" && normalize(d.name).includes(query));
  return (
    <aside className="library" id="equipment-library" hidden={hidden} aria-label={t("Bibliothèque d’équipements")}>
      <div className="panel-heading">
        <h2>{t("Bibliothèque")}</h2>
        <button className="icon-button" onClick={onCollapse} aria-label={t("Replier la bibliothèque")} title={t("Replier la bibliothèque")}>
          <PanelLeftClose size={18} />
        </button>
      </div>
      <label className="search">
        <Search size={16} />
        <input placeholder={t("Rechercher…")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("Rechercher un équipement")} />
        {search && (
          <button type="button" aria-label={t("Effacer la recherche")} onClick={() => setSearch("")}>
            ×{" "}
          </button>
        )}
      </label>
      <div className="library-scroll">
        {sites.length > 0 &&
          section(
            "Sites du projet",
            sites.length,
            sites.map((site) => (
              <button className="site-member" key={site.id} onClick={() => onSelectSite(site.id)}>
                {site.name}
                <small>
                  {project.devices.filter((d) => d.siteId === site.id).length} {t("équipement(s)")}{" "}
                </small>
              </button>
            )),
          )}
        {["Réseau", "Sites et services", "Infrastructure", "Terminaux", "Autre"].map((category) => {
          const items = entries.filter(([, m]) => m.category === category);
          return (
            items.length > 0 &&
            section(
              category,
              items.length,
              items.map(([type, m]) => {
                return (
                  <div className={`library-row ${selectedDevice?.type === type ? "current" : ""}`} key={type}>
                    {/* Dragged onto the diagram to add it; a click does nothing: the + button adds. */}
                    <div
                      className={`library-item ${readOnly ? "" : "is-draggable"}`}
                      draggable={!readOnly}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/topoflow", type);
                        e.dataTransfer.setData(`application/topoflow-type-${type}`, "1");
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      title={readOnly ? t(m.label) : `${t("Glisser sur le schéma pour ajouter")} : ${t(m.label)}`}
                    >
                      <NetworkSymbol type={type as DeviceType} className="library-glyph" />
                      <span className="library-label">
                        <strong>{t(m.label)}</strong>
                        {/* The manufacturer (provider for a service) typed in the properties, else the
                            name of the chosen logo. Internet has neither. */}
                        {selectedDevice?.type === type &&
                          type !== "cloud" &&
                          (selectedDevice.manufacturer.trim() || resolveIcon(project, selectedDevice.iconId)) && (
                            <small className="library-brand">
                              {t(
                                type === "box"
                                  ? "Opérateur"
                                  : type === "domain"
                                    ? "Registrar"
                                    : hasDeviceProperty(type as DeviceType, "provider")
                                      ? "Fournisseur"
                                      : "Fabricant",
                              )}{" "}
                              · {selectedDevice.manufacturer.trim() || t(resolveIcon(project, selectedDevice.iconId)!.name)}
                            </small>
                          )}
                      </span>
                    </div>
                    <button
                      className="library-add"
                      aria-label={`${t("Ajouter")} : ${t(m.label)}`}
                      title={`${t("Ajouter un nouvel élément")} : ${t(m.label)}`}
                      onClick={() => onAdd(type as DeviceType)}
                      disabled={readOnly}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                );
              }),
            )
          );
        })}
        {(!query || normalize(t("Zone organisation")).includes(query)) &&
          section(
            "Organisation",
            1,
            <div className="library-row">
              {/* Dragged onto the diagram, or added in the middle of the view with its + button. */}
              <div
                className={`library-item ${readOnly ? "" : "is-draggable"}`}
                draggable={!readOnly}
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/topoflow", ZONE_DRAG);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                title={readOnly ? t("Zone") : `${t("Glisser sur le schéma pour ajouter")} : ${t("Zone")}`}
              >
                <span className="library-glyph">
                  <SquareDashed size={23} />
                </span>
                <span className="library-label">
                  <strong>{t("Zone")}</strong>
                </span>
              </div>
              <button
                className="library-add"
                aria-label={`${t("Ajouter")} : ${t("Zone")}`}
                title={`${t("Ajouter un nouvel élément")} : ${t("Zone")}`}
                onClick={onGroup}
                disabled={readOnly}
              >
                <Plus size={16} />
              </button>
            </div>,
          )}
        {!entries.length && !sites.length && query && !normalize(t("Zone organisation")).includes(query) && (
          <p className="muted">{t("Aucun équipement trouvé.")}</p>
        )}
      </div>
    </aside>
  );
}

import { useEffect, useRef, useState } from "react";
import { Cable, ChevronRight, Search, Trash2 } from "lucide-react";
import { t } from "../../i18n";
import type { Device, PhysicalLink, Project } from "../../domain/model";
import { cableShortLabel, cableTypeLabel, dacHint, physicalCableTypes, physicalCableColor } from "../../domain/cables";
import { portDisplayName } from "../../domain/ports";
import { useIsDarkTheme } from "../../shared/ui/useDarkTheme";
import { supportsPhysicalCable } from "../../domain/physicalLinks";
import type { RackCabling } from "./useRackCabling";

type End = { device?: Device; port?: Device["ports"][number]; name: string };
type Group = {
  key: string;
  first: Device;
  second: Device;
  /** Each link read from `first` to `second`. */
  links: { link: PhysicalLink; from: End; to: End }[];
};

/**
 * "Links (n)": cables with at least one end in this rack, grouped by pair of equipment
 * ("Router ⇄ Server · 2 links"). Hovering a row lights both ports up in the rack; the cable type
 * is edited in place, among the types both ports accept.
 */
export function RackLinks({
  project,
  rackId,
  selectedDeviceId,
  readOnly,
  cabling,
  onSelect,
}: {
  project: Project;
  rackId: string;
  /** Links of the selected equipment come first. */
  selectedDeviceId: string;
  readOnly: boolean;
  cabling: RackCabling;
  onSelect: (id: string) => void;
}) {
  const { selectedLinkId, setHoveredLinkId: onHover } = cabling;
  const links = project.physicalLinks.filter((link) =>
    [link.sourceDeviceId, link.targetDeviceId].some((id) => project.rackPlacements[id]?.rackId === rackId),
  );
  const dark = useIsDarkTheme();
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [deviceFilter, setDeviceFilter] = useState("");
  /** Groups opened or closed by the user; the others follow the default below. */
  const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>({});
  const scroller = useRef<HTMLDivElement | null>(null);
  const end = (deviceId: string, portId: string, rear?: boolean): End => {
    const device = project.devices.find((item) => item.id === deviceId);
    return {
      device,
      port: device?.ports.find((port) => port.id === portId),
      name: device ? `${portDisplayName(device, portId)}${rear ? ` · ${t("arrière")}` : ""}` : "?",
    };
  };
  const pairKey = (link: PhysicalLink) => [link.sourceDeviceId, link.targetDeviceId].sort().join("|");
  const devices = [...new Set(links.flatMap((link) => [link.sourceDeviceId, link.targetDeviceId]))]
    .map((id) => project.devices.find((device) => device.id === id))
    .filter((device): device is Device => !!device)
    .sort((a, b) => byName(a, b));
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const touches = (link: PhysicalLink, id: string) => link.sourceDeviceId === id || link.targetDeviceId === id;
  const groups: Group[] = [];
  for (const link of links) {
    if (deviceFilter && !touches(link, deviceFilter)) continue;
    const source = end(link.sourceDeviceId, link.sourcePortId, link.sourceRear);
    const target = end(link.targetDeviceId, link.targetPortId, link.targetRear);
    if (!source.device || !target.device) continue;
    if (words.length) {
      const text = normalize(
        `${source.device.name} ${t("port")} ${source.name} ${target.device.name} ${t("port")} ${target.name} ${t(cableTypeLabel(link.cableType))}`,
      );
      if (!words.every((word) => text.includes(word))) continue;
    }
    const key = pairKey(link);
    let group = groups.find((item) => item.key === key);
    if (!group) {
      const [first, second] = [source.device, target.device].sort(byName);
      group = { key, first, second, links: [] };
      groups.push(group);
    }
    const forward = link.sourceDeviceId === group.first.id;
    group.links.push({ link, from: forward ? source : target, to: forward ? target : source });
  }
  for (const group of groups) group.links.sort((a, b) => portOrder(a.from) - portOrder(b.from));
  const touchesSelected = (group: Group) => !!selectedDeviceId && (group.first.id === selectedDeviceId || group.second.id === selectedDeviceId);
  groups.sort((a, b) => Number(touchesSelected(b)) - Number(touchesSelected(a)) || byName(a.first, b.first) || byName(a.second, b.second));
  const isOpen = (group: Group) =>
    // Under 10 links every group is open; beyond, only the selected equipment's (or matches).
    groupOpen[group.key] ?? (links.length < 10 || words.length > 0 || !!deviceFilter || touchesSelected(group));

  // A link selected in the rack opens its group and comes into view.
  const selectedKey = links.find((link) => link.id === selectedLinkId);
  const selectedGroup = selectedKey ? pairKey(selectedKey) : "";
  useEffect(() => {
    if (!selectedGroup) return;
    setGroupOpen((current) => (current[selectedGroup] ? current : { ...current, [selectedGroup]: true }));
    requestAnimationFrame(() =>
      scroller.current?.querySelector(`[data-link-id="${CSS.escape(selectedLinkId)}"]`)?.scrollIntoView({ block: "nearest" }),
    );
  }, [selectedGroup, selectedLinkId]);

  return (
    <details className="rack-links collapsible" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <ChevronRight className="summary-chevron" size={15} aria-hidden="true" />
        <Cable size={15} aria-hidden="true" />
        <span id="rack-links-title">{links.length ? `${links.length} ${t(links.length > 1 ? "liaisons" : "liaison")}` : t("Liaisons")}</span>
      </summary>
      {links.length > 0 && (
        <div className="rack-links-tools">
          <label className="rack-links-search">
            <Search size={14} aria-hidden="true" />
            <input
              aria-label={t("Rechercher une liaison")}
              placeholder={t("Rechercher une liaison")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <select aria-label={t("Filtrer par équipement")} value={deviceFilter} onChange={(event) => setDeviceFilter(event.target.value)}>
            <option value="">{t("Tous les équipements")}</option>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {groups.length ? (
        <div className="rack-links-scroll" ref={scroller} role="list" aria-labelledby="rack-links-title">
          {groups.map((group) => (
            <details
              key={group.key}
              role="listitem"
              className={`rack-link-group collapsible ${touchesSelected(group) ? "is-device" : ""}`}
              open={isOpen(group)}
              onToggle={(event) => {
                const next = event.currentTarget.open;
                if (next !== isOpen(group)) setGroupOpen((current) => ({ ...current, [group.key]: next }));
              }}
            >
              <summary>
                <ChevronRight className="summary-chevron" size={14} aria-hidden="true" />
                <span className="rack-link-pair">
                  <strong>{group.first.name}</strong>
                  <span aria-hidden="true">⇄</span>
                  <span className="sr-only">{t("et")}</span>
                  <strong>{group.second.name}</strong>
                </span>
                <small>
                  · {group.links.length} {t(group.links.length > 1 ? "liens" : "lien")}
                </small>
              </summary>
              <ul>
                {group.links.map(({ link, from, to }) => {
                  const label = `${group.first.name} · ${t("port")} ${from.name} → ${group.second.name} · ${t("port")} ${to.name}`;
                  const compatible = physicalCableTypes.filter(
                    (type) => from.port && to.port && supportsPhysicalCable(from.port, type) && supportsPhysicalCable(to.port, type),
                  );
                  // The cable's type stays shown even when its ports no longer support it.
                  const options = compatible.includes(link.cableType as (typeof compatible)[number]) ? compatible : [...compatible, link.cableType];
                  return (
                    // Clicking a row only highlights the cable on the rack; its settings (the lists
                    // inside the row) are reachable with the keyboard.
                    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
                    <li
                      key={link.id}
                      data-link-id={link.id}
                      className={`rack-link-row ${selectedLinkId === link.id ? "is-selected" : ""}`}
                      aria-label={label}
                      aria-current={selectedLinkId === link.id || undefined}
                      onPointerEnter={() => onHover(link.id)}
                      onPointerLeave={() => onHover("")}
                      onClick={(event) => {
                        if (!(event.target as Element).closest("select, button")) onSelect(link.id);
                      }}
                    >
                      <i className="rack-link-dot" style={{ background: physicalCableColor(link.cableType, dark) }} aria-hidden="true" />
                      <span className="rack-link-ports">
                        <span className="rack-pill-port" title={`${group.first.name} · ${t("port")} ${from.name}`}>
                          {from.name}
                        </span>
                        <span className="rack-link-arrow" aria-hidden="true">
                          →
                        </span>
                        <span className="rack-pill-port" title={`${group.second.name} · ${t("port")} ${to.name}`}>
                          {to.name}
                        </span>
                      </span>
                      {options.length > 1 && !readOnly ? (
                        // Fibre or DAC: the short type is also the place to change it.
                        <select
                          className="rack-link-type"
                          aria-label={`${t("Type de câble")} : ${label}`}
                          title={link.cableType === "DAC / Twinax" ? t(dacHint) : undefined}
                          value={link.cableType}
                          onFocus={() => onHover(link.id)}
                          onBlur={() => onHover("")}
                          onChange={(event) => cabling.retype(link.id, event.target.value as PhysicalLink["cableType"])}
                        >
                          {options.map((type) => (
                            <option key={type} value={type} title={type === "DAC / Twinax" ? t(dacHint) : t(cableTypeLabel(type))}>
                              {t(cableShortLabel(type))}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="rack-link-type is-text" title={t(cableTypeLabel(link.cableType))}>
                          {t(cableShortLabel(link.cableType))}
                        </span>
                      )}
                      <button
                        type="button"
                        className="icon-button rack-links-delete"
                        aria-label={`${t("Supprimer la liaison")} : ${label}`}
                        title={t("Supprimer la liaison")}
                        disabled={readOnly}
                        onClick={() => cabling.unplug(link.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          ))}
        </div>
      ) : (
        <p className="rack-links-empty">
          {links.length ? t("Aucune liaison ne correspond.") : t("Aucune liaison. Cliquez sur un port pour en créer une.")}
        </p>
      )}
    </details>
  );
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true });

const portOrder = (end: End) => (end.device && end.port ? end.device.ports.indexOf(end.port) : 0);

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import type { DeviceType } from "../../domain/model";
import { t } from "../../i18n";
import { catalog } from "../../domain/catalog";
import type { Project } from "../../domain/model";
import { filterOptions, filtersActive, noFilters, type TopologyFilters } from "../../domain/topologyFilters";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

/** Display filters only: nothing is written to the project. */
export function FiltersMenu({
  project,
  filters,
  onChange,
}: {
  project: Project;
  filters: TopologyFilters;
  onChange: (filters: TopologyFilters) => void;
}) {
  const options = filterOptions(project);
  return (
    <div className="filters-menu">
      <section className="filters-section">
        <div className="filters-section-head">
          <h3>{t("Types d’équipements")}</h3>
          <button
            type="button"
            className="text-button"
            disabled={!filters.hiddenTypes.length}
            onClick={() => onChange({ ...filters, hiddenTypes: [] })}
          >
            {t("Tout afficher")}
          </button>
        </div>
        {options.types.length ? (
          <TypePicker
            types={options.types.map((type) => ({ type, label: t(catalog[type].label), count: options.counts.get(type) ?? 0 }))}
            hidden={filters.hiddenTypes}
            onToggle={(type) => onChange({ ...filters, hiddenTypes: toggle(filters.hiddenTypes, type) })}
          />
        ) : (
          <p className="muted">{t("Aucun équipement sur le schéma.")}</p>
        )}
      </section>

      <section className="filters-section">
        <h3>{t("Mettre en évidence un VLAN")}</h3>
        <div className="filter-vlan">
          <select
            aria-label={t("Mettre en évidence un VLAN")}
            value={filters.vlan}
            disabled={!options.vlans.length}
            onChange={(event) => onChange({ ...filters, vlan: event.target.value })}
          >
            <option value="">{options.vlans.length ? t("Aucun") : t("Aucun VLAN dans le projet")}</option>
            {options.vlans.map((vlan) => (
              <option key={vlan} value={vlan}>
                VLAN {vlan}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="icon-button"
            aria-label={t("Réinitialiser le VLAN")}
            title={t("Réinitialiser le VLAN")}
            disabled={!filters.vlan}
            onClick={() => onChange({ ...filters, vlan: "" })}
          >
            <X size={15} />
          </button>
        </div>
      </section>

      {/* One site (or none) gives nothing to filter. */}
      {options.sites.length >= 2 && (
        <section className="filters-section">
          <h3>{t("Sites")}</h3>
          {options.sites.map((site) => (
            <label key={site.id} className="filter-option">
              <input
                type="checkbox"
                checked={!filters.hiddenSites.includes(site.id)}
                onChange={() => onChange({ ...filters, hiddenSites: toggle(filters.hiddenSites, site.id) })}
              />
              <span>{site.name}</span>
            </label>
          ))}
          {options.unassigned && (
            <label className="filter-option">
              <input
                type="checkbox"
                checked={!filters.hiddenSites.includes("")}
                onChange={() => onChange({ ...filters, hiddenSites: toggle(filters.hiddenSites, "") })}
              />
              <span>{t("Sans site")}</span>
            </label>
          )}
        </section>
      )}

      <button type="button" className="secondary filters-reset" disabled={!filtersActive(filters)} onClick={() => onChange(noFilters)}>
        {t("Réinitialiser tous les filtres")}
      </button>
    </div>
  );
}

/**
 * Multi-select dropdown of device types (icon, name, count). The list floats over the panel with
 * its own scroll, so the filters panel keeps the same size whatever the number of types.
 */
function TypePicker({
  types,
  hidden,
  onToggle,
}: {
  types: { type: DeviceType; label: string; count: number }[];
  hidden: DeviceType[];
  onToggle: (type: DeviceType) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);
  const shown = types.filter((item) => !hidden.includes(item.type)).length;
  const summary = shown === types.length ? `${t("Tous les types")} (${types.length})` : `${shown} ${t("sur")} ${types.length} ${t("affichés")}`;
  return (
    // Listens to Escape bubbling up from the controls inside; the container itself is not a control.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="type-picker"
      ref={root}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        // Close the list only, not the whole filters panel.
        event.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        className="type-picker-button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{summary}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="type-picker-list" role="group" aria-label={t("Types d’équipements")}>
          {types.map((item) => (
            <label key={item.type} className="type-picker-option">
              <input type="checkbox" checked={!hidden.includes(item.type)} onChange={() => onToggle(item.type)} />
              <NetworkSymbol type={item.type} className="filter-symbol" />
              <span className="type-picker-name">{item.label}</span>
              <small>{item.count}</small>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

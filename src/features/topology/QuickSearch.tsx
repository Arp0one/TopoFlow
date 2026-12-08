import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { t } from "../../i18n";
import { catalog, onTopology, deviceTypeLabel } from "../../domain/catalog";
import { localizedDeviceName, type Project } from "../../domain/model";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Ctrl/⌘ K palette: finds a topology device by name, IP or type (French or current language). */
export function QuickSearch({ project, onPick, onClose }: { project: Project; onPick: (deviceId: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return project.devices
      .filter(onTopology)
      .map((device) => {
        const label = deviceTypeLabel(device, t);
        const name = localizedDeviceName(device, label);
        const haystack = normalize(
          `${name} ${device.name} ${device.ip} ${device.publicIp ?? ""} ${device.ipv6 ?? ""} ${device.mac} ${device.serial} ${label} ${catalog[device.type].label}`,
        );
        return { device, name, label, haystack };
      })
      .filter((item) => words.every((word) => item.haystack.includes(word)))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .slice(0, 40);
  }, [project.devices, query]);
  const current = Math.min(active, Math.max(0, results.length - 1));
  const pick = (index: number) => {
    const item = results[index];
    if (item) onPick(item.device.id);
  };
  return (
    <div
      className="quick-search-scrim"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="quick-search" role="dialog" aria-modal="true" aria-label={t("Recherche rapide")}>
        <label className="quick-search-field">
          <Search size={18} aria-hidden="true" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls="quick-search-results"
            aria-activedescendant={results[current] ? `quick-search-${results[current].device.id}` : undefined}
            aria-label={t("Rechercher un équipement par nom, IP ou type")}
            placeholder={t("Rechercher un équipement par nom, IP ou type")}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive(Math.min(results.length - 1, current + 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive(Math.max(0, current - 1));
              } else if (event.key === "Enter") {
                event.preventDefault();
                pick(current);
              } else if (event.key === "Escape") {
                event.preventDefault();
                onClose();
              }
            }}
          />
          <kbd>Esc</kbd>
        </label>
        <ul id="quick-search-results" role="listbox" aria-label={t("Résultats")}>
          {results.map((item, index) => (
            // The search field drives the list with the arrow keys and Enter (aria-activedescendant).
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li
              key={item.device.id}
              id={`quick-search-${item.device.id}`}
              role="option"
              aria-selected={index === current}
              onPointerMove={() => setActive(index)}
              onClick={() => pick(index)}
            >
              <NetworkSymbol type={item.device.type} className="quick-search-symbol" />
              <span className="quick-search-copy">
                <strong>{item.name}</strong>
                <small>
                  {item.label}
                  {item.device.ip ? ` · ${item.device.ip}` : ""}
                </small>
              </span>
            </li>
          ))}
          {!results.length && <li className="quick-search-empty">{t("Aucun équipement trouvé.")}</li>}
        </ul>
        <p className="quick-search-hint">{t("↑ ↓ pour choisir · Entrée pour centrer et sélectionner")}</p>
      </div>
    </div>
  );
}

import { Cable, PanelLeft } from "lucide-react";
import { t } from "../../i18n";

/** The workspace title, with the height of a unit and the switch showing every cable. */
export function RackHeading({
  sidebarOpen,
  onOpenSidebar,
  unitSize,
  onUnitSize,
  showAllLinks,
  onToggleLinks,
  readOnly,
}: {
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  unitSize: number;
  onUnitSize: (size: number) => void;
  showAllLinks: boolean;
  onToggleLinks: () => void;
  readOnly: boolean;
}) {
  const linksLabel = t(showAllLinks ? "Masquer les câbles entre les ports" : "Afficher tous les câbles entre les ports");
  return (
    <div className="space-heading">
      {!sidebarOpen && (
        <button
          type="button"
          className="icon-button rack-sidebar-open"
          aria-label={t("Afficher le panneau des équipements")}
          title={t("Afficher le panneau des équipements")}
          aria-controls="rack-equipment-panel"
          aria-expanded={false}
          onClick={onOpenSidebar}
        >
          <PanelLeft size={18} />
        </button>
      )}
      <div>
        <span className="space-kicker">
          {t("Espaces de travail")} / {t("Baies")}
        </span>
        <h1>{t("Baies réseau")}</h1>
        <p>{t("Les équipements sont partagés avec la Topologie et les Plans.")}</p>
      </div>
      <div className="rack-view-controls">
        <label>
          <span>{t("Hauteur d’une unité")}</span>
          <select
            aria-label={t("Hauteur d’une unité")}
            disabled={readOnly}
            value={unitSize}
            onChange={(event) => onUnitSize(Number(event.target.value))}
          >
            {[76, 88, 100].map((value) => (
              <option key={value} value={value}>
                {value} px/U
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="rack-links-toggle"
          aria-pressed={showAllLinks}
          aria-label={linksLabel}
          title={linksLabel}
          onClick={onToggleLinks}
        >
          <Cable size={16} aria-hidden="true" />
          <span className="rack-links-toggle-track" aria-hidden="true">
            <span />
          </span>
        </button>
      </div>
    </div>
  );
}

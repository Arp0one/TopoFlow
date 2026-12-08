import { Plus } from "lucide-react";
import { deviceTypeLabel } from "../../domain/catalog";
import type { Device, Point } from "../../domain/model";
import { t } from "../../i18n";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";

/** One draggable inventory row: the device goes where it is dropped on the plan. */
function InventoryRow({
  device,
  placed,
  readOnly,
  selected = false,
  onSelect,
}: {
  device: Device;
  placed: boolean;
  readOnly: boolean;
  selected?: boolean;
  /** Access points and cameras: a click opens their settings. */
  onSelect?: () => void;
}) {
  return (
    <div
      className={`inventory-device plan-inventory-device ${selected ? "is-selected" : ""}`}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? selected : undefined}
      title={onSelect ? t("Cliquer pour ses réglages, glisser sur le plan") : undefined}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (onSelect && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onSelect();
        }
      }}
      draggable={!readOnly && !device.locked}
      onDragStart={(event) => {
        event.dataTransfer.setData("application/topoflow-device", device.id);
        event.dataTransfer.effectAllowed = "copy";
      }}
    >
      <span className="device-icon">
        <NetworkSymbol type={device.type} />
      </span>
      <span className="inventory-copy">
        <strong>{device.name}</strong>
        <small>{deviceTypeLabel(device, t)}</small>
      </span>
      {placed && <span className="placed-indicator" title={t("Déjà placé sur le plan")} />}
    </div>
  );
}

/** Sidebar listing the project's racks, Wi-Fi access points and IP cameras, draggable onto the active floor plan. */
export function PlanRackInventory({
  racks,
  accessPoints,
  cameras,
  placements,
  readOnly,
  onCreateAccessPoint,
  onCreateCamera,
  selectedId,
  onSelect,
}: {
  racks: Device[];
  accessPoints: Device[];
  cameras: Device[];
  onCreateCamera: () => void;
  placements: Record<string, Point>;
  readOnly: boolean;
  onCreateAccessPoint: () => void;
  /** The access point or camera whose settings are open. */
  selectedId: string;
  onSelect: (deviceId: string) => void;
}) {
  return (
    <>
      <div className="plan-side-section">
        <strong>{t("Baies du projet")}</strong>
        <small>{t("Glissez une baie sur le plan pour indiquer son emplacement physique.")}</small>
      </div>
      <div className="space-inventory plan-inventory">
        {racks.map((device) => (
          <InventoryRow key={device.id} device={device} placed={!!placements[device.id]} readOnly={readOnly} />
        ))}
        {!racks.length && <p className="space-empty">{t("Aucune baie disponible. Créez d’abord une baie dans l’espace Baies.")}</p>}
      </div>
      <div className="plan-side-section plan-side-section-heading">
        <span>
          <strong>{t("Bornes Wi-Fi")}</strong>
          <small>{t("Glissez une borne sur le plan, puis affichez la couverture Wi-Fi.")}</small>
        </span>
        <button
          type="button"
          className="icon-button"
          disabled={readOnly}
          aria-label={t("Nouvelle borne Wi-Fi")}
          title={t("Nouvelle borne Wi-Fi")}
          onClick={onCreateAccessPoint}
        >
          <Plus size={16} />
        </button>
      </div>
      <div className="space-inventory plan-inventory">
        {accessPoints.map((device) => (
          <InventoryRow
            key={device.id}
            device={device}
            placed={!!placements[device.id]}
            readOnly={readOnly}
            selected={selectedId === device.id}
            onSelect={() => onSelect(device.id)}
          />
        ))}
        {!accessPoints.length && <p className="space-empty">{t("Aucune borne Wi-Fi. Ajoutez-en une avec le bouton +.")}</p>}
      </div>
      <div className="plan-side-section plan-side-section-heading">
        <span>
          <strong>{t("Caméras")}</strong>
          <small>{t("Glissez une caméra sur le plan, puis orientez son champ de vision.")}</small>
        </span>
        <button
          type="button"
          className="icon-button"
          disabled={readOnly}
          aria-label={t("Nouvelle caméra")}
          title={t("Nouvelle caméra")}
          onClick={onCreateCamera}
        >
          <Plus size={16} />
        </button>
      </div>
      <div className="space-inventory plan-inventory">
        {cameras.map((device) => (
          <InventoryRow
            key={device.id}
            device={device}
            placed={!!placements[device.id]}
            readOnly={readOnly}
            selected={selectedId === device.id}
            onSelect={() => onSelect(device.id)}
          />
        ))}
        {!cameras.length && <p className="space-empty">{t("Aucune caméra. Ajoutez-en une avec le bouton +.")}</p>}
      </div>
    </>
  );
}

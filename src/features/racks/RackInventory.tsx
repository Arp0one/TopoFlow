import { useMemo, useState, type ReactNode } from "react";
import { Layers3, PanelLeftClose, Plus, Search } from "lucide-react";
import { catalog, deviceTypeLabel, isTopologyDevice, onTopology } from "../../domain/catalog";
import { localizedDeviceName, type Device, type Project } from "../../domain/model";
import { rackable, rackPlacement } from "../../domain/racks";
import { t } from "../../i18n";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { endRackDrag, startRackDrag } from "./rackDrag";

/** Lower case without accents, for searching names. */
const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Sidebar of the Racks workspace: the project's rackable devices, split between those out of a
 * rack (with an « Installer » button) and those mounted (with their rack and units). A device is
 * dragged onto a rack unit, or clicked to open its properties.
 */
export function RackInventory({
  project,
  racks,
  open,
  readOnly,
  selectedDeviceId,
  notice,
  onCollapse,
  onAdd,
  onOpenDevice,
  onInstall,
}: {
  project: Project;
  racks: Device[];
  /** False when the panel is folded away. */
  open: boolean;
  readOnly: boolean;
  selectedDeviceId: string;
  /** A message about the last action (a refused installation…), shown above the list. */
  notice: ReactNode;
  onCollapse: () => void;
  onAdd: () => void;
  onOpenDevice: (deviceId: string) => void;
  /** Installs the device at the first free place. */
  onInstall: (deviceId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const query = plain(search);
  const inventory = useMemo(
    () =>
      project.devices.filter(
        (device) => rackable(device.type) && !device.hostId && (!query || plain(`${device.name} ${catalog[device.type].label}`).includes(query)),
      ),
    [project.devices, query],
  );
  const sections = [
    ["out", t("Hors baie"), inventory.filter((device) => !rackPlacement(project, device.id))],
    ["in", t("En baie"), inventory.filter((device) => rackPlacement(project, device.id))],
  ] as const;
  return (
    <aside className="space-sidebar" hidden={!open} id="rack-equipment-panel">
      <div className="space-sidebar-heading">
        <span className="space-icon">
          <Layers3 size={18} />
        </span>
        <div>
          <h2>{t("Équipements")}</h2>
          <p>{t("Un inventaire commun au projet")}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Replier le panneau des équipements")}
          title={t("Replier le panneau des équipements")}
          onClick={onCollapse}
        >
          <PanelLeftClose size={18} />
        </button>
      </div>

      <button
        type="button"
        className="primary rack-add-button"
        disabled={readOnly || !racks.length}
        title={racks.length ? undefined : t("Créez d’abord une baie.")}
        onClick={onAdd}
      >
        <Plus size={16} />
        {t("Ajouter dans une baie")}
      </button>
      <label className="space-search">
        <Search size={15} aria-hidden="true" />
        <span className="sr-only">{t("Rechercher un équipement")}</span>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Rechercher…")} />
      </label>
      {notice}
      <div className="space-inventory">
        {sections.map(([key, title, devices]) => (
          <section key={key} className={`rack-inventory-section is-${key}`} aria-label={title}>
            <h3>
              {title} <span>{devices.length}</span>
            </h3>
            {devices.map((device) => {
              const label = deviceTypeLabel(device, t);
              const shown = localizedDeviceName(device, label);
              const placement = rackPlacement(project, device.id);
              const details = [
                shown.startsWith(label) ? "" : label,
                placement
                  ? `${racks.find((rack) => rack.id === placement.rackId)?.name ?? ""} · U${placement.start}${placement.height > 1 ? `–${placement.start + placement.height - 1}` : ""}`
                  : "",
                isTopologyDevice(device.type) && !onTopology(device) ? t("hors topologie") : "",
              ].filter(Boolean);
              return (
                <div className={`rack-inventory-item ${device.id === selectedDeviceId ? "is-selected" : ""}`} key={device.id}>
                  <button
                    type="button"
                    className="inventory-device"
                    // A locked device can still be installed the first time; once mounted it stays put.
                    draggable={!readOnly && !(device.locked && placement)}
                    onClick={() => onOpenDevice(device.id)}
                    onDragStart={(event) => startRackDrag(event, device.id)}
                    onDragEnd={endRackDrag}
                    title={
                      device.locked && placement
                        ? t("Déverrouillez l’équipement pour le déplacer.")
                        : t("Cliquer pour ses propriétés, glisser vers une unité de la baie")
                    }
                  >
                    <span className="device-icon">
                      <NetworkSymbol type={device.type} />
                    </span>
                    <span className="inventory-copy">
                      <strong>{shown}</strong>
                      {details.length > 0 && <small>{details.join(" · ")}</small>}
                    </span>
                    {placement && <small className="unit-pill">{placement.height}U</small>}
                  </button>
                  {!placement && (
                    <button
                      type="button"
                      className="secondary rack-install-button"
                      disabled={readOnly || !racks.length}
                      aria-label={`${t("Installer")} ${shown}`}
                      title={racks.length ? t("Choisir la baie et l’emplacement") : t("Créez d’abord une baie.")}
                      onClick={() => onInstall(device.id)}
                    >
                      {t("Installer")}
                    </button>
                  )}
                </div>
              );
            })}
            {!devices.length && (
              <p className="rack-inventory-empty">{key === "out" ? t("Tous les équipements sont installés.") : t("Aucun équipement en baie.")}</p>
            )}
          </section>
        ))}
        {inventory.length === 0 && (
          <p className="space-empty">{t("Aucun équipement. Utilisez « Ajouter dans une baie » ou créez-le dans la Topologie.")}</p>
        )}
      </div>
    </aside>
  );
}

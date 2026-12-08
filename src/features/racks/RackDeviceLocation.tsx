import { useEffect, useState, type ReactNode } from "react";
import type { Device, Project } from "../../domain/model";
import { cabinetDepthMm, typicalDeviceDepth } from "../../domain/rack3d";
import { minRackUnits, rackCapacity, rackPlacement } from "../../domain/racks";
import { t } from "../../i18n";

type Notice = { refused: boolean; text: string };

/** Where an equipment sits: rack, starting unit, height and depth. */
export function RackDeviceLocation({
  project,
  device,
  racks,
  readOnly,
  show,
  onPlace,
  onHeight,
  onDepth,
  children,
}: {
  project: Project;
  device: Device;
  racks: Device[];
  readOnly: boolean;
  /** Reports the result of a move. */
  show: (notice: Notice) => void;
  onPlace: (rackId: string, start: number) => Notice;
  onHeight: (height: number) => Notice;
  onDepth: (depth: number | undefined) => void;
  /** The message under the fields. */
  children?: ReactNode;
}) {
  const placement = rackPlacement(project, device.id);
  const rack = racks.find((item) => item.id === placement?.rackId);
  const [start, setStart] = useState(String(placement?.start ?? 1));
  const [depth, setDepth] = useState(device.rackDepth ? String(device.rackDepth) : "");
  useEffect(() => setDepth(device.rackDepth ? String(device.rackDepth) : ""), [device.rackDepth]);
  const cabinetDepth = rack ? cabinetDepthMm(rack) : undefined;
  const tooDeep = !!cabinetDepth && (device.rackDepth ?? typicalDeviceDepth(device.type)) > cabinetDepth - 60;
  const commitDepth = () => {
    const value = Math.round(Number(depth));
    const next = depth.trim() && value >= 20 && value <= 1400 ? value : undefined;
    if (next !== device.rackDepth) onDepth(next);
    setDepth(next ? String(next) : "");
  };
  useEffect(() => setStart(String(placement?.start ?? 1)), [placement?.start]);
  const minimum = Math.min(placement?.height ?? 1, minRackUnits(device));
  return (
    <section className="rack-device-section" aria-labelledby="rack-device-location">
      <h3 id="rack-device-location">{t("Emplacement")}</h3>
      {placement && rack ? (
        <div className="rack-device-grid">
          <label className="field">
            <span>{t("Baie")}</span>
            <select value={rack.id} disabled={readOnly || device.locked} onChange={(event) => show(onPlace(event.target.value, 0))}>
              {racks.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("U de départ")}</span>
            <input
              type="number"
              min="1"
              max={rackCapacity(rack)}
              value={start}
              disabled={readOnly || device.locked}
              onChange={(event) => setStart(event.target.value)}
              onBlur={() => {
                const next = Number(start);
                if (next !== placement.start) show(onPlace(rack.id, next));
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
          </label>
          <label className="field">
            <span>{t("Hauteur")}</span>
            <select value={placement.height} disabled={readOnly || device.locked} onChange={(event) => show(onHeight(Number(event.target.value)))}>
              {Array.from(
                {
                  length: Math.max(0, Math.min(12, rackCapacity(rack)) - minimum + 1),
                },
                (_, i) => i + minimum,
              ).map((units) => (
                <option key={units} value={units}>
                  {units}U
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <p className="muted">{t("Pas encore installé dans une baie : glissez-le sur une baie.")}</p>
      )}
      <label className="field rack-depth-field">
        <span>{t("Profondeur (mm)")}</span>
        <input
          type="number"
          min="20"
          max="1400"
          step="10"
          value={depth}
          placeholder={`${t("Auto")} · ${typicalDeviceDepth(device.type)} mm`}
          disabled={readOnly}
          onChange={(event) => setDepth(event.target.value)}
          onBlur={commitDepth}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        <small className={tooDeep ? "rack-depth-warning" : ""}>
          {tooDeep
            ? `${t("Plus profond que la baie")} (${cabinetDepth} mm) : ${t("dessiné à")} ${cabinetDepth! - 60} mm`
            : t("Profondeur du boîtier, pour la vue 3D. Vide : valeur habituelle du type.")}
        </small>
      </label>
      {children}
    </section>
  );
}

import type { Device, Project } from "../../domain/model";
import { freeStarts, rackCapacity } from "../../domain/racks";
import { t } from "../../i18n";

/**
 * Where to install equipment: the rack (when there are several) and the place in it, chosen by the
 * person from the free places, top first. Nothing is chosen beforehand.
 */
export function RackSlotFields({
  project,
  racks,
  rackId,
  onRack,
  height,
  exclude,
  start,
  onStart,
}: {
  project: Project;
  racks: Device[];
  rackId: string;
  onRack: (rackId: string) => void;
  /** Units the equipment takes. */
  height: number;
  /** The equipment itself, already in a rack: its own units count as free. */
  exclude?: string;
  start?: number;
  onStart: (start: number | undefined) => void;
}) {
  const rack = racks.find((item) => item.id === rackId);
  const starts = freeStarts(project, rackId, height, exclude);
  const top = rack ? rackCapacity(rack) : 0;
  // A place from its top unit down, as racks are read: « U24–U23 ».
  const label = (first: number) => {
    const last = first + height - 1;
    const units = height > 1 ? `U${last}–U${first}` : `U${first}`;
    return last === top ? `${units} · ${t("en haut")}` : first === 1 ? `${units} · ${t("en bas")}` : units;
  };
  return (
    <>
      {racks.length > 1 && (
        <label className="field">
          <span>{t("Baie")}</span>
          <select
            value={rackId}
            onChange={(event) => {
              onRack(event.target.value);
              onStart(undefined);
            }}
          >
            {racks.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>
          {t("Emplacement")} · {height}U
        </span>
        <select
          value={start !== undefined && starts.includes(start) ? String(start) : ""}
          onChange={(event) => onStart(event.target.value ? Number(event.target.value) : undefined)}
        >
          <option value="" disabled>
            {starts.length ? t("Choisir l’emplacement…") : `${t("Aucun emplacement libre de")} ${height}U`}
          </option>
          {starts.map((first) => (
            <option key={first} value={first}>
              {label(first)}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

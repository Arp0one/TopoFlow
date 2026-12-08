import { useEffect, useState } from "react";
import { Server, Trash2 } from "lucide-react";
import type { Device } from "../../domain/model";
import { CABINET_DEPTHS, rackDepthMm } from "../../domain/rack3d";
import { MAX_RACK_UNITS, rackCapacity } from "../../domain/racks";
import { t } from "../../i18n";

const USUAL_CAPACITIES = [12, 18, 24, 42];

/** The top of a rack: its name, the units used, its capacity and depth, and its deletion. */
export function RackBoardHeading({
  rack,
  occupied,
  readOnly,
  onRename,
  onCapacity,
  onDepth,
  onDelete,
  onNotice,
}: {
  rack: Device;
  occupied: number;
  readOnly: boolean;
  onRename: (name: string) => void;
  /** Applies a new capacity; reports a refusal, or the equipment moved to make room. */
  /** live: applied while typing, only when no equipment would have to move. */
  onCapacity: (capacity: number, live?: boolean) => { refused: boolean; text: string };
  /** Cabinet depth in millimetres; undefined for the usual one (600 mm up to 15U, 800 mm beyond). */
  onDepth: (depth: number | undefined) => void;
  onDelete: () => void;
  onNotice: (notice: { refused: boolean; text: string }) => void;
}) {
  const capacity = rackCapacity(rack);
  const [capacityDraft, setCapacityDraft] = useState(String(capacity));
  const [customCapacity, setCustomCapacity] = useState(!USUAL_CAPACITIES.includes(capacity));
  const [nameDraft, setNameDraft] = useState(rack.name);
  useEffect(() => setCapacityDraft(String(capacity)), [capacity]);
  useEffect(() => setCustomCapacity(!USUAL_CAPACITIES.includes(capacity)), [capacity]);
  useEffect(() => setNameDraft(rack.name), [rack.name]);
  return (
    <header className="rack-board-heading">
      <span className="rack-board-icon">
        <Server size={19} />
      </span>
      <input
        aria-label={t("Nom de la baie")}
        maxLength={160}
        disabled={readOnly}
        value={nameDraft}
        onChange={(event) => setNameDraft(event.target.value)}
        onBlur={() => {
          if (nameDraft.trim() && nameDraft !== rack.name) onRename(nameDraft.trim());
          else setNameDraft(rack.name);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") setNameDraft(rack.name);
        }}
      />
      <span className="rack-usage">
        {occupied} / {capacity} U
      </span>
      <label className="rack-size-field">
        <span>{t("Capacité")} (U)</span>
        <select
          aria-label={t("Capacité de la baie")}
          disabled={readOnly}
          value={customCapacity ? "custom" : String(capacity)}
          onChange={(event) => {
            if (event.target.value === "custom") {
              setCustomCapacity(true);
              setCapacityDraft(String(capacity));
              return;
            }
            const next = Number(event.target.value);
            const result = onCapacity(next);
            onNotice(result);
            if (!result.refused) {
              setCustomCapacity(false);
              setCapacityDraft(String(next));
            }
          }}
        >
          {USUAL_CAPACITIES.map((value) => (
            <option key={value} value={value}>
              {value}U
            </option>
          ))}
          <option value="custom">{t("Personnalisée")}</option>
        </select>
        {customCapacity && (
          <input
            aria-label={t("Capacité personnalisée en U")}
            disabled={readOnly}
            type="number"
            min="1"
            max={MAX_RACK_UNITS}
            value={capacityDraft}
            onChange={(event) => {
              setCapacityDraft(event.target.value);
              const next = Number(event.target.value);
              if (Number.isInteger(next) && next >= 1 && next <= MAX_RACK_UNITS && next !== capacity) onNotice(onCapacity(next, true));
            }}
            onBlur={() => {
              const next = Number(capacityDraft);
              const result = onCapacity(next);
              onNotice(result);
              setCapacityDraft(String(result.refused ? capacity : next));
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") setCapacityDraft(String(capacity));
            }}
          />
        )}
      </label>
      <label className="rack-size-field">
        <span>{t("Profondeur")}</span>
        <select
          aria-label={t("Profondeur de la baie")}
          title={t("Profondeur de l’armoire, utilisée par la vue 3D")}
          disabled={readOnly}
          value={rack.rackDepth ?? ""}
          onChange={(event) => onDepth(event.target.value ? Number(event.target.value) : undefined)}
        >
          <option value="">
            {t("Auto")} ({rackDepthMm(capacity)} mm)
          </option>
          {[...new Set([...CABINET_DEPTHS, ...(rack.rackDepth ? [rack.rackDepth] : [])])]
            .sort((a, b) => a - b)
            .map((depth) => (
              <option key={depth} value={depth}>
                {depth} mm
              </option>
            ))}
        </select>
      </label>
      <button
        type="button"
        className="rack-delete-button"
        disabled={readOnly}
        aria-label={`${t("Supprimer la baie")} ${rack.name}`}
        title={t("Supprimer la baie")}
        onClick={onDelete}
      >
        <Trash2 size={16} />
      </button>
    </header>
  );
}

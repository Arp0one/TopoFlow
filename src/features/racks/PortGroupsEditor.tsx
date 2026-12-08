import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { t } from "../../i18n";
import type { DeviceType } from "../../domain/model";
import { portPresets } from "../../domain/portPresets";
import { offeredPortKinds, portKindLabel, type PortGroup, type PortKind } from "../../domain/ports";

/** Usual counts for the device type; "Personnalisé" reveals a number field up to the type maximum. */
export function PortCountField({
  value,
  label,
  options,
  max,
  disabled,
  onChange,
}: {
  value: number;
  label: string;
  options: readonly number[];
  max: number;
  disabled?: boolean;
  onChange: (count: number) => void;
}) {
  const common = options.includes(value);
  const [custom, setCustom] = useState(!common);
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const next = Math.round(Number(draft));
    if (Number.isFinite(next) && next >= 1 && next <= max && next !== value) onChange(next);
    else setDraft(String(value));
  };
  return (
    <span className="port-count-field">
      <select
        aria-label={label}
        disabled={disabled}
        value={custom ? "custom" : String(value)}
        onChange={(event) => {
          if (event.target.value === "custom") {
            setCustom(true);
            return;
          }
          setCustom(false);
          onChange(Number(event.target.value));
        }}
      >
        {options.map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
        <option value="custom">{t("Personnalisé")}</option>
      </select>
      {custom && (
        <input
          type="number"
          min="1"
          max={max}
          title={`${t("Maximum")} : ${max}`}
          aria-label={`${label} · ${t("Personnalisé")}`}
          disabled={disabled}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") setDraft(String(value));
          }}
        />
      )}
    </span>
  );
}

function PortKindSelect({
  value,
  label,
  disabled,
  onChange,
}: {
  value: PortKind;
  label: string;
  disabled?: boolean;
  onChange: (kind: PortKind) => void;
}) {
  return (
    <select
      className="port-kind-select"
      aria-label={label}
      data-port-type={value}
      disabled={disabled}
      value={value}
      onChange={(event) => onChange(event.target.value as PortKind)}
    >
      {[...offeredPortKinds, ...(offeredPortKinds.includes(value) ? [] : [value])].map((kind) => (
        <option key={kind} value={kind}>
          {t(portKindLabel(kind))}
        </option>
      ))}
    </select>
  );
}

/** One quantity, committed on blur or Enter (bounded by what the device can still hold). */
function GroupCount({
  value,
  max,
  label,
  disabled,
  onChange,
}: {
  value: number;
  max: number;
  label: string;
  disabled?: boolean;
  onChange: (count: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const next = Math.round(Number(draft));
    if (Number.isFinite(next) && next >= 1 && next <= max) {
      if (next !== value) onChange(next);
    } else setDraft(String(value));
  };
  return (
    <input
      type="number"
      className="port-group-count"
      min="1"
      max={max}
      aria-label={label}
      title={`${t("Maximum")} : ${max}`}
      disabled={disabled}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") setDraft(String(value));
      }}
    />
  );
}

/**
 * Ports as a list of groups, one line per "quantity × kind" (e.g. 5 × RJ45 1G + 19 × RJ45 10/100M
 * + 2 × SFP+ 10G), with lines added or removed and the total shown.
 */
export function PortGroupsEditor({
  deviceName,
  deviceType,
  groups,
  disabled,
  onChange,
}: {
  deviceName: string;
  deviceType: DeviceType;
  groups: PortGroup[];
  disabled?: boolean;
  onChange: (groups: PortGroup[]) => void;
}) {
  const preset = portPresets[deviceType];
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  const update = (index: number, patch: Partial<PortGroup>) => onChange(groups.map((group, i) => (i === index ? { ...group, ...patch } : group)));
  return (
    <div className="port-groups">
      {groups.map((group, index) => (
        <div className="port-group-row" key={index}>
          <GroupCount
            value={group.count}
            max={preset.max - total + group.count}
            label={`${deviceName} · ${t("Nombre de ports")} ${index + 1}`}
            disabled={disabled}
            onChange={(count) => update(index, { count })}
          />
          <span aria-hidden="true">×</span>
          <PortKindSelect
            value={group.type}
            label={`${deviceName} · ${t("Type de port")} ${index + 1}`}
            disabled={disabled}
            onChange={(type) => update(index, { type })}
          />
          <button
            type="button"
            className="icon-button port-group-remove"
            aria-label={`${t("Retirer le groupe de ports")} ${index + 1}`}
            title={t("Retirer le groupe de ports")}
            disabled={disabled}
            onClick={() => onChange(groups.filter((_, i) => i !== index))}
          >
            <X size={13} />
          </button>
        </div>
      ))}
      {groups.length === 0 && <p className="muted">{t("Aucun port.")}</p>}
      <div className="port-groups-footer">
        <button
          type="button"
          className="text-button"
          disabled={disabled || total >= preset.max}
          title={total >= preset.max ? `${t("Maximum")} : ${preset.max}` : undefined}
          onClick={() =>
            onChange([
              ...groups,
              groups.length
                ? { type: "SFP+", count: Math.min(2, preset.max - total) }
                : { type: "RJ45", count: Math.min(preset.default || 1, preset.max) },
            ])
          }
        >
          <Plus size={13} /> {t("Ajouter un groupe")}
        </button>
        <span className="port-groups-total">
          {t("Total")} : <strong>{total}</strong> / {preset.max}
        </span>
      </div>
    </div>
  );
}

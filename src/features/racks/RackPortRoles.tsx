import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Device, Port } from "../../domain/model";
import { portDisplayName, portLabel, portNumber, portRoles } from "../../domain/ports";
import { t } from "../../i18n";

/** The settings of each port: label, role, VLAN and PoE. */
export function RackPortRoles({
  device,
  readOnly,
  onPortChange,
}: {
  device: Device;
  readOnly: boolean;
  onPortChange: (portId: string, patch: Partial<Port>) => void;
}) {
  return (
    <details className="rack-port-roles collapsible">
      <summary>
        <ChevronRight className="summary-chevron" size={14} aria-hidden="true" />
        {t("Libellé, rôle, VLAN et PoE des ports")}
      </summary>
      <ul>
        {device.ports.map((port) => (
          <li key={port.id}>
            <span className="rack-port-number">{portNumber(device, port.id)}</span>
            <CommitInput
              className="rack-port-label"
              value={portLabel(port)}
              label={`${t("Libellé du port")} ${portNumber(device, port.id)}`}
              placeholder={t("Libellé")}
              maxLength={40}
              disabled={readOnly}
              onCommit={(name) => onPortChange(port.id, { name })}
            />
            <select
              aria-label={`${t("Rôle du port")} ${portDisplayName(device, port.id)}`}
              value={port.role ?? ""}
              disabled={readOnly}
              onChange={(event) =>
                onPortChange(port.id, {
                  role: (event.target.value || undefined) as Port["role"],
                })
              }
            >
              {portRoles.map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </select>
            <CommitInput
              className="rack-port-vlan"
              value={port.vlan}
              label={`${t("VLAN du port")} ${portDisplayName(device, port.id)}`}
              placeholder="VLAN"
              maxLength={60}
              disabled={readOnly}
              onCommit={(vlan) => onPortChange(port.id, { vlan })}
            />
            <label>
              <input
                type="checkbox"
                checked={!!port.poe}
                disabled={readOnly}
                onChange={(event) =>
                  onPortChange(port.id, {
                    poe: event.target.checked || undefined,
                  })
                }
              />
              PoE
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** A port text field (label, VLAN), committed on blur or Enter. */
function CommitInput({
  value,
  label,
  className,
  placeholder,
  maxLength,
  disabled,
  onCommit,
}: {
  value: string;
  label: string;
  className: string;
  placeholder: string;
  maxLength: number;
  disabled: boolean;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      className={className}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      value={draft}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim() !== value) onCommit(draft.trim());
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

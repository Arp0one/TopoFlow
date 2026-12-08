import { useState } from "react";
import { t } from "../../i18n";
import { catalog, isTopologyDevice } from "../../domain/catalog";
import { defaultDeviceName, type Device, type DeviceType, type Project } from "../../domain/model";
import { freeStarts, rackable } from "../../domain/racks";
import { portPresets } from "../../domain/portPresets";
import { portTemplates } from "../../domain/ports";
import { newRackDeviceHeight, type NewRackDevice } from "../../domain/rackEditing";
import { Modal } from "../../shared/ui/Modal";
import { PortCountField, PortGroupsEditor } from "./PortGroupsEditor";
import { RackSlotFields } from "./RackSlotFields";

/** Ready-made layouts the device type can hold. */
const templatesFor = (type: DeviceType) =>
  portTemplates.filter((template) => template.groups.reduce((sum, group) => sum + group.count, 0) <= portPresets[type].max);
/** Switches start from 24 × 1G + 4 × SFP+; other equipment from its usual RJ45 count. */
const initialPorts = (type: DeviceType) => {
  const template = type === "switch" ? templatesFor(type).find((item) => item.label.startsWith("24 × 1G")) : undefined;
  return template
    ? { template: template.label, groups: template.groups }
    : { template: "custom", groups: portPresets[type].default ? [{ type: "RJ45" as const, count: portPresets[type].default }] : [] };
};

/** Creates rack equipment (existing inventory is installed from the "Hors baie" list). */
export function AddToRackDialog({
  project,
  racks,
  initialRackId,
  onCreate,
  onClose,
}: {
  project: Project;
  racks: Device[];
  initialRackId: string;
  onCreate: (device: NewRackDevice, rackId: string, start: number) => string;
  onClose: () => void;
}) {
  const types = (Object.keys(catalog) as DeviceType[]).filter((type) => rackable(type));
  const [rackId, setRackId] = useState(initialRackId);
  const [start, setStart] = useState<number>();
  const [error, setError] = useState("");
  const [type, setType] = useState<DeviceType>("switch");
  const [name, setName] = useState("");
  const [portCount, setPortCount] = useState(24);
  const [ports, setPorts] = useState(() => initialPorts("switch"));
  const [inTopology, setInTopology] = useState(false);
  const run = (action: () => string) => {
    const refusal = action();
    if (refusal) setError(refusal);
    else onClose();
  };
  const suggested = defaultDeviceName(project, type, undefined, t(catalog[type].label));
  const draft: NewRackDevice = {
    type,
    name: name.trim() || suggested,
    portGroups: type === "patch" ? [{ type: "RJ45", count: portCount }] : ports.groups,
    inTopology: inTopology && isTopologyDevice(type),
  };
  const height = newRackDeviceHeight(draft);
  // A place no longer free for this height (type or ports changed) must be chosen again.
  const chosen = start !== undefined && freeStarts(project, rackId, height).includes(start) ? start : undefined;
  return (
    <Modal title={t("Nouvel équipement en baie")} onClose={onClose}>
      <div className="modal-body add-to-rack">
        <form
          className="add-to-rack-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (chosen === undefined) return;
            run(() => onCreate(draft, rackId, chosen));
          }}
        >
          <label className="field">
            <span>{t("Type")}</span>
            <select
              value={type}
              onChange={(event) => {
                const next = event.target.value as DeviceType;
                setType(next);
                setPortCount(portPresets[next].default);
                setPorts(initialPorts(next));
              }}
            >
              {types.map((key) => (
                <option key={key} value={key}>
                  {t(catalog[key].label)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("Nom")}</span>
            <input value={name} placeholder={suggested} maxLength={160} onChange={(event) => setName(event.target.value)} />
          </label>
          {type === "patch" && (
            <div className="field">
              <span>{t("Ports")}</span>
              <span className="add-to-rack-ports">
                <PortCountField
                  key={type}
                  value={portCount}
                  label={t("Nombre de ports")}
                  options={portPresets[type].options}
                  max={portPresets[type].max}
                  onChange={setPortCount}
                />
                {/* Patch panels are passive copper RJ45 only. */}
                <span className="add-to-rack-fixed">× RJ45 · {portCount > 24 ? "2U" : "1U"}</span>
              </span>
            </div>
          )}
          {type !== "patch" && portPresets[type].max > 0 && (
            <div className="field add-to-rack-port-model">
              <label className="field">
                <span>{t("Ports")}</span>
                <select
                  aria-label={t("Modèle de ports")}
                  value={ports.template}
                  onChange={(event) => {
                    const template = portTemplates.find((item) => item.label === event.target.value);
                    // "Personnalisé" starts from the current layout, to adjust it line by line.
                    setPorts(template ? { template: template.label, groups: template.groups } : { ...ports, template: "custom" });
                  }}
                >
                  {templatesFor(type).map((template) => (
                    <option key={template.label} value={template.label}>
                      {t(template.label)}
                    </option>
                  ))}
                  <option value="custom">{t("Personnalisé")}</option>
                </select>
              </label>
              {ports.template === "custom" && (
                <PortGroupsEditor
                  deviceName={name.trim() || suggested}
                  deviceType={type}
                  groups={ports.groups}
                  onChange={(groups) => setPorts({ template: "custom", groups })}
                />
              )}
            </div>
          )}
          <RackSlotFields project={project} racks={racks} rackId={rackId} onRack={setRackId} height={height} start={start} onStart={setStart} />
          {isTopologyDevice(type) && (
            <label className="add-to-rack-check">
              <input type="checkbox" checked={inTopology} onChange={(event) => setInTopology(event.target.checked)} />
              {t("Ajouter aussi à la topologie")}
            </label>
          )}
          <button type="submit" className="primary" disabled={chosen === undefined}>
            {t("Créer et installer")}
          </button>
        </form>
        {error && (
          <p className="add-to-rack-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

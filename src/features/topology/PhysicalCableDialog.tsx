import { useState } from "react";
import { cableTypeLabel, physicalCableTypes, type PhysicalCableType } from "../../domain/cables";
import type { Device, Project } from "../../domain/model";
import { freePorts, NEW_PORT, plugDevices } from "../../domain/physicalLinks";
import { portDisplayName } from "../../domain/ports";
import { t } from "../../i18n";
import { SelectField } from "../../shared/ui/Fields";
import { Modal } from "../../shared/ui/Modal";

/** One end of the cable: a free port, or a new one for a device with none to spare. */
function PortChoice({
  project,
  device,
  other,
  value,
  onChange,
}: {
  project: Project;
  device: Device;
  other: Device;
  value: string;
  onChange: (port: string) => void;
}) {
  return (
    <SelectField
      label={device.name}
      value={value}
      onChange={onChange}
      options={[
        ...freePorts(project, device, other.id).map((port) => ({ value: port.id, label: `${t("Port")} ${portDisplayName(device, port.id)}` })),
        { value: NEW_PORT, label: t("Nouveau port") },
      ]}
    />
  );
}

/** Drawn between two devices in the physical view: the ports to plug and the kind of cable. */
export function PhysicalCableDialog({
  project,
  source,
  target,
  commit,
  onClose,
}: {
  project: Project;
  source: Device;
  target: Device;
  commit: (update: Project) => void;
  onClose: () => void;
}) {
  const [from, setFrom] = useState(freePorts(project, source, target.id)[0]?.id ?? NEW_PORT);
  const [to, setTo] = useState(freePorts(project, target, source.id)[0]?.id ?? NEW_PORT);
  const portOf = (device: Device, id: string) => device.ports.find((port) => port.id === id);
  const types = physicalCableTypes.filter((type) =>
    plugDevices(project, { deviceId: source.id, portId: from }, { deviceId: target.id, portId: to }, type),
  );
  const [chosen, setChosen] = useState<PhysicalCableType>(types[0] ?? "RJ45 cuivre");
  const cableType = types.includes(chosen) ? chosen : types[0];
  const plug = () => {
    const result = cableType && plugDevices(project, { deviceId: source.id, portId: from }, { deviceId: target.id, portId: to }, cableType);
    if (result) commit(result.project);
    onClose();
  };
  return (
    <Modal title={t("Nouveau câble")} onClose={onClose}>
      <div className="modal-body">
        <PortChoice project={project} device={source} other={target} value={from} onChange={setFrom} />
        <PortChoice project={project} device={target} other={source} value={to} onChange={setTo} />
        {cableType ? (
          <SelectField
            label={t("Type de câble")}
            value={cableType}
            onChange={(type) => setChosen(type as PhysicalCableType)}
            options={types.map((value) => ({ value, label: t(cableTypeLabel(value)) }))}
          />
        ) : (
          <p className="field-error" role="alert">
            {t("Ces deux ports ne peuvent pas être reliés :")} {portOf(source, from)?.type} / {portOf(target, to)?.type}
          </p>
        )}
        <button className="primary" type="button" disabled={!cableType} onClick={plug}>
          {t("Brancher le câble")}
        </button>
      </div>
    </Modal>
  );
}

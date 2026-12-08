import { useEffect, useState } from "react";
import { Copy, Link2, Trash2 } from "lucide-react";
import { catalog, deviceTypeLabel, internetAccessLabels, internetAccessOf, isInternetLink, linkKind } from "../../domain/catalog";
import { localizedDeviceName, type Connection, type Device, type Project } from "../../domain/model";
import { updateDevice } from "../../domain/topologyEditing";
import { t } from "../../i18n";
import { deviceIcons } from "../../shared/ui/deviceIcons";
import { deviceSymbolStyles } from "../../shared/ui/NetworkSymbol";
import { CableProperties } from "./CableProperties";
import { DeviceProperties, DeviceVirtualMachines } from "./device-properties";
import { InspectorHeading } from "./InspectorHeading";
import { MultipleSelectionPanel } from "./MultipleSelectionPanel";
import { PhysicalCablePanel } from "./PhysicalCablePanel";
import type { Selection } from "./selection";
import { ZoneProperties } from "./ZoneProperties";

const HYPERVISOR_TABS = [
  ["general", "Général"],
  ["vms", "Machines virtuelles"],
];

/** What a cable is called at the top of the panel. An access's technology is physical: the logical view names it an access. */
function cableName(project: Project, cable: Connection, physical: boolean) {
  if (linkKind(project.devices, cable) === "service") {
    const toDomain = [cable.source, cable.target].some((id) => project.devices.find((device) => device.id === id)?.type === "domain");
    return t(toDomain ? "Nom de domaine" : "Service en ligne");
  }
  if (isInternetLink(project.devices, cable)) return physical ? t(internetAccessLabels[internetAccessOf(cable)].long) : t("Accès Internet");
  if (cable.type === "VPN site-à-site" || cable.type === "Liaison radio") return t(cable.type);
  // A type the person named is written as typed.
  return cable.customType?.trim() || t("Liaison");
}

type Props = {
  project: Project;
  selection: Selection;
  commit: (fn: (p: Project) => Project) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSelect: (s: Selection) => void;
  onClose: () => void;
  onAlign: (mode: "left" | "top" | "horizontal") => void;
  readOnly?: boolean;
  /** The physical view is shown: an access link's technology is edited there. */
  physical?: boolean;
};

/** The properties panel: of one device, one cable, one zone, or of a multiple selection. */
export function Inspector({ project, selection, commit, onDelete, onDuplicate, onSelect, onClose, onAlign, readOnly, physical = false }: Props) {
  const [tab, setTab] = useState("general");
  const device = project.devices.find((item) => item.id === selection.nodes[0]);
  useEffect(() => setTab("general"), [device?.id, device?.type]);
  const cable = project.connections.find((item) => item.id === selection.edge);
  const zone = project.containers.find((item) => item.id === selection.nodes[0]);
  const physicalCable = project.physicalLinks.find((item) => item.id === selection.edge);

  if (selection.nodes.length > 1)
    return (
      <MultipleSelectionPanel
        count={selection.nodes.length}
        readOnly={readOnly}
        onAlign={onAlign}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        onClose={onClose}
      />
    );
  if (!device && !cable && !zone && !physicalCable) return null;

  const update = (patch: Partial<Device>) => {
    if (device) commit((p) => updateDevice(p, device.id, patch, patch.type && t(catalog[patch.type].label)));
  };
  const typeLabel = device && t(catalog[device.type].label);
  const name = device
    ? localizedDeviceName(device, typeLabel!)
    : cable
      ? cableName(project, cable, physical)
      : physicalCable
        ? t(physicalCable.cableType)
        : zone?.name;
  const kindTitle = device ? deviceTypeLabel(device, t) : physicalCable ? t("Câble") : cable ? t("Connexion") : t("Zone");
  const Icon = device ? deviceIcons[device.type] : Link2;
  const deviceProps = device && { p: project, d: device, update, commit, onSelect, setTab };
  return (
    <aside className="inspector">
      <InspectorHeading title={t("Propriétés")} onClose={onClose} />
      <div className="selection-heading">
        <span
          className="selection-icon"
          // Same glyph colour as the library and the diagram.
          style={{ color: device ? deviceSymbolStyles[device.type].glyph : cable?.color }}
        >
          <Icon size={24} strokeWidth={1.8} />
        </span>
        <div>
          {/* The type is not repeated above a name that already states it ("Commutateur 2"). */}
          {!(typeLabel && name?.startsWith(typeLabel)) && <small>{t(kindTitle)}</small>}
          <strong>{name}</strong>
        </div>
      </div>
      {/* Ports are edited in Racks and notes sit in the general panel: only hypervisors keep tabs. */}
      {device?.type === "hypervisor" && (
        <div className="tabs">
          {HYPERVISOR_TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
              {t(label)}
            </button>
          ))}
        </div>
      )}
      <div className="inspector-body">
        <fieldset className="inspector-readonly-fields" disabled={readOnly}>
          {deviceProps && tab === "general" && <DeviceProperties {...deviceProps} />}
          {deviceProps && device?.type === "hypervisor" && tab === "vms" && <DeviceVirtualMachines {...deviceProps} />}
          {cable && <CableProperties project={project} cable={cable} commit={commit} readOnly={readOnly} physical={physical} />}
          {physicalCable && <PhysicalCablePanel project={project} link={physicalCable} commit={commit} />}
          {zone && <ZoneProperties zone={zone} commit={commit} readOnly={readOnly} />}
        </fieldset>
      </div>
      <div className="inspector-footer">
        {device && (
          <button className="secondary" disabled={readOnly} onClick={onDuplicate}>
            <Copy size={16} /> {t("Dupliquer")}
          </button>
        )}
        <button className="icon-button danger" disabled={readOnly} title={t("Supprimer")} aria-label={t("Supprimer la sélection")} onClick={onDelete}>
          <Trash2 size={18} />
        </button>
      </div>
    </aside>
  );
}

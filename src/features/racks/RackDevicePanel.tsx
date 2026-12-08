import { useEffect, useState } from "react";
import { ArrowLeft, Network, PackageMinus } from "lucide-react";
import { t } from "../../i18n";
import { isTopologyDevice, onTopology, deviceTypeLabel } from "../../domain/catalog";
import type { Device, Project } from "../../domain/model";
import { rackPlacement } from "../../domain/racks";
import { portGroups, type PortGroup } from "../../domain/ports";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { PortGroupsEditor } from "./PortGroupsEditor";
import { RackDeviceLocation } from "./RackDeviceLocation";
import { RackPortRoles } from "./RackPortRoles";
import type { RackEditing, RackNotice } from "./useRackEditing";
import { DeviceLifecycle } from "../../shared/ui/DeviceLifecycle";

/** Properties of one piece of rack equipment: identity, place in the rack, ports and diagram presence. */
export function RackDevicePanel({
  project,
  device,
  racks,
  readOnly,
  editing,
  onBack,
}: {
  project: Project;
  device: Device;
  racks: Device[];
  readOnly: boolean;
  editing: RackEditing;
  onBack: () => void;
}) {
  const placement = rackPlacement(project, device.id);
  const [name, setName] = useState(device.name);
  const [notice, setNotice] = useState<RackNotice>({ refused: false, text: "" });
  const [pendingPorts, setPendingPorts] = useState<{
    groups: PortGroup[];
    ports: string[];
  }>();
  // Remounts the editor after a refusal so its fields show the current ports again.
  const [portsRevision, setPortsRevision] = useState(0);
  const changePorts = (groups: PortGroup[], removeCables = false) => {
    const result = editing.changePorts(device.id, groups, removeCables);
    setNotice(result);
    setPendingPorts(result.cabled?.length ? { groups, ports: result.cabled } : undefined);
    if (result.refused) setPortsRevision((value) => value + 1);
  };
  useEffect(() => setName(device.name), [device.name]);
  const commitName = () => {
    const next = name.trim();
    if (next && next !== device.name) editing.rename(device.id, next);
    else setName(device.name);
  };
  return (
    <section className="rack-device-panel" aria-label={t("Propriétés de l’équipement")}>
      <button type="button" className="text-button rack-device-back" onClick={onBack}>
        <ArrowLeft size={14} /> {t("Liaisons")}
      </button>
      <div className="rack-device-identity">
        <NetworkSymbol type={device.type} className="rack-device-symbol" />
        <div>
          <label className="sr-only" htmlFor="rack-device-name">
            {t("Nom")}
          </label>
          <input
            id="rack-device-name"
            className="rack-device-name"
            aria-label={t("Nom de l’équipement")}
            value={name}
            maxLength={160}
            disabled={readOnly}
            onChange={(event) => setName(event.target.value)}
            onBlur={commitName}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") {
                setName(device.name);
                event.currentTarget.blur();
              }
            }}
          />
          {/* The type sits under the name, unless the name is exactly the type. */}
          {device.name !== deviceTypeLabel(device, t) && <small>{deviceTypeLabel(device, t)}</small>}
        </div>
      </div>

      <RackDeviceLocation
        project={project}
        device={device}
        racks={racks}
        readOnly={readOnly}
        show={setNotice}
        onPlace={(rackId, start) => editing.place(device.id, rackId, start)}
        onHeight={(height) => editing.changeHeight(device.id, height)}
        onDepth={(depth) => editing.setDepth(device.id, depth)}
      >
        {notice.text && !pendingPorts && (
          <p className={`rack-capacity-warning ${notice.refused ? "" : "is-info"}`} role={notice.refused ? "alert" : "status"}>
            <span>{notice.text}</span>
          </p>
        )}
      </RackDeviceLocation>

      <section className="rack-device-section" aria-labelledby="rack-device-ports">
        <h3 id="rack-device-ports">{t("Ports")}</h3>
        <PortGroupsEditor
          key={portsRevision}
          deviceName={device.name}
          deviceType={device.type}
          groups={portGroups(device.ports)}
          disabled={readOnly}
          onChange={(groups) => changePorts(groups)}
        />
        {pendingPorts && (
          <div className="rack-ports-confirm" role="alertdialog" aria-label={t("Ports raccordés")}>
            <p>
              {pendingPorts.ports.length === 1
                ? `${t("Le port")} ${pendingPorts.ports[0]} ${t("est raccordé : la réduction supprimerait son câble.")}`
                : `${pendingPorts.ports.length} ${t("ports raccordés seraient supprimés")} (${pendingPorts.ports.slice(0, 4).join(", ")}${pendingPorts.ports.length > 4 ? "…" : ""}).`}
            </p>
            <div>
              <button type="button" className="secondary" onClick={() => setPendingPorts(undefined)}>
                {t("Annuler")}
              </button>
              <button type="button" className="rack-ports-confirm-yes" onClick={() => changePorts(pendingPorts.groups, true)}>
                {t(pendingPorts.ports.length === 1 ? "Retirer le câble et réduire" : "Retirer les câbles et réduire")}
              </button>
            </div>
          </div>
        )}

        {device.ports.length > 0 && (
          <RackPortRoles device={device} readOnly={readOnly} onPortChange={(portId, patch) => editing.changePort(device.id, portId, patch)} />
        )}
      </section>

      <section className="rack-device-section">
        <DeviceLifecycle device={device} update={(patch) => editing.change(device.id, patch)} disabled={readOnly} />
      </section>

      {isTopologyDevice(device.type) && (
        <section className="rack-device-section" aria-labelledby="rack-device-topology">
          <h3 id="rack-device-topology">{t("Topologie")}</h3>
          <button
            type="button"
            role="switch"
            className="rack-device-switch"
            aria-checked={onTopology(device)}
            aria-describedby="rack-device-topology-hint"
            disabled={readOnly}
            onClick={() => editing.setInTopology(device.id, !onTopology(device))}
          >
            <Network size={15} aria-hidden="true" />
            <span className="rack-device-switch-copy">
              <strong>{t("Visible sur le schéma de topologie")}</strong>
              <small id="rack-device-topology-hint">{t("L’équipement apparaît aussi dans l’espace Topologie, avec ses liens.")}</small>
            </span>
            <span className="equipment-switch-track" aria-hidden="true">
              <span />
            </span>
          </button>
        </section>
      )}

      {placement && (
        <div className="rack-device-footer">
          <button type="button" className="secondary rack-device-remove" disabled={readOnly} onClick={() => editing.remove(device.id)}>
            <PackageMinus size={15} /> {t("Retirer de la baie")}
          </button>
        </div>
      )}
    </section>
  );
}

import { useEffect, useState } from "react";
import { Plus, Server, X } from "lucide-react";
import { catalog } from "../../domain/catalog";
import { defaultDeviceName, removeEntities, type Project } from "../../domain/model";
import { portSpeedVariables } from "../../domain/portColors";
import { addRack, type NewRackDevice } from "../../domain/rackEditing";
import { mountInRack, rackPlacement } from "../../domain/racks";
import { t } from "../../i18n";
import { useAutoDismiss } from "../../shared/ui/useAutoDismiss";
import { useIsDarkTheme } from "../../shared/ui/useDarkTheme";
import { AddToRackDialog } from "./AddToRackDialog";
import { RackInstallDialog } from "./RackInstallDialog";
import { CableChoice } from "./CableChoice";
import { RackBoard } from "./RackBoard";
import { RackDevicePanel } from "./RackDevicePanel";
import { RackHeading } from "./RackHeading";
import { RackInventory } from "./RackInventory";
import { RackLinks } from "./RackLinks";
import { RackTabs } from "./RackTabs";
import { useRackCabling } from "./useRackCabling";
import { useRackEditing } from "./useRackEditing";
import { useRackViewport } from "./useRackViewport";

export function RackWorkspace({
  project,
  commit,
  readOnly = false,
  onActiveRackChange,
  initialRackId = "",
}: {
  project: Project;
  commit: (fn: (p: Project) => Project) => void;
  readOnly?: boolean;
  /** Lets the export dialog default to the rack shown. */
  onActiveRackChange?: (rackId: string) => void;
  /** The rack shown first (the one open before a reload); the first rack when unknown. */
  initialRackId?: string;
}) {
  const racks = project.devices.filter((device) => device.type === "rack");
  // Selection highlights a device in its rack and in the list; the properties panel opens only on demand.
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const openPanel = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setPanelOpen(true);
  };
  const [addOpen, setAddOpen] = useState(false);
  /** Equipment out of the racks whose place is being chosen (« Installer »). */
  const [installing, setInstalling] = useState<string>();
  const [showAllLinks, setShowAllLinks] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // One rack at a time, chosen with the tabs.
  const [activeRackId, setActiveRackId] = useState(initialRackId);
  const [sideNotice, setSideNotice] = useState({ refused: false, text: "" });
  const sidePause = useAutoDismiss(!!sideNotice.text, sideNotice.refused ? "error" : "info", sideNotice, () =>
    setSideNotice({ refused: false, text: "" }),
  );
  const [message, setMessage] = useState("");
  const [unitSize, setUnitSize] = useState(76);
  const dark = useIsDarkTheme();
  const cabling = useRackCabling(project, commit, readOnly, setMessage);
  const editing = useRackEditing(project, commit);

  const createRack = () => {
    if (project.devices.length >= 1000) {
      setMessage(t("Limite de 1 000 équipements atteinte."));
      return;
    }
    const { project: next, rack } = addRack(project, defaultDeviceName(project, "rack", undefined, t(catalog.rack.label)));
    commit(() => next);
    setActiveRackId(rack.id);
    setMessage("");
  };

  const activeRack = racks.find((rack) => rack.id === activeRackId) ?? racks[0];
  const installingDevice = project.devices.find((device) => device.id === installing);
  useEffect(() => onActiveRackChange?.(activeRack?.id ?? ""), [activeRack?.id, onActiveRackChange]);
  const selectedDevice = project.devices.find((device) => device.id === selectedDeviceId);
  const panelDevice = panelOpen ? selectedDevice : undefined;
  const clearSelection = () => {
    setSelectedDeviceId("");
    setPanelOpen(false);
    if (cabling.portSelection) {
      cabling.dropPicked();
      setMessage("");
    }
  };
  const { mainRef, revealInRack } = useRackViewport({
    project,
    selectedDeviceId,
    activeRackId: activeRack?.id,
    setActiveRackId,
    escapeBlocked: !!cabling.cableChoice,
    onEscape: clearSelection,
  });
  const createInRack = (draft: NewRackDevice, rackId: string, start: number) => {
    const { device, error } = editing.create(draft, rackId, start);
    if (device) setSelectedDeviceId(device.id);
    return error;
  };
  // One small pill for the pending cable hint or a short message (links are described in the list).
  const pill: { kind: "hint" | "message"; text: string } | null = cabling.portSelection
    ? {
        kind: "hint",
        text: t("Choisissez le port de destination, Échap pour annuler"),
      }
    : message
      ? { kind: "message", text: t(message) }
      : null;
  const messagePause = useAutoDismiss(!!message, "info", message, () => setMessage(""));
  const pillNode = pill && (
    <div className={`rack-link-pill ${pill.kind}`} role="status" aria-label={pill.text} {...messagePause}>
      <span>{pill.text}</span>
    </div>
  );

  /** Drop on a precise unit (or move within/between racks); refusals are shown next to the list. */
  const dropOnUnit = (deviceId: string, rackId: string, start: number) => {
    try {
      const height = rackPlacement(project, deviceId)?.height ?? 1;
      commit(() => mountInRack(project, deviceId, rackId, start, height));
      setSelectedDeviceId(deviceId);
      setSideNotice({ refused: false, text: "" });
    } catch (error) {
      setSideNotice({ refused: true, text: t((error as Error).message) });
    }
  };

  const deleteRack = (rack: Project["devices"][number]) => {
    if (readOnly) return;
    const mountedCount = Object.values(project.rackPlacements).filter((placement) => placement.rackId === rack.id).length;
    const confirmation = t(
      "Êtes-vous sûr de vouloir supprimer la baie « {name} » ? Sa capacité et sa configuration seront supprimées. Les équipements installés ({count}) resteront dans le projet, mais seront retirés de cette baie. Les références à cette baie seront nettoyées.",
    )
      .replace("{name}", rack.name)
      .replace("{count}", String(mountedCount));
    if (!window.confirm(confirmation)) return;
    commit((p) => removeEntities(p, [rack.id]));
    cabling.setSelectedLinkId("");
    cabling.dropPicked();
    setMessage(t("Baie supprimée. Les équipements restent dans le projet."));
  };

  /** Selecting a link brings it into view: its end in the rack shown (source first). */
  const showLink = (id: string) => {
    cabling.setSelectedLinkId(id);
    cabling.dropPicked();
    const link = project.physicalLinks.find((item) => item.id === id);
    revealInRack([link?.sourceDeviceId, link?.targetDeviceId]);
  };

  return (
    <div
      className="special-workspace rack-workspace"
      // Port colours by speed, with their readable text colour (plain values, also for exports).
      style={portSpeedVariables(dark) as React.CSSProperties}
    >
      <RackInventory
        project={project}
        racks={racks}
        open={sidebarOpen}
        readOnly={readOnly}
        selectedDeviceId={selectedDeviceId}
        notice={
          sideNotice.text && (
            <p
              className={`rack-capacity-warning rack-side-notice ${sideNotice.refused ? "" : "is-info"}`}
              role={sideNotice.refused ? "alert" : "status"}
              {...sidePause}
            >
              <span>{sideNotice.text}</span>
              <button type="button" aria-label={t("Fermer")} onClick={() => setSideNotice({ refused: false, text: "" })}>
                <X size={14} />
              </button>
            </p>
          )
        }
        onCollapse={() => setSidebarOpen(false)}
        onAdd={() => setAddOpen(true)}
        onOpenDevice={openPanel}
        // The person chooses where: the rack and the units, in a small dialog.
        onInstall={setInstalling}
      />
      <main
        className="space-main"
        ref={mainRef}
        onPointerDown={(event) => {
          // A click on empty space ends the selection (and an unfinished cable).
          if (
            !(event.target as Element).closest(
              ".rack-installed-device, .rack-board-heading, .rack-capacity-warning, .cable-choice, .rack-layout-side, .rack-link-pill, button, select, input",
            )
          )
            clearSelection();
        }}
      >
        <RackHeading
          sidebarOpen={sidebarOpen}
          onOpenSidebar={() => setSidebarOpen(true)}
          unitSize={unitSize}
          onUnitSize={setUnitSize}
          showAllLinks={showAllLinks}
          onToggleLinks={() => setShowAllLinks((value) => !value)}
          readOnly={readOnly}
        />
        {pill && racks.length === 0 && pillNode}
        {racks.length === 0 ? (
          <div className="space-empty-state">
            <span>
              <Server size={28} />
            </span>
            <h2>{t("Aucune baie dans ce projet")}</h2>
            <p>{t("Créez une baie pour organiser les équipements dans leurs unités U.")}</p>
            <button className="primary" disabled={readOnly} onClick={createRack}>
              <Plus size={16} />
              {t("Créer une baie")}
            </button>
          </div>
        ) : (
          <div className="rack-layout">
            <div className="rack-layout-main">
              <RackTabs
                project={project}
                racks={racks}
                activeRackId={activeRack?.id}
                onSelect={setActiveRackId}
                onAdd={createRack}
                readOnly={readOnly}
              />
              {pill && pillNode}
              {/* Only the open rack is on screen: the others stay rendered for the exports. */}
              <div className="rack-board-list">
                {racks.map((rack) => (
                  <RackBoard
                    key={rack.id}
                    rack={rack}
                    project={project}
                    unitSize={unitSize}
                    selectedDeviceId={selectedDeviceId}
                    showAllLinks={showAllLinks}
                    offscreen={rack.id !== activeRack?.id}
                    readOnly={readOnly}
                    cabling={cabling}
                    editing={editing}
                    onDelete={() => deleteRack(rack)}
                    onMount={dropOnUnit}
                    onSelectDevice={openPanel}
                  />
                ))}
              </div>
            </div>
            {/* The links of the open rack, or the properties of the selected equipment (with a way back). */}
            <aside className="rack-layout-side" aria-label={t(panelDevice ? "Propriétés de l’équipement" : "Liaisons")}>
              {panelDevice ? (
                <RackDevicePanel
                  key={panelDevice.id}
                  project={project}
                  device={panelDevice}
                  racks={racks}
                  readOnly={readOnly}
                  editing={editing}
                  onBack={() => setPanelOpen(false)}
                />
              ) : (
                activeRack && (
                  <RackLinks
                    project={project}
                    rackId={activeRack.id}
                    selectedDeviceId={selectedDeviceId}
                    readOnly={readOnly}
                    cabling={cabling}
                    onSelect={showLink}
                  />
                )
              )}
            </aside>
          </div>
        )}
      </main>
      {addOpen && (
        <AddToRackDialog
          project={project}
          racks={racks}
          initialRackId={activeRack?.id ?? ""}
          onCreate={createInRack}
          onClose={() => setAddOpen(false)}
        />
      )}
      {installingDevice && activeRack && (
        <RackInstallDialog
          project={project}
          racks={racks}
          device={installingDevice}
          initialRackId={activeRack.id}
          height={editing.installHeight(installingDevice.id)}
          onInstall={(rackId, start) => {
            const notice = editing.install(installingDevice.id, rackId, start);
            if (notice.refused) return notice.text;
            setSideNotice(notice);
            setSelectedDeviceId(installingDevice.id);
            return "";
          }}
          onClose={() => setInstalling(undefined)}
        />
      )}
      {cabling.cableChoice && (
        <CableChoice
          anchor={cabling.cableChoice.anchor}
          options={cabling.cableChoice.options}
          onPick={cabling.pickCable}
          onCancel={cabling.cancelCable}
        />
      )}
    </div>
  );
}

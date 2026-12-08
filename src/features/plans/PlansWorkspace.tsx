import { useEffect, useMemo, useRef, useState } from "react";
import { FileJson, Layers3, Plus } from "lucide-react";
import type { Device, FloorPlan, Point, Project } from "../../domain/model";
import { findEnclosedAreas, type PlanWall } from "../../domain/floorPlanGeometry";
import { removeBackground } from "../../domain/planEditing";
import { removeOutlet, updateOutlet } from "../../domain/planOutlets";
import { removeFromPlan as removeDeviceFromPlan } from "../../domain/planPlacement";
import type { WifiBand } from "../../domain/wifiCoverage";
import { t } from "../../i18n";
import { PlanActions } from "./PlanActions";
import { PlanDeviceSettings } from "./PlanDeviceSettings";
import { PlanOutletList } from "./PlanOutletList";
import { PlanOutletSettings } from "./PlanOutletSettings";
import { PlanPicker } from "./PlanPicker";
import { PlanRackInventory } from "./PlanRackInventory";
import { PlanStage } from "./PlanStage";
import { PlanToolbar } from "./PlanToolbar";
import { usePlanActions } from "./usePlanActions";
import { usePlanDrawing } from "./usePlanDrawing";
import { WifiCoverageLegend } from "./WifiCoverageLayer";

/** Shared empty values, so a plan without walls does not get a new array at every render. */
const NO_WALLS: PlanWall[] = [];
const NO_PLACEMENTS: Record<string, Point> = {};

export function PlansWorkspace({
  project,
  commit,
  activePlanId,
  onActivePlanChange,
  readOnly = false,
}: {
  project: Project;
  commit: (fn: (p: Project) => Project) => void;
  activePlanId: string;
  onActivePlanChange: (id: string) => void;
  readOnly?: boolean;
}) {
  /** Band of the Wi-Fi coverage map, or "" when it is hidden (a view setting, not saved). */
  const [coverageBand, setCoverageBand] = useState<WifiBand | "">("");
  /** Camera fields of view, shown by default (a view setting, not saved). */
  const [cameraFields, setCameraFields] = useState(true);
  /** The access point or camera whose settings are open in the side panel. */
  const [settingsId, setSettingsId] = useState("");
  /** The wall outlet whose settings are open in the side panel. */
  const [outletId, setOutletId] = useState("");
  const [scaleDraft, setScaleDraft] = useState("");
  const [message, setMessage] = useState("");
  const imageRef = useRef<HTMLInputElement>(null);
  const planJsonRef = useRef<HTMLInputElement>(null);
  const active = project.plans.find((plan) => plan.id === activePlanId) ?? project.plans[0];
  const walls = active?.walls ?? NO_WALLS;
  const placements = active?.placements ?? NO_PLACEMENTS;
  const pixelsPerMeter = active?.pixelsPerMeter ?? 50;
  const projectDevices = project.devices.filter((device) => !device.hostId);
  const racks = projectDevices.filter((device) => device.type === "rack");
  const accessPoints = projectDevices.filter((device) => device.type === "wifi");
  const cameras = projectDevices.filter((device) => device.type === "camera");
  const settingsDevice = [...accessPoints, ...cameras].find((device) => device.id === settingsId);
  const outlets = active?.outlets ?? [];
  const settingsOutlet = outlets.find((outlet) => outlet.id === outletId);
  /** Changes one device of the shared inventory (also seen in the topology). */
  const updateDevice = (id: string, patch: Partial<Device>) =>
    !readOnly && commit((p) => ({ ...p, devices: p.devices.map((device) => (device.id === id ? { ...device, ...patch } : device)) }));
  const removeFromPlan = (id: string) => {
    if (active && !readOnly) commit((p) => removeDeviceFromPlan(p, active.id, id));
  };
  const activeId = active?.id;
  // Another plan, or a new scale: the scale field shows the stored value again.
  useEffect(() => {
    if (activeId) setScaleDraft(String(pixelsPerMeter));
  }, [activeId, pixelsPerMeter]);
  const enclosedAreas = useMemo(() => (active ? findEnclosedAreas(walls, pixelsPerMeter) : []), [active, walls, pixelsPerMeter]);

  const updatePlan = (id: string, update: (plan: FloorPlan) => FloorPlan) =>
    !readOnly &&
    commit((p) => ({
      ...p,
      plans: p.plans.map((plan) => (plan.id === id ? update(plan) : plan)),
    }));

  const drawing = usePlanDrawing({ plan: active, walls, pixelsPerMeter, readOnly, updatePlan, say: setMessage });
  const { tool, switchTool } = drawing;
  const { createOnPlan, createPlan, importPlanJson, importBackground, deletePlan } = usePlanActions({
    project,
    active,
    commit,
    readOnly,
    drawing,
    updatePlan,
    onActivePlanChange,
    setMessage,
  });

  /** Escape: back to selection, with nothing selected. */
  const leaveTool = () => {
    switchTool("select");
    drawing.selectOnly(undefined);
    setSettingsId("");
    setOutletId("");
  };

  // Escape also closes the settings of the selected access point, camera or outlet.
  useEffect(() => {
    if (!settingsId && !outletId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || (event.target as HTMLElement | null)?.closest("input, select, textarea")) return;
      setSettingsId("");
      setOutletId("");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsId, outletId]);

  // Escape puts the drawing tool down. No dependency list: the listener is registered again
  // after each render, so it always calls the current leaveTool.
  useEffect(() => {
    if (tool === "select") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") leaveTool();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  /** Opens another floor, leaving any drawing in progress. */
  const openPlan = (planId: string) => {
    onActivePlanChange(planId);
    leaveTool();
  };

  return (
    <div className="special-workspace plan-workspace">
      {/* Outside the plan toolbar: the empty state's import button needs it too. */}
      <input
        ref={planJsonRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          void importPlanJson(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={imageRef}
        type="file"
        accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
        hidden
        onChange={(event) => {
          void importBackground(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      <aside className="space-sidebar plan-sidebar" hidden={!active}>
        {active && (
          <>
            {settingsOutlet && (
              <PlanOutletSettings
                key={settingsOutlet.id}
                outlet={settingsOutlet}
                readOnly={readOnly}
                update={(patch) => !readOnly && commit((p) => updateOutlet(p, active.id, settingsOutlet.id, patch))}
                onRemove={() => {
                  if (!readOnly) commit((p) => removeOutlet(p, active.id, settingsOutlet.id));
                  setOutletId("");
                }}
                onClose={() => setOutletId("")}
              />
            )}
            {settingsDevice && (
              <PlanDeviceSettings
                key={settingsDevice.id}
                device={settingsDevice}
                placed={!!placements[settingsDevice.id]}
                readOnly={readOnly}
                update={(patch) => updateDevice(settingsDevice.id, patch)}
                onRemove={() => removeFromPlan(settingsDevice.id)}
                onClose={() => setSettingsId("")}
              />
            )}
            <PlanRackInventory
              selectedId={settingsId}
              onSelect={(id) => setSettingsId((current) => (current === id ? "" : id))}
              racks={racks}
              accessPoints={accessPoints}
              cameras={cameras}
              onCreateCamera={() => createOnPlan("camera")}
              placements={placements}
              readOnly={readOnly}
              onCreateAccessPoint={() => createOnPlan("wifi")}
            />
            {/* Outlets are put from here, one click along a wall at a time, until + is pressed again. */}
            <PlanOutletList
              outlets={outlets}
              placing={tool === "outlet-power" ? "power" : tool === "outlet-network" ? "network" : undefined}
              readOnly={readOnly}
              selectedId={outletId}
              onPlace={(kind) => switchTool(tool === `outlet-${kind}` ? "select" : `outlet-${kind}`)}
              onSelect={(id) => {
                setSettingsId("");
                setOutletId((current) => (current === id ? "" : id));
              }}
            />
          </>
        )}
      </aside>
      <main className="space-main plan-main">
        {!active ? (
          <div className="space-empty-state">
            <span>
              <Layers3 size={28} />
            </span>
            <h2>{t("Aucun plan dans ce projet")}</h2>
            <p>{t("Importez un fond existant ou dessinez les murs de votre étage.")}</p>
            <button className="primary" disabled={readOnly} onClick={createPlan}>
              <Plus size={16} />
              {t("Créer le premier plan")}
            </button>
            <button className="secondary" disabled={readOnly} onClick={() => planJsonRef.current?.click()}>
              <FileJson size={16} />
              {t("Importer un plan JSON")}
            </button>
            {message && (
              <div className="space-message" role="alert">
                {message}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="space-heading plan-heading">
              <PlanPicker
                project={project}
                active={active}
                readOnly={readOnly}
                onCreate={createPlan}
                onOpen={openPlan}
                onChange={(patch) => updatePlan(active.id, (plan) => ({ ...plan, ...patch }))}
              />
              <PlanActions
                backgroundType={active.backgroundType}
                readOnly={readOnly}
                onImportPlan={() => planJsonRef.current?.click()}
                onImportBackground={() => imageRef.current?.click()}
                onRemoveBackground={() => updatePlan(active.id, removeBackground)}
                onDelete={() => deletePlan(active.id)}
              />
            </div>
            {message && (
              <div className="space-message" role="alert">
                {message}
              </div>
            )}
            <PlanToolbar
              tool={tool}
              onTool={switchTool}
              readOnly={readOnly}
              wallCount={walls.length}
              selectedWallCount={drawing.selectedWalls.size}
              onUndoWall={drawing.undoWall}
              onDeleteWalls={drawing.deleteSelectedWalls}
              calibrating={!!drawing.calibrationStart}
              drawing={!!drawing.wallStart}
              calibrationLength={drawing.calibrationLength}
              onCalibrationLength={drawing.setCalibrationLength}
              scaleDraft={scaleDraft}
              onScaleDraft={setScaleDraft}
              onScaleCommit={() => {
                const value = Number(scaleDraft);
                if (Number.isFinite(value) && value >= 1 && value <= 5000) updatePlan(active.id, (plan) => ({ ...plan, pixelsPerMeter: value }));
                else setScaleDraft(String(pixelsPerMeter));
              }}
              wallAngle={drawing.typedAngle}
              onWallAngle={drawing.setTypedAngle}
              wallLength={drawing.typedLength}
              onWallLength={drawing.setTypedLength}
              wallThickness={drawing.wallThicknessCm}
              onWallThickness={drawing.setWallThicknessCm}
              showDimensions={active.showDimensions}
              onShowDimensions={(showDimensions) => updatePlan(active.id, (plan) => ({ ...plan, showDimensions }))}
              cameraFields={cameraFields}
              onCameraFields={setCameraFields}
              coverageBand={coverageBand}
              onCoverageBand={setCoverageBand}
              sizeMeters={{ width: active.width / pixelsPerMeter, height: active.height / pixelsPerMeter }}
            />
            <PlanStage
              project={project}
              plan={active}
              walls={walls}
              placements={placements}
              pixelsPerMeter={pixelsPerMeter}
              enclosedAreas={enclosedAreas}
              devices={projectDevices}
              placeable={[...racks, ...accessPoints, ...cameras]}
              drawing={drawing}
              coverageBand={coverageBand}
              cameraFields={cameraFields}
              settingsId={settingsId}
              setSettingsId={(id) => {
                setSettingsId(id);
                if (id) setOutletId("");
              }}
              outletId={outletId}
              setOutletId={setOutletId}
              removeFromPlan={removeFromPlan}
              leaveTool={leaveTool}
              commit={commit}
              say={setMessage}
              readOnly={readOnly}
            />
            {coverageBand && (
              <WifiCoverageLegend
                band={coverageBand}
                announced={accessPoints.some((device) => !!device.wifiCoverageArea && !!placements[device.id])}
              />
            )}
            <div className="plan-footer">
              <span>
                <i />
                {active.building} · {active.name}
              </span>
              <span>
                {Object.keys(placements).length} {t("équipements placés")} · {outlets.length} {t(outlets.length === 1 ? "prise" : "prises")} ·{" "}
                {walls.length} {t("murs")} · {enclosedAreas.length} {t("pièces")}
              </span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

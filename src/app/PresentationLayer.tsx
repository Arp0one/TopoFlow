import { useState } from "react";
import { X } from "lucide-react";
import type { Project } from "../domain/model";
import type { TopologyLayer } from "../domain/physicalView";
import { Plan3DView } from "../features/plans/Plan3DView";
import { Rack3DView } from "../features/racks/Rack3DView";
import type { Selection } from "../features/topology/selection";
import { t } from "../i18n";
import type { Workspace } from "./exportActions";
import { PresentationCard } from "./PresentationCard";

const layers: [TopologyLayer, string][] = [
  ["logical", "Logique"],
  ["physical", "Physique"],
];

/** What presentation mode adds over the app: its buttons, the 3D views and the device card. */
export function PresentationLayer({
  presenting,
  project,
  workspace,
  activePlanId,
  activeRackId,
  selection,
  setSelection,
  layer,
  setLayer,
  onStop,
}: {
  presenting: boolean;
  project: Project;
  workspace: Workspace;
  activePlanId: string;
  activeRackId: string;
  selection: Selection;
  setSelection: (selection: Selection) => void;
  layer: TopologyLayer;
  setLayer: (layer: TopologyLayer) => void;
  onStop: () => void;
}) {
  // Baies and Plans are shown in 3D unless switched back to the flat view (kept between presentations).
  const [view3d, setView3d] = useState(true);
  if (!presenting) return null;

  const racks = project.devices.filter((device) => device.type === "rack");
  const plans = project.plans;
  const showsRacks = workspace === "racks" && racks.length > 0;
  const showsPlans = workspace === "plans" && plans.length > 0;
  const selectedDeviceId = selection.nodes[0] ?? "";
  const selectDevice = (id: string) => setSelection({ nodes: id ? [id] : [] });
  const presentedDevice = project.devices.find((item) => item.id === selection.nodes[0]);
  const switchTitle = showsRacks
    ? view3d
      ? t("Afficher les baies à plat")
      : t("Afficher les baies en 3D")
    : view3d
      ? t("Afficher les plans à plat")
      : t("Afficher les plans en 3D");

  const showLayer = (next: TopologyLayer) => {
    setLayer(next);
    setSelection({ nodes: [] });
  };

  return (
    <>
      <div className="presentation-actions">
        {workspace === "topology" && (
          <div className="mode-switch" role="group" aria-label={t("Vue du schéma")}>
            {layers.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={layer === value} onClick={() => showLayer(value)}>
                <span>{t(label)}</span>
              </button>
            ))}
          </div>
        )}
        {(showsRacks || showsPlans) && (
          <button
            type="button"
            className="presentation-exit"
            title={switchTitle}
            onClick={() => {
              setView3d((value) => !value);
              setSelection({ nodes: [] });
            }}
          >
            {view3d ? t("Vue 2D") : t("Vue 3D")}
          </button>
        )}
        <button type="button" className="presentation-exit" onClick={onStop}>
          <X size={15} aria-hidden="true" /> {t("Quitter la présentation")}
        </button>
      </div>
      {view3d && showsPlans && (
        <Plan3DView
          project={project}
          plans={plans}
          initialPlanId={plans.some((plan) => plan.id === activePlanId) ? activePlanId : plans[0].id}
          selectedDeviceId={selectedDeviceId}
          onSelectDevice={selectDevice}
        />
      )}
      {view3d && showsRacks && (
        <Rack3DView
          project={project}
          racks={racks}
          initialRackId={racks.some((rack) => rack.id === activeRackId) ? activeRackId : racks[0].id}
          selectedDeviceId={selectedDeviceId}
          onSelectDevice={selectDevice}
        />
      )}
      {presentedDevice && <PresentationCard project={project} device={presentedDevice} onClose={() => setSelection({ nodes: [] })} />}
    </>
  );
}

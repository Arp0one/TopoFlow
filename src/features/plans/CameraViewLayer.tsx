import type { FloorPlan, Project } from "../../domain/model";
import { planCameras } from "../../domain/cameraView";
import { t } from "../../i18n";

/** The fields of view of the plan's cameras, cut by the walls, as an SVG over the plan. */
export function CameraViewLayer({ project, plan }: { project: Project; plan: FloorPlan }) {
  const cameras = planCameras(project, plan);
  if (!cameras.length) return null;
  return (
    <svg
      className="plan-camera-fields"
      width={plan.width}
      height={plan.height}
      viewBox={`0 0 ${plan.width} ${plan.height}`}
      role="img"
      aria-label={t("Champs de vision des caméras")}
    >
      {cameras.map(({ device, polygon }) => (
        <polygon key={device.id} points={polygon.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ")} />
      ))}
    </svg>
  );
}

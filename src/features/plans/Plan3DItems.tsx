import type { ReactNode } from "react";
import { catalog } from "../../domain/catalog";
import type { PlanItem3D } from "../../domain/plan3d";
import type { Project } from "../../domain/model";
import { rackPlacement } from "../../domain/racks";

type Side = "top" | "front" | "back" | "left" | "right";

/**
 * A box standing on the floor plane: centred on (x, y) in plan pixels, `w` along its own x axis,
 * `d` along its y axis, `h` upwards, turned by `rotation` degrees. The floor is the x/y plane, up is +z.
 */
export function FloorBox({
  x,
  y,
  w,
  d,
  h,
  rotation = 0,
  className = "",
  faces = {},
}: {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  rotation?: number;
  className?: string;
  faces?: Partial<Record<Side, ReactNode>>;
}) {
  const face = (side: Side, width: number, height: number, transform: string) => (
    <div className={`plan3d-face plan3d-face-${side}`} style={{ width, height, marginLeft: -width / 2, marginTop: -height / 2, transform }}>
      {faces[side]}
    </div>
  );
  return (
    <div className={`plan3d-box ${className}`} style={{ left: x, top: y, transform: `rotateZ(${rotation}deg)` }}>
      {face("top", w, d, `translateZ(${h}px)`)}
      {face("front", w, h, `translate3d(0, ${d / 2}px, ${h / 2}px) rotateX(-90deg)`)}
      {face("back", w, h, `translate3d(0, ${-d / 2}px, ${h / 2}px) rotateZ(180deg) rotateX(-90deg)`)}
      {face("right", d, h, `translate3d(${w / 2}px, 0, ${h / 2}px) rotateZ(-90deg) rotateX(-90deg)`)}
      {face("left", d, h, `translate3d(${-w / 2}px, 0, ${h / 2}px) rotateZ(90deg) rotateX(-90deg)`)}
    </div>
  );
}

/** A rack at its real size, with its equipment drawn on the front. */
function Rack3D({ project, item, selected }: { project: Project; item: PlanItem3D; selected: boolean }) {
  const { device, x, y, width, depth, height } = item;
  const mounted = project.devices.flatMap((item) => {
    const placement = rackPlacement(project, item.id);
    return placement?.rackId === device.id ? [{ item, ...placement }] : [];
  });
  const capacity = device.rackUnits ?? 24;
  return (
    <div className="plan3d-item">
      <FloorBox
        className={`plan3d-rack ${selected ? "is-selected" : ""}`}
        x={x}
        y={y}
        w={width}
        d={depth}
        h={height}
        faces={{
          // The front (door) side is the bottom edge of the footprint, as on the 2D plan.
          front: (
            <span className="plan3d-rack-front">
              {mounted.map(({ item, start, height: units }) => (
                <i
                  key={item.id}
                  style={{
                    top: `${((capacity - (start + units - 1)) / capacity) * 100}%`,
                    height: `${(units / capacity) * 100}%`,
                    background: catalog[item.type].color,
                  }}
                />
              ))}
            </span>
          ),
        }}
      />
    </div>
  );
}

/** What stands on the floor for one device; other devices are the signs drawn over the scene. */
export function Plan3DItem({
  project,
  item,
  selected,
  pixelsPerMeter: ppm,
}: {
  project: Project;
  item: PlanItem3D;
  selected: boolean;
  pixelsPerMeter: number;
}) {
  const { device, x, y, width, depth, elevation } = item;
  if (device.type === "rack") return <Rack3D project={project} item={item} selected={selected} />;
  if (elevation > 0) {
    // Fixed on the ceiling or a wall: the device at its height, a plumb line down to its floor spot.
    const size = Math.max(24, 0.4 * ppm);
    return (
      <div className={`plan3d-item plan3d-mounted plan3d-mounted-${device.type}`}>
        <span className="plan3d-spot is-floor" style={{ left: x, top: y, width: size, height: size }} aria-hidden="true" />
        {[0, 90].map((turn) => (
          <span
            key={turn}
            className="plan3d-plumb"
            style={{ left: x, top: y, height: elevation, transform: `rotateZ(${turn}deg) rotateX(90deg)` }}
            aria-hidden="true"
          />
        ))}
        <span
          className={`plan3d-mount ${selected ? "is-selected" : ""}`}
          style={{ left: x, top: y, width: size, height: size, transform: `translate3d(-50%, -50%, ${elevation}px)` }}
          aria-hidden="true"
        />
      </div>
    );
  }
  return (
    <div className="plan3d-item">
      <span
        className={`plan3d-spot ${selected ? "is-selected" : ""}`}
        style={{ left: x, top: y, width: Math.min(width, depth), height: Math.min(width, depth) }}
        aria-hidden="true"
      />
    </div>
  );
}

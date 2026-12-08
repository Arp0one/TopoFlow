import { snapToWall } from "./mounting";
import { uid, type FloorPlan, type PlanOutlet, type Point, type Project } from "./model";

/**
 * Wall outlets on a floor plan: electrical sockets (on a UPS or not) and network RJ45 sockets.
 * They belong to the plan alone (`plan.outlets`), always fixed on the nearest wall (an outlet does
 * not stand in the air), and numbered in sequence across the project: P01, P02… for electrical ones, R01… for network ones.
 */
export type OutletKind = PlanOutlet["kind"];

/** The size of an outlet's mark on the plan, in plan pixels. */
export const OUTLET_SIZE = 26;

const PREFIX: Record<OutletKind, string> = { power: "P", network: "R" };

/** The next label of its kind across every plan of the project: P01 after the highest P number, R01 for the first network one. */
export function nextOutletLabel(project: Project, kind: OutletKind) {
  const pattern = new RegExp(`^${PREFIX[kind]}(\\d+)$`, "i");
  const highest = project.plans
    .flatMap((plan) => plan.outlets ?? [])
    .filter((outlet) => outlet.kind === kind)
    .reduce((max, outlet) => Math.max(max, Number(pattern.exec(outlet.label.trim())?.[1] ?? 0)), 0);
  return `${PREFIX[kind]}${String(highest + 1).padStart(2, "0")}`;
}

/**
 * Where an outlet goes when put at `point`: on the face of the nearest wall, however far, on the
 * side it was put, facing the room; undefined when the plan has no wall yet.
 */
function fixed(plan: FloorPlan, point: Point): Pick<PlanOutlet, "x" | "y" | "facing"> | undefined {
  // A mark of no size: its centre sits on the wall face, half of the symbol in the wall.
  const wall = snapToWall(plan, point, 0, Infinity);
  if (!wall) return undefined;
  return { x: Math.max(0, Math.min(plan.width, wall.centre.x)), y: Math.max(0, Math.min(plan.height, wall.centre.y)), facing: wall.facing };
}

const withOutlets = (project: Project, planId: string, change: (outlets: PlanOutlet[], plan: FloorPlan) => PlanOutlet[]): Project => ({
  ...project,
  plans: project.plans.map((plan) => (plan.id === planId ? { ...plan, outlets: change(plan.outlets ?? [], plan).slice(0, 2000) } : plan)),
});

/** Adds an outlet of `kind` on the wall nearest `point`, labelled with the next number; undefined when the plan has no wall. */
export function addOutlet(project: Project, planId: string, kind: OutletKind, point: Point): { project: Project; id: string } | undefined {
  const plan = project.plans.find((item) => item.id === planId);
  const place = plan && fixed(plan, point);
  if (!place) return undefined;
  const id = uid();
  const label = nextOutletLabel(project, kind);
  return { id, project: withOutlets(project, planId, (outlets) => [...outlets, { id, kind, label, count: 1, ...place }]) };
}

/** Moves an outlet to the wall nearest `point`. */
export const moveOutlet = (project: Project, planId: string, id: string, point: Point): Project =>
  withOutlets(project, planId, (outlets, plan) => {
    const place = fixed(plan, point);
    return place ? outlets.map((outlet) => (outlet.id === id ? { ...outlet, ...place } : outlet)) : outlets;
  });

export const updateOutlet = (project: Project, planId: string, id: string, patch: Partial<Omit<PlanOutlet, "id">>): Project =>
  withOutlets(project, planId, (outlets) =>
    outlets.map((outlet) => {
      if (outlet.id !== id) return outlet;
      const next = { ...outlet, ...patch };
      // Only an electrical socket can be on a UPS.
      if (next.kind !== "power") delete next.ups;
      return next;
    }),
  );

export const removeOutlet = (project: Project, planId: string, id: string): Project =>
  withOutlets(project, planId, (outlets) => outlets.filter((outlet) => outlet.id !== id));

import { describe, expect, it } from "vitest";
import { blankProject, floorPlanSchema, makeDevice } from "../../src/domain/model";
import { CAMERA_VIEW_DEFAULTS, cameraView, cameraViewPolygon, planCameras } from "../../src/domain/cameraView";

const plan = (walls: { x1: number; y1: number; x2: number; y2: number }[] = []) =>
  floorPlanSchema.parse({ id: "rdc", name: "RDC", building: "", width: 1000, height: 600, pixelsPerMeter: 50, walls });

const farthest = (origin: { x: number; y: number }, points: { x: number; y: number }[]) =>
  Math.max(...points.map((point) => Math.hypot(point.x - origin.x, point.y - origin.y)));

describe("camera fields of view", () => {
  it("applies the defaults and normalises the direction", () => {
    const camera = makeDevice("camera", "Cam");
    expect(cameraView(camera)).toEqual(CAMERA_VIEW_DEFAULTS);
    expect(cameraView({ ...camera, cameraDirection: -90 }).direction).toBe(270);
  });

  it("draws a closed sector of the range in open space", () => {
    const origin = { x: 500, y: 300 };
    const points = cameraViewPolygon(plan(), origin, { direction: 0, fov: 90, range: 4 });
    expect(points[0]).toEqual(origin);
    expect(farthest(origin, points)).toBeCloseTo(200, 5);
    // Facing right: nothing behind the camera.
    expect(Math.min(...points.map((point) => point.x))).toBeGreaterThanOrEqual(origin.x - 1e-6);
  });

  it("stops at the first wall", () => {
    const origin = { x: 500, y: 300 };
    const points = cameraViewPolygon(plan([{ x1: 600, y1: 0, x2: 600, y2: 600 }]), origin, { direction: 0, fov: 60, range: 10 });
    expect(Math.max(...points.map((point) => point.x))).toBeCloseTo(600, 5);
  });

  it("is a full circle at 360° and lists only placed cameras", () => {
    const origin = { x: 500, y: 300 };
    expect(cameraViewPolygon(plan(), origin, { direction: 0, fov: 360, range: 2 })[0]).not.toEqual(origin);
    const camera = makeDevice("camera", "Cam");
    const ap = makeDevice("wifi", "AP");
    const project = blankProject();
    const floor = { ...plan(), placements: { [camera.id]: { x: 100, y: 100 }, [ap.id]: { x: 200, y: 200 } } };
    const cameras = planCameras({ ...project, devices: [camera, ap] }, floor);
    expect(cameras.map((item) => item.device.id)).toEqual([camera.id]);
    expect(cameras[0].centre).toEqual({ x: 120, y: 120 });
  });
});

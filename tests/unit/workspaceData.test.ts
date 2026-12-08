import { beforeEach, describe, expect, it, vi } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";

const downloaded = vi.hoisted(() => vi.fn());
vi.mock("../../src/shared/lib/download", () => ({
  download: downloaded,
  fileName: (value: string) => value.replace(/[^a-z0-9_-]+/gi, "-"),
}));

import { downloadWorkspaceModule, importPlanModule, parseWorkspaceModule, workspaceModuleProject } from "../../src/features/workspace/workspaceData";

describe("workspace JSON exports", () => {
  beforeEach(() => downloaded.mockReset());

  it("exports and reimports one plan with its background, walls and associated rack contents only", async () => {
    const project = blankProject("campus");
    const rack = makeDevice("rack", "Rack-01");
    rack.rackUnits = 18;
    const switchDevice = makeDevice("switch", "SW-01");
    project.devices.push(rack, switchDevice);
    project.rackPlacements[switchDevice.id] = { rackId: rack.id, start: 1, height: 1 };
    project.view.positions[rack.id] = { x: 20, y: 30 };
    project.view.positions[switchDevice.id] = { x: 5, y: 10 };
    project.plans.push({
      id: "plan-one",
      name: "Salle serveur",
      building: "Bâtiment A",
      width: 800,
      height: 600,
      pixelsPerMeter: 64,
      showDimensions: true,
      backgroundType: "image",
      backgroundDataUrl: "data:image/png;base64,iVBORw0KGgo=",
      walls: [{ x1: 10, y1: 10, x2: 200, y2: 10, thicknessMeters: 0.12 }],
      placements: { [rack.id]: { x: 80, y: 90 } },
    });
    project.plans.push({
      id: "plan-two",
      name: "Autre étage",
      building: "Bâtiment A",
      width: 800,
      height: 600,
      pixelsPerMeter: 50,
      showDimensions: true,
      backgroundType: "none",
      walls: [],
      placements: {},
    });

    downloadWorkspaceModule(project, "plan", "plan-one");
    const blob = downloaded.mock.calls[0][0] as Blob;
    const payload = JSON.parse(await blob.text());
    const parsed = parseWorkspaceModule(payload, "plan");
    expect(parsed.data.plan.name).toBe("Salle serveur");
    expect(parsed.data.plan.backgroundDataUrl).toContain("iVBORw0KGgo=");
    expect(parsed.data.plan.walls).toHaveLength(1);
    expect(parsed.data.plan.placements).toEqual({ [rack.id]: { x: 80, y: 90 } });
    expect(parsed.data.devices.map((device) => device.id)).toEqual([rack.id, switchDevice.id]);
    expect(parsed.data).not.toHaveProperty("connections");

    const target = blankProject("restauration");
    const restored = importPlanModule(target, payload);
    expect(restored.project.plans).toHaveLength(1);
    expect(restored.project.plans[0]).toMatchObject({
      name: "Salle serveur",
      width: 800,
      height: 600,
      pixelsPerMeter: 64,
      backgroundDataUrl: "data:image/png;base64,iVBORw0KGgo=",
      walls: project.plans[0].walls,
    });
    expect(restored.project.devices.map((device) => device.name)).toEqual(["Rack-01", "SW-01"]);
    expect(restored.project.rackPlacements[restored.project.devices[1].id].rackId).toBe(restored.project.devices[0].id);
    expect(workspaceModuleProject(payload).plans[0].walls).toEqual(project.plans[0].walls);

    downloadWorkspaceModule(project, "racks", rack.id);
    const rackPackage = JSON.parse(await (downloaded.mock.calls[1][0] as Blob).text());
    const restoredRack = workspaceModuleProject(rackPackage);
    expect(restoredRack.devices.map((device) => device.name)).toEqual(["Rack-01", "SW-01"]);
    expect(restoredRack.plans).toEqual([]);
  });

  it("rejects corrupt JSON and exports for a different module", () => {
    expect(() => parseWorkspaceModule({ format: "topoflow-module", version: 5, module: "plan", projectName: "x", data: {} })).toThrow();
    expect(() => parseWorkspaceModule({ format: "topoflow-module", version: 1, module: "plan", projectName: "x", data: {} }, "racks")).toThrow(
      /module attendu/,
    );
  });
});

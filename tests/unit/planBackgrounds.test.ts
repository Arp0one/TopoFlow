import { describe, expect, it } from "vitest";
import { blankProject, parseProject, planBackgroundsSize, PLAN_BACKGROUNDS_MAX } from "../../src/domain/model";

const plan = (id: string, dataUrl: string) => ({
  id,
  name: id,
  building: "",
  width: 1600,
  height: 900,
  pixelsPerMeter: 50,
  showDimensions: true,
  backgroundType: "image",
  backgroundDataUrl: dataUrl,
  walls: [],
  placements: {},
});

describe("plan backgrounds size", () => {
  it("adds up every background and preview", () => {
    expect(planBackgroundsSize([{ backgroundDataUrl: "abc", backgroundPreviewDataUrl: "de" }, { backgroundDataUrl: undefined }])).toBe(5);
  });
  it("refuses a project whose backgrounds exceed the shared limit", () => {
    // Two backgrounds that are each valid on their own, the case the Plans workspace must now refuse.
    const half = "data:image/png;base64," + "A".repeat(PLAN_BACKGROUNDS_MAX / 2);
    const project = { ...blankProject(), plans: [plan("a", half), plan("b", half)] };
    expect(() => parseProject(JSON.parse(JSON.stringify(project)))).toThrow();
    expect(() => parseProject(JSON.parse(JSON.stringify({ ...project, plans: [plan("a", half)] })))).not.toThrow();
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseProject } from "../../src/domain/model";
import { projectNameError } from "../../src/domain/projectName";
import { physicalProjection } from "../../src/domain/physicalView";

const example = (name: string) => JSON.parse(readFileSync(new URL(`../../examples/${name}`, import.meta.url), "utf8"));

describe("demo projects", () => {
  it.each(["demo-en.json", "demo-fr.json"])("%s can be imported", (name) => {
    const project = parseProject(example(name));
    expect(project.devices.length).toBeGreaterThan(20);
    expect(project.plans.length).toBeGreaterThan(0);
    // The demos follow the rule of names typed by a user.
    expect(projectNameError(project.name)).toBeUndefined();
  });

  it.each(["demo-en.json", "demo-fr.json"])("%s documents a cable behind every wired link", (name) => {
    const view = physicalProjection(parseProject(example(name)));
    expect(view.connections.filter((cable) => cable.noCable)).toEqual([]);
  });

  it("offers the same project in both languages", () => {
    const english = parseProject(example("demo-en.json"));
    const french = parseProject(example("demo-fr.json"));
    expect(french.devices.map((device) => device.id)).toEqual(english.devices.map((device) => device.id));
    expect(french.connections).toHaveLength(english.connections.length);
  });
});

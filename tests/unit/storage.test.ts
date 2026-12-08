import { describe, expect, it } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { InvalidProjectError, repository, versionsToKeep } from "../../src/persistence/storage";

describe("saving a project", () => {
  it("refuses a project that could not be opened again", async () => {
    const project = blankProject("incoherent");
    // A device without a position on the diagram: the import checks reject it.
    project.devices.push(makeDevice("switch", "SW-01"));
    await expect(repository.save(project)).rejects.toBeInstanceOf(InvalidProjectError);
  });
});

describe("keeping versions", () => {
  const version = (at: string, size = 10) => ({ at, project: blankProject("p"), size });

  it("keeps twenty at most", () => {
    const kept = Array.from({ length: 30 }, (_, index) => version(`old-${index}`));
    expect(versionsToKeep(version("new"), kept)).toHaveLength(20);
  });

  it("drops the oldest when they weigh too much, never the latest", () => {
    const kept = [version("recent", 40_000_000), version("old", 40_000_000)];
    expect(versionsToKeep(version("new", 90_000_000), kept).map((item) => item.at)).toEqual(["new"]);
    expect(versionsToKeep(version("new", 1000), kept).map((item) => item.at)).toEqual(["new", "recent"]);
  });
});

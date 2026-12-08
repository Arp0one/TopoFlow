import { describe, it, expect } from "vitest";
import { projectNameError, PROJECT_NAME_MAX_LENGTH } from "../../src/domain/projectName";
import { blankProject, parseProject } from "../../src/domain/model";
describe("project identifiers", () => {
  it("accepts simple identifiers and the maximum length", () => {
    for (const name of ["Site_Paris-01", "x", "a".repeat(PROJECT_NAME_MAX_LENGTH), blankProject().name])
      expect(projectNameError(name)).toBeUndefined();
  });
  it("rejects whitespace, accents, punctuation and excessive length with specific errors", () => {
    expect(projectNameError("")).toBe("Saisissez un nom de projet.");
    expect(projectNameError("a".repeat(41))).toContain("40 caractères");
    for (const name of ["Site Paris", " Paris", "Paris ", "Paris\n", "a\tb", "Siège", "a/b", "a.b", "🌐", "a\u00a0b"])
      expect(projectNameError(name)).toContain("sans espaces");
  });
  it("keeps legacy project names readable without renaming them", () => {
    expect(parseProject(blankProject("Ancien projet · Siège Paris")).name).toBe("Ancien projet · Siège Paris");
  });
});

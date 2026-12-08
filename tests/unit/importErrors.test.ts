import { describe, expect, it } from "vitest";
import { describeImportError } from "../../src/app/importErrors";
import { blankProject, makeDevice, parseProject } from "../../src/domain/model";

const reject = (payload: unknown) => {
  try {
    parseProject(payload);
  } catch (err) {
    return describeImportError(err, payload);
  }
  throw Error("import accepté");
};

describe("import error messages", () => {
  it("explains the cause and reassures about the current project", () => {
    const syntax = (() => {
      try {
        JSON.parse("{");
      } catch (e) {
        return describeImportError(e, undefined);
      }
    })();
    expect(syntax).toMatch(/pas un JSON valide.*n’a pas été modifié/);
    expect(reject({ version: 2 })).toMatch(/version plus récente/);
    expect(reject({ hello: "world" })).toMatch(/pas un projet TopoFlow/);
  });
  it("points at the offending item or limit", () => {
    const p = blankProject("x");
    const d = makeDevice("server", "S1");
    p.devices.push(d);
    p.view.positions[d.id] = { x: 0, y: 0 };
    const broken = JSON.parse(JSON.stringify(p));
    broken.devices[0].type = "toaster";
    expect(reject(broken)).toMatch(/Donnée invalide : équipements n° 1 \(type\)/);
    const tooMany = JSON.parse(JSON.stringify(p));
    tooMany.containers = Array.from({ length: 101 }, (_, i) => ({ id: `z${i}`, name: "Z", color: "#667788", width: 300, height: 200 }));
    expect(reject(tooMany)).toMatch(/dépasse une limite : zones \(100 au maximum\)/);
  });
});

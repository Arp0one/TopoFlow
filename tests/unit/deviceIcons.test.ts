import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { deviceTypes } from "../../src/domain/model";
import { deviceIcons } from "../../src/shared/ui/deviceIcons";

describe("device pictograms", () => {
  it("has a different drawing for every device type", () => {
    const drawings = deviceTypes.map((type) => renderToStaticMarkup(createElement(deviceIcons[type])).replace(/class="[^"]*"/, ""));
    expect(new Set(drawings).size).toBe(deviceTypes.length);
  });

  // Exports draw the icon alone: without this its soft areas would come out black.
  it("carries its colour when rendered on its own, as in the exports", () => {
    for (const type of deviceTypes) {
      const markup = renderToStaticMarkup(createElement(deviceIcons[type], { color: "#123456" }));
      expect(markup).toContain('stroke="#123456"');
      expect(markup).toContain("color:#123456");
    }
  });
});

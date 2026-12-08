import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { en } from "../../src/i18n/en";

/**
 * The English translations (src/i18n/en.ts) are keyed by the French text. These checks keep
 * that file in step with the code: every t("…") has a translation, and every translation is
 * still used somewhere.
 */
const sourceFiles = (folder: string): string[] =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && full !== path.join("src", "i18n", "en.ts") ? [full] : [];
  });
const sources = sourceFiles("src").map((file) => ({ file, code: fs.readFileSync(file, "utf8") }));

/** True when the text is written in the code as a string, between quotes of any kind. */
const writtenInCode = (text: string) => {
  const escaped = JSON.stringify(text).slice(1, -1);
  // A one-word text may also be an object key: { Cuivre: … }.
  const objectKey = /^[\p{L}_][\p{L}\p{N}_]*$/u.test(text) ? new RegExp(`[{,\\s]${text}:`, "u") : undefined;
  return sources.some(
    ({ code }) =>
      [`"${escaped}"`, `'${text.replaceAll("'", "\\'")}'`, `\`${text}\``].some((quoted) => code.includes(quoted)) || (objectKey?.test(code) ?? false),
  );
};

describe("English translations", () => {
  it('translate every t("…") of the code', () => {
    const missing: string[] = [];
    for (const { file, code } of sources)
      for (const match of code.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g)) {
        const key = match[1].replace(/\\(.)/g, "$1");
        if (!(key in en)) missing.push(`${file}: ${key}`);
      }
    expect(missing).toEqual([]);
  });

  it("are all still used in the code", () => {
    // A key may be used through a variable (t(topic.title)): it is enough that the French text
    // appears somewhere in the code as a string.
    const unused = Object.keys(en).filter((key) => !writtenInCode(key));
    expect(unused).toEqual([]);
  });
});

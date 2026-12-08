import type { Project } from "../../domain/model";
/** Long enough for the browser's « where to save? » window, which may stay open: Firefox reads the file after it. */
const DOWNLOAD_LINK_LIFETIME_MS = 10 * 60 * 1000;

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_LINK_LIFETIME_MS);
}
/** A project as saved in a file, by the JSON export and by the project's own file. */
export const projectJson = (p: Project) => JSON.stringify(p, null, 2);
export const projectFileName = (p: Project) => `${fileName(p.name)}.topoflow.json`;
export function downloadProject(p: Project) {
  download(new Blob([projectJson(p)], { type: "application/json" }), projectFileName(p));
}
export const fileName = (s: string) => s.replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 100) || "topoflow";

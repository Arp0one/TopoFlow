import { ZodError } from "zod";
import { t } from "../i18n";

const sections: Record<string, string> = {
  devices: "équipements",
  connections: "connexions",
  physicalLinks: "liaisons physiques",
  containers: "zones",
  icons: "logos",
  plans: "plans",
  rackPlacements: "emplacements en baie",
  view: "vue",
};

/** Turns a rejected import into an actionable sentence; the current project is never touched by a failed import. */
export function describeImportError(err: unknown, payload: unknown): string {
  const unchanged = t("Votre projet actuel n’a pas été modifié.");
  if (err instanceof SyntaxError) return `${t("Ce fichier n’est pas un JSON valide.")} ${unchanged}`;
  const version = (payload as { version?: unknown } | null)?.version;
  if (typeof version === "number" && version > 1) return `${t("Ce projet a été créé par une version plus récente de TopoFlow.")} ${unchanged}`;
  if (err instanceof ZodError) {
    if (!payload || typeof payload !== "object" || version === undefined) return `${t("Ce fichier n’est pas un projet TopoFlow.")} ${unchanged}`;
    const issue = err.issues[0];
    const [section, index, ...field] = issue.path;
    const where = sections[String(section)] ? t(sections[String(section)]) : String(section ?? "");
    const item = typeof index === "number" ? ` n° ${index + 1}` : "";
    if (issue.code === "too_big" && typeof index !== "number")
      return `${t("Le projet dépasse une limite")} : ${where} (${issue.maximum} ${t("au maximum")}). ${unchanged}`;
    const detail = field.length ? ` (${field.join(" › ")})` : "";
    return `${t("Donnée invalide")} : ${where}${item}${detail}. ${unchanged}`;
  }
  const message = err instanceof Error ? err.message : t("Import impossible.");
  return `${t(message)} ${unchanged}`;
}

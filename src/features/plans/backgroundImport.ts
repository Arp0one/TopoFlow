import { PLAN_BACKGROUNDS_MAX, type FloorPlan } from "../../domain/model";
import { planImageDimensions } from "../../domain/floorPlanGeometry";
import { t } from "../../i18n";

/** Largest side of the preview rendered for a PDF background, in plan pixels. */
const PDF_PREVIEW_LIMIT = 1600;
/** Largest background file accepted. */
const PLAN_BACKGROUND_MAX_BYTES = 12 * 1024 * 1024;

/** A background file the user can fix (wrong format, too heavy…): its message is shown as is. */
export class PlanBackgroundError extends Error {}

const readDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new PlanBackgroundError(t("Impossible de lire le fichier.")));
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new PlanBackgroundError(t("Impossible de lire le fichier.")));
    reader.readAsDataURL(file);
  });

/**
 * Reads a PNG, JPG or PDF chosen as a floor plan background and returns the plan fields to set
 * (size, type, data URLs). The content is checked, not only the name; a PDF gets a raster
 * preview of its first page. `otherBackgrounds` is the size taken by the project's other plans:
 * past PLAN_BACKGROUNDS_MAX the project would no longer load, so the file is refused.
 */
export async function readPlanBackground(file: File, otherBackgrounds: number): Promise<Partial<FloorPlan>> {
  const extension = file.name.toLowerCase().split(".").pop();
  const pdf = file.type === "application/pdf" || extension === "pdf";
  const supportedImage = ["image/png", "image/jpeg"].includes(file.type) || ["png", "jpg", "jpeg"].includes(extension ?? "");
  if (!pdf && !supportedImage) throw new PlanBackgroundError(t("Format non pris en charge. Choisissez un fichier PNG, JPG ou PDF."));
  if (file.size > PLAN_BACKGROUND_MAX_BYTES) throw new PlanBackgroundError(t("Le plan doit peser moins de 12 Mo."));
  const fileDataUrl = await readDataUrl(file);
  const fileBytes = Uint8Array.from(atob(fileDataUrl.slice(fileDataUrl.indexOf(",") + 1)), (character) => character.charCodeAt(0));
  let dataUrl: string;
  let previewDataUrl: string | undefined;
  let width: number;
  let height: number;
  if (pdf) {
    dataUrl = fileDataUrl.replace(/^data:[^;]+/, "data:application/pdf");
    // pdf.js is heavy: loaded only for PDF backgrounds.
    const { renderPlanPdfPreview } = await import("./pdfPreview");
    const preview = await renderPlanPdfPreview(dataUrl, PDF_PREVIEW_LIMIT);
    previewDataUrl = preview.dataUrl;
    width = preview.width;
    height = preview.height;
  } else {
    const isPng = fileBytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => fileBytes[index] === value);
    const isJpeg = fileBytes[0] === 255 && fileBytes[1] === 216 && fileBytes[2] === 255;
    const detectedType = isPng ? "image/png" : isJpeg ? "image/jpeg" : undefined;
    if (!detectedType) throw new PlanBackgroundError(t("Le contenu du fichier ne correspond pas à un PNG ou JPEG valide."));
    const bitmap = await createImageBitmap(file);
    try {
      ({ width, height } = planImageDimensions(bitmap.width, bitmap.height));
    } finally {
      bitmap.close();
    }
    dataUrl = fileDataUrl.replace(/^data:[^;]+/, `data:${detectedType}`);
  }
  if (otherBackgrounds + dataUrl.length + (previewDataUrl?.length ?? 0) > PLAN_BACKGROUNDS_MAX)
    throw new PlanBackgroundError(
      t("Les fonds de plans de ce projet dépassent la taille autorisée. Utilisez un fichier plus léger ou retirez le fond d’un autre plan."),
    );
  return { width, height, backgroundType: pdf ? "pdf" : "image", backgroundDataUrl: dataUrl, backgroundPreviewDataUrl: previewDataUrl };
}

/** Messages of the PDF and image readers that tell the user what is wrong with the file. */
const knownFileErrors = [
  "Le contenu du fichier",
  "Le fichier PDF est invalide",
  "Le fichier sélectionné n’est pas un PDF valide",
  "Les dimensions de l’image sont invalides",
  "Le ratio de cette image",
  "Le navigateur ne peut pas afficher ce PDF",
];

/** What to tell the user when a background could not be read. */
export function planBackgroundErrorMessage(error: unknown) {
  if (error instanceof PlanBackgroundError) return error.message;
  const detail = error instanceof Error ? error.message : "";
  return knownFileErrors.some((prefix) => detail.startsWith(prefix))
    ? detail
    : t("Impossible de charger ce fond. Vérifiez que le fichier PNG, JPG ou PDF est valide et non endommagé.");
}

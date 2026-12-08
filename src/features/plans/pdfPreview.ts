import { getDocument } from "../../shared/lib/pdfjs";

type PlanBackgroundPreview = {
  dataUrl: string;
  width: number;
  height: number;
};

/** Rasterizes the first PDF page for a stable canvas preview while retaining the original PDF. */
export async function renderPlanPdfPreview(dataUrl: string, maxDimension = 1600): Promise<PlanBackgroundPreview> {
  const separator = dataUrl.indexOf(",");
  if (separator < 0) throw Error("Le fichier PDF est invalide.");
  const encoded = dataUrl.slice(separator + 1);
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") throw Error("Le fichier sélectionné n’est pas un PDF valide.");

  const pdf = await getDocument({ data: bytes }).promise;
  try {
    const page = await pdf.getPage(1);
    const natural = page.getViewport({ scale: 1 });
    const scale = maxDimension / Math.max(natural.width, natural.height);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) throw Error("Le navigateur ne peut pas afficher ce PDF.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    await pdf.destroy();
  }
}

import type { jsPDF } from "jspdf";

/**
 * Print resolution of the pictures placed in a PDF. 300 dots per inch is the usual print quality:
 * a sharper picture would not show on paper and would only make the file heavier.
 */
const PDF_IMAGE_DPI = 300;
const MILLIMETRES_PER_INCH = 25.4;

/**
 * Places a captured picture on the current PDF page, in millimetres.
 *
 * Two things keep the file small:
 * - the picture is first shrunk to PDF_IMAGE_DPI at the size it is printed. A diagram whose
 *   devices are far apart is captured very large, and most of those pixels would be wasted;
 * - it is stored compressed. jsPDF stores pictures uncompressed unless asked, which turned a
 *   32-megapixel capture into a PDF of about 100 MB.
 */
export function addPictureToPdf(pdf: jsPDF, picture: HTMLCanvasElement, x: number, y: number, width: number, height: number) {
  const printed = shrinkToPrintSize(picture, width, height);
  pdf.addImage(printed.toDataURL("image/png"), "PNG", x, y, width, height, undefined, "FAST");
}

/**
 * The picture at PDF_IMAGE_DPI for the given printed size in millimetres. A picture that is
 * already small enough is returned as it is (it is never enlarged).
 */
function shrinkToPrintSize(picture: HTMLCanvasElement, widthMm: number, heightMm: number) {
  const maxWidth = Math.ceil((widthMm / MILLIMETRES_PER_INCH) * PDF_IMAGE_DPI);
  const maxHeight = Math.ceil((heightMm / MILLIMETRES_PER_INCH) * PDF_IMAGE_DPI);
  if (picture.width <= maxWidth && picture.height <= maxHeight) return picture;
  const ratio = Math.min(maxWidth / picture.width, maxHeight / picture.height);
  const smaller = document.createElement("canvas");
  smaller.width = Math.max(1, Math.round(picture.width * ratio));
  smaller.height = Math.max(1, Math.round(picture.height * ratio));
  const context = smaller.getContext("2d");
  if (!context) throw Error("Export PDF impossible.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, smaller.width, smaller.height);
  return smaller;
}

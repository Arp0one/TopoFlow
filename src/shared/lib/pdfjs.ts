/** Single pdf.js entry point: configures the bundled worker once for every caller. */
import { GlobalWorkerOptions, getDocument as pdfjsGetDocument } from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = new URL("../../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;

/** The site's Content-Security-Policy forbids eval: pdf.js must not try it (public/.htaccess). */
export const getDocument = (source: { data: Uint8Array }) => pdfjsGetDocument({ ...source, isEvalSupported: false });

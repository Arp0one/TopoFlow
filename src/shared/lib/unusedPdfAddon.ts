/**
 * Stands in for html2canvas and canvg (see vite.config.ts). jsPDF loads them only for `doc.html()`
 * and `addSvgAsImage()`, which TopoFlow does not call.
 */
export default {};

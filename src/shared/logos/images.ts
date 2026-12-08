import DOMPurify from "dompurify";
import { uid, type CustomIcon } from "../../domain/model";
/** Rasterize imported assets once: exports stay portable and imported SVG never enters the DOM. */
/** Accepted logo files; WebP is no longer imported (logos saved earlier as WebP still display). */
const LOGO_TYPES = ["image/png", "image/jpeg", "image/svg+xml"];
export const LOGO_ACCEPT = "image/png,image/jpeg,image/svg+xml,.png,.jpg,.jpeg,.svg";
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

export async function importIcon(file: File): Promise<CustomIcon> {
  if (!LOGO_TYPES.includes(file.type)) throw Error("Format non accepté : choisissez une image PNG, SVG ou JPG.");
  if (file.size > LOGO_MAX_BYTES) throw Error("Logo trop lourd : 2 Mo maximum.");
  let blob: Blob = file;
  if (file.type === "image/svg+xml") {
    const clean = DOMPurify.sanitize(await file.text(), {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ["foreignObject", "script", "image", "use", "style", "animate", "set"],
      FORBID_ATTR: ["href", "xlink:href", "style"],
    });
    blob = new Blob([clean], { type: "image/svg+xml" });
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(Error("Image illisible."));
      i.src = url;
    });
    if (!image.width || !image.height) throw Error("Dimensions invalides.");
    const factor = Math.min(1, 256 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * factor));
    canvas.height = Math.max(1, Math.round(image.height * factor));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      id: uid(),
      name: file.name.replace(/\.[^.]+$/, ""),
      category: "Applications",
      dataUrl: canvas.toDataURL("image/png"),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

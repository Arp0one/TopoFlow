/**
 * A blob URL for an image stored as a data URL (plan backgrounds): large data URLs are slow to
 * decode in an img src. Revoke it with URL.revokeObjectURL once unused.
 */
export function createImageObjectUrl(dataUrl?: string) {
  if (!dataUrl) return undefined;
  const comma = dataUrl.indexOf(",");
  const mime = /^data:([^;]+)/.exec(dataUrl)?.[1];
  if (comma < 0 || !mime?.startsWith("image/")) return undefined;
  const bytes = Uint8Array.from(atob(dataUrl.slice(comma + 1)), (value) => value.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}

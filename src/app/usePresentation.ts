import { useCallback, useEffect, useState } from "react";

/**
 * Presentation mode: full screen when the browser allows it, read-only, with the editing panels
 * hidden. Escape or leaving full screen ends it. `onFrame` is called when the view should be
 * framed again (on start, and once the window has taken its full-screen size).
 */
export function usePresentation(onFrame: () => void) {
  const [presenting, setPresenting] = useState(false);
  const start = () => {
    setPresenting(true);
    onFrame();
    void document.documentElement.requestFullscreen?.().catch(() => {});
    window.setTimeout(onFrame, 350);
  };
  const stop = useCallback(() => {
    setPresenting(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);
  useEffect(() => {
    if (!presenting) return;
    // Leaving full screen (Escape in most browsers) ends the presentation; Escape also does without it.
    const onFullscreen = () => !document.fullscreenElement && setPresenting(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && stop();
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("keydown", onKey);
    };
  }, [presenting, stop]);
  return { presenting, start, stop };
}

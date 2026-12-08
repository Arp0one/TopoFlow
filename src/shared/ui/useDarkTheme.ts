import { useEffect, useState } from "react";

const isDark = () => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";

/** Follows the active theme (the `data-theme` attribute) for colours that cannot be CSS variables. */
export function useIsDarkTheme() {
  const [dark, setDark] = useState(isDark);
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

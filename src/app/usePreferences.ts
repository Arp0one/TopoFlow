import { useEffect, useState } from "react";
import type { ThemePreference } from "../shared/ui/HeaderPreferences";
import { readFlag, writeFlag } from "../shared/ui/useStoredFlag";

const systemDark = () => typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;

function readTheme(): ThemePreference {
  try {
    const stored = localStorage.getItem("topoflow-theme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* Storage may be unavailable. */
  }
  // First visit: start from the system scheme; the user's choice is then remembered.
  return systemDark() ? "dark" : "light";
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemePreference>(readTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeFlag("topoflow-theme", theme);
  }, [theme]);
  return [theme, setTheme] as const;
}

/**
 * A value kept for the browser tab only (sessionStorage): it survives a reload, not a new tab.
 * Used for the open workspace, floor plan and rack, so reloading the page keeps the same view.
 */
export function useSessionValue<T extends string>(key: string, fallback: T, accept: (value: string) => boolean = () => true) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = sessionStorage.getItem(key);
      return stored !== null && accept(stored) ? (stored as T) : fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      /* Storage may be unavailable. */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function useReadMode() {
  const [readOnly, setReadOnly] = useState(() => readFlag("topoflow-mode", "read"));
  const toggle = () => {
    const next = !readOnly;
    setReadOnly(next);
    writeFlag("topoflow-mode", next ? "read" : "edit");
  };
  return [readOnly, toggle] as const;
}

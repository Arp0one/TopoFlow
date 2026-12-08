import { useState } from "react";

/**
 * Per-browser UI preferences in localStorage. Storage may be unavailable (private browsing),
 * so reads and writes never throw: the preference then only lasts for the visit.
 */
export function readFlag(key: string, value: string) {
  try {
    return localStorage.getItem(key) === value;
  } catch {
    return false;
  }
}

export function writeFlag(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the preference only lasts for this visit.
  }
}

/** A remembered on/off UI preference (a folded panel…), false by default. */
export function useStoredFlag(key: string) {
  const [on, setOn] = useState(() => readFlag(key, "1"));
  const toggle = () => {
    setOn(!on);
    writeFlag(key, on ? "0" : "1");
  };
  return [on, toggle] as const;
}

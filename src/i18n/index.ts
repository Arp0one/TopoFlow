import { useSyncExternalStore } from "react";
import { en } from "./en";
export type Language = "fr" | "en";
/** First visit: the browser's first French or English preference; English for any other language. */
function browserLanguage(): Language {
  // Outside a browser (unit tests, Node) keep the French source strings.
  if (typeof window === "undefined") return "fr";
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of preferred) {
    const base = tag?.toLowerCase().split("-")[0];
    if (base === "fr" || base === "en") return base;
  }
  return "en";
}
let language: Language = "fr";
try {
  const stored = localStorage.getItem("topoflow-language");
  language = stored === "fr" || stored === "en" ? stored : browserLanguage();
} catch {
  language = browserLanguage();
}
const listeners = new Set<() => void>();
export function setLanguage(next: Language) {
  language = next;
  document.documentElement.lang = next;
  try {
    localStorage.setItem("topoflow-language", next);
  } catch {
    /* Session-only preference. */
  }
  listeners.forEach((listener) => listener());
}
/** Back to the browser's language, as on a first visit (after the stored choice is erased). */
export function resetLanguage() {
  language = browserLanguage();
  document.documentElement.lang = language;
  listeners.forEach((listener) => listener());
}
if (typeof document !== "undefined") document.documentElement.lang = language;
export function useLanguage() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => language,
  );
}
export function t(message: string): string {
  return language === "en" ? (en[message] ?? message) : message;
}

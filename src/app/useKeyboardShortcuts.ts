import { useEffect, useRef } from "react";

/** Time for a field left by Ctrl / ⌘ S to hand its value to the project. */
const FIELD_COMMIT_MS = 50;

/**
 * Global editor shortcuts; ignored while typing in a field or inside a dialog, except Ctrl / ⌘ S,
 * which must work everywhere: otherwise the browser's own « Save page » opens instead.
 */
export function useKeyboardShortcuts(actions: {
  undo: () => void;
  redo: () => void;
  duplicate: () => void;
  save: () => unknown;
  remove: () => void;
  clearSelection: () => void;
}) {
  const { undo, redo, duplicate, save, remove, clearSelection } = actions;
  const latestSave = useRef(save);
  latestSave.current = save;
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const field = target.closest<HTMLElement>("input,textarea,select,[contenteditable]");
        if (!field) {
          void latestSave.current();
          return;
        }
        // A field commits its value when it is left: save what was just typed.
        field.blur();
        setTimeout(() => void latestSave.current(), FIELD_COMMIT_MS);
        return;
      }
      if (target.closest("input,textarea,select,[contenteditable],dialog")) return;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicate();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove();
      } else if (e.key === "Escape") clearSelection();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [undo, redo, duplicate, remove, clearSelection]);
}

/** Ctrl / ⌘ K opens quick search, even from a field: it is not an editing shortcut. */
export function useSearchShortcut(openSearch: () => void) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [openSearch]);
}

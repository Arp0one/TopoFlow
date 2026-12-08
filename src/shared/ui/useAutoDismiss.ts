import { useCallback, useEffect, useRef } from "react";

/** How long a notification stays on screen. */
const DISMISS_AFTER = { info: 5000, error: 8000 } as const;

/**
 * Auto-dismiss for notifications that keep their close button: the countdown starts when
 * `resetKey` changes (a repeated identical message restarts it instead of stacking), and pauses
 * while the pointer is over the notification or keyboard focus is inside it.
 */
export function useAutoDismiss(active: boolean, kind: keyof typeof DISMISS_AFTER, resetKey: unknown, onDismiss: () => void) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  const timer = useRef<number | undefined>(undefined);
  const remaining = useRef(0);
  const startedAt = useRef(0);
  const hovered = useRef(false);
  const focused = useRef(false);

  const stop = () => {
    if (timer.current === undefined) return;
    window.clearTimeout(timer.current);
    timer.current = undefined;
    remaining.current -= Date.now() - startedAt.current;
  };
  const run = useCallback(() => {
    if (timer.current !== undefined || hovered.current || focused.current) return;
    startedAt.current = Date.now();
    timer.current = window.setTimeout(
      () => {
        timer.current = undefined;
        dismiss.current();
      },
      Math.max(0, remaining.current),
    );
  }, []);

  useEffect(() => {
    if (!active) return;
    remaining.current = DISMISS_AFTER[kind];
    hovered.current = false;
    focused.current = false;
    run();
    return () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [active, kind, resetKey, run]);

  return {
    onMouseEnter: () => {
      hovered.current = true;
      stop();
    },
    onMouseLeave: () => {
      hovered.current = false;
      run();
    },
    onFocus: () => {
      focused.current = true;
      stop();
    },
    onBlur: (event: React.FocusEvent<HTMLElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node)) return;
      focused.current = false;
      run();
    },
  };
}

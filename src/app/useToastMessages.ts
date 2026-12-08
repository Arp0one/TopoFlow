import { useCallback, useState } from "react";

/**
 * The messages shown in the toast. Every message bumps `version`, so an identical one restarts
 * the countdown. Errors are kept by `useProject`, which also reports its own.
 */
export function useToastMessages(setProjectError: (message: string) => void) {
  const [version, setVersion] = useState(0);
  const [notice, setNoticeText] = useState("");
  const setError = useCallback(
    (message: string) => {
      setProjectError(message);
      if (message) setVersion((value) => value + 1);
    },
    [setProjectError],
  );
  const setNotice = useCallback((message: string) => {
    setNoticeText(message);
    if (message) setVersion((value) => value + 1);
  }, []);
  return { notice, version, setError, setNotice };
}

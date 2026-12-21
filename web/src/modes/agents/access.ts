import { useEffect, useRef, useState } from "react";
import { probe } from "./api";

export function useAccess(onLoss: () => void) {
  const [online, setOnline] = useState(false);
  const [restored, setRestored] = useState(false);
  const loss = useRef(onLoss);
  loss.current = onLoss;
  const check = useRef<(fresh?: boolean) => Promise<boolean>>(
    async () => false,
  );
  useEffect(() => {
    let current: AbortController | undefined,
      checking: Promise<boolean> | undefined;
    let lost = false;
    function unavailable() {
      current?.abort();
      current = undefined;
      checking = undefined;
      lost = true;
      setOnline(false);
      loss.current();
    }
    function refresh(fresh = false): Promise<boolean> {
      if (checking && !fresh) return checking;
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const timeout = window.setTimeout(() => controller.abort(), 4000);
      checking = probe(controller.signal)
        .catch(() => false)
        .then((ok) => {
          if (current !== controller) return false;
          checking = undefined;
          current = undefined;
          if (!ok || controller.signal.aborted) {
            unavailable();
            return false;
          }
          setOnline(true);
          if (lost) setRestored(true);
          return true;
        })
        .finally(() => window.clearTimeout(timeout));
      return checking;
    }
    check.current = refresh;
    const visible = () => {
      if (!document.hidden) void refresh();
    };
    const recovery = () => {
      void refresh();
    };
    void refresh();
    window.addEventListener("focus", visible);
    window.addEventListener("online", recovery);
    window.addEventListener("offline", unavailable);
    document.addEventListener("visibilitychange", visible);
    const interval = window.setInterval(visible, 15000);
    return () => {
      current?.abort();
      current = undefined;
      window.clearInterval(interval);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", recovery);
      window.removeEventListener("offline", unavailable);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  return { online, restored, check };
}

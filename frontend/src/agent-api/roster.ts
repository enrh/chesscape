import source from "../../../docs/design/agents.json";
import { useEffect, useRef, useState } from "react";

export const profiles = source.agents;
export type Profile = (typeof profiles)[number];
export type Availability = "checking" | "available" | "unavailable";
const publicFields = ["id", "name", "elo", "intro", "about"] as const;

export function compatible(data: unknown): boolean {
  return (
    Array.isArray(data) &&
    data.length === profiles.length &&
    profiles.every((profile, i) => {
      const item = data[i];
      return (
        item !== null &&
        typeof item === "object" &&
        Object.keys(item).length === publicFields.length &&
        publicFields.every((key) => item[key] === profile[key])
      );
    })
  );
}

export function useRosterAvailability(onUnavailable?: () => void) {
  const [availability, setAvailability] = useState<Availability>("checking");
  const outage = useRef(onUnavailable);
  outage.current = onUnavailable;
  const probe = useRef<() => void>(() => {});
  useEffect(() => {
    let active: AbortController | undefined;
    let timer: number | undefined;
    function cancel() {
      window.clearTimeout(timer);
      active?.abort();
      active = undefined;
    }
    function unavailable() {
      cancel();
      outage.current?.();
      setAvailability("unavailable");
    }
    async function check() {
      cancel();
      if (!navigator.onLine) return unavailable();
      const request = new AbortController();
      active = request;
      timer = window.setTimeout(unavailable, 5000);
      try {
        const response = await fetch("./api/agents", {
          cache: "no-store",
          redirect: "error",
          signal: request.signal,
        });
        const ok =
          response.status === 200 &&
          !response.redirected &&
          response.headers
            .get("Content-Type")
            ?.split(";")[0]
            .trim()
            .toLowerCase() === "application/json" &&
          compatible(await response.json());
        if (active === request) {
          if (ok) setAvailability("available");
          else unavailable();
        }
      } catch {
        if (active === request) unavailable();
      } finally {
        if (active === request) cancel();
      }
    }
    const visible = () => {
      if (!document.hidden) void check();
    };
    probe.current = check;
    void check();
    const interval = window.setInterval(visible, 30000);
    window.addEventListener("offline", unavailable);
    window.addEventListener("online", check);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", visible);
    return () => {
      cancel();
      probe.current = () => {};
      window.clearInterval(interval);
      window.removeEventListener("offline", unavailable);
      window.removeEventListener("online", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  return { availability, recheck: () => probe.current() };
}

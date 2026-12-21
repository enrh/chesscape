export async function ready(signal: AbortSignal): Promise<boolean> {
  const request = new AbortController();
  const cancel = () => request.abort();
  if (signal.aborted) return false;
  signal.addEventListener("abort", cancel, { once: true });
  const timeout = setTimeout(cancel, 3000);
  try {
    const response = await fetch("./ready", {
      method: "GET",
      cache: "no-store",
      redirect: "error",
      signal: request.signal,
    });
    return !request.signal.aborted && !response.redirected && response.status === 204;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
  }
}

export type Availability = "unknown" | "unavailable" | "available";

export function watchReadiness(signal: AbortSignal, changed: (state: Availability) => void) {
  let pending: AbortController | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;
  let current: Availability | undefined;

  function publish(state: Availability) {
    if (!signal.aborted && current !== state) {
      current = state;
      changed(state);
    }
  }

  function cancel() {
    pending?.abort();
    pending = undefined;
  }

  function unavailable() {
    cancel();
    publish("unavailable");
  }

  async function probe() {
    cancel();
    if (signal.aborted || document.hidden) return;
    if (!navigator.onLine) return unavailable();
    const request = new AbortController();
    pending = request;
    const available = await ready(request.signal);
    if (pending === request && !document.hidden) {
      publish(available ? "available" : "unavailable");
    }
  }

  function stop() {
    clearInterval(interval);
    cancel();
  }

  function visibility() {
    stop();
    if (!document.hidden && !signal.aborted) {
      void probe();
      interval = setInterval(probe, 15000);
    }
  }

  window.addEventListener("focus", probe, { signal });
  window.addEventListener("online", probe, { signal });
  window.addEventListener("offline", unavailable, { signal });
  document.addEventListener("visibilitychange", visibility, { signal });
  signal.addEventListener("abort", stop, { once: true });
  publish("unknown");
  visibility();
  return {
    unavailable,
    recheck() {
      publish("unknown");
      void probe();
    },
  };
}

export interface ModeContext {
  board: HTMLElement;
  panel: HTMLElement;
  signal: AbortSignal;
  store: ActivityStore;
}
export interface ActivityStore {
  observe(change: () => void, signal: AbortSignal): void;
  read(): unknown;
  write(value: unknown): void;
  clear(): void;
}
export function scopedStore(
  base: string,
  mode: string,
  warn: () => void,
  access = () => window.localStorage,
): ActivityStore {
  const key = "chesscape:" + base + ":" + mode;
  let raw: string | null | undefined;
  let value: unknown;
  return {
    observe(change, signal) {
      window.addEventListener("storage", (event) => {
        if (event.key === key || event.key === null) change();
      }, { signal });
    },
    read() {
      try {
        const latest = access().getItem(key);
        if (latest !== raw) {
          raw = latest;
          value = undefined;
          const record = JSON.parse(latest || "null");
          if (record?.version === 1) value = record.value;
        }
      } catch {
        /* Retain local changes when storage is unavailable. */
      }
      return value;
    },
    write(next) {
      this.read();
      value = next;
      try {
        const serialized = JSON.stringify({ version: 1, value });
        access().setItem(key, serialized);
        raw = serialized;
      } catch {
        warn();
      }
    },
    clear() {
      this.read();
      value = undefined;
      try {
        access().removeItem(key);
        raw = null;
      } catch {
        warn();
      }
    },
  };
}

const memory = new Map<string, string | undefined>();
// A failed write or clear masks only that key until persistence succeeds.
const overrides = new Set<string>();
let unavailable = false;
const listeners = new Set<() => void>();
export const storageFailed = () => unavailable;
export function observeStorage(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function failed() {
  if (!unavailable) {
    unavailable = true;
    queueMicrotask(() => listeners.forEach((fn) => fn()));
  }
}
function keyFor(key: string) {
  return "chesscape:" + new URL(".", location.href).pathname + ":" + key;
}
export function readRecord<T>(
  key: string,
  validate: (value: unknown) => boolean,
  defaults: T,
): T {
  const id = keyFor(key);
  let raw = memory.get(id);
  if (!overrides.has(id)) {
    try {
      raw = localStorage.getItem(id) ?? undefined;
      memory.set(id, raw);
    } catch {
      failed();
    }
  }
  if (raw) {
    try {
      const record = JSON.parse(raw);
      if (record.version === 1 && validate(record.value)) return record.value;
    } catch {
      /* Invalid records affect only this mode. */
    }
  }
  return defaults;
}
export function writeRecord<T>(key: string, value: T) {
  const id = keyFor(key),
    raw = JSON.stringify({ version: 1, value });
  memory.set(id, raw);
  try {
    localStorage.setItem(id, raw);
    overrides.delete(id);
  } catch {
    overrides.add(id);
    failed();
  }
}
export function clearRecord(key: string) {
  const id = keyFor(key);
  memory.set(id, undefined);
  try {
    localStorage.removeItem(id);
    overrides.delete(id);
  } catch {
    overrides.add(id);
    failed();
  }
}

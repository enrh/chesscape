export function storageKey(mode: string) {
  return "chesscape:" + new URL(".", document.baseURI).pathname + ":" + mode;
}
export function readRecord<T>(mode: string, validate: (value: unknown) => T) {
  try {
    const raw = localStorage.getItem(storageKey(mode));
    try {
      return {
        record: raw === null ? null : validate(JSON.parse(raw)),
        error: "",
      };
    } catch {
      return {
        record: null,
        error:
          "Saved activity could not be read. Clear saved activity to start again.",
      };
    }
  } catch {
    return {
      record: null,
      error: "Storage is unavailable. This activity is temporary.",
    };
  }
}

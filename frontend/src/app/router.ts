export const names = {
  open: "Open Board",
  vision: "Vision",
  puzzles: "Puzzles",
  agents: "Agents",
};
export type Mode = keyof typeof names;
export function resolveMode(hash: string, saved: unknown): Mode {
  for (const id of [hash.slice(1), saved])
    if (typeof id === "string" && Object.hasOwn(names, id)) return id as Mode;
  return "open";
}
export function lifecycle() {
  let current: AbortController | undefined;
  return {
    enter() {
      current?.abort();
      current = new AbortController();
      return current.signal;
    },
    exit() {
      current?.abort();
    },
  };
}

import "./mockups.css";
import "./screen.css";
import { icon } from "./icons";
import { scopedStore, type ModeContext } from "./context";
import { names, resolveMode, lifecycle } from "./router";
const modules = import.meta.glob<{ mount: (ctx: ModeContext) => void }>(
  "../modes/*/index.ts",
);
const nav = document.querySelector("nav")!,
  layout = document.querySelector<HTMLElement>(".layout")!;
const warning = document.createElement("p");
warning.role = "status";
warning.className = "storage-warning";
const base = new URL(".", location.href).pathname;
const stores = new Map<string, ReturnType<typeof scopedStore>>();
function store(mode: string) {
  if (!stores.has(mode))
    stores.set(
      mode,
      scopedStore(base, mode, () => {
        warning.textContent =
          "Browser storage unavailable. Changes are kept for this visit.";
      }),
    );
  return stores.get(mode)!;
}
for (const [id, title] of Object.entries(names))
  nav.insertAdjacentHTML(
    "beforeend",
    `<a href="#${id}">${icon(id)}${title}</a>`,
  );
const cycle = lifecycle();
async function route() {
  const mode = resolveMode(location.hash, history.state?.mode ?? store("last").read()),
    signal = cycle.enter();
  history.replaceState({ ...history.state, mode }, "");
  store("last").write(mode);
  for (const a of nav.querySelectorAll("a"))
    if (a.hash === "#" + mode) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  document.querySelector("h1")!.textContent = names[mode];
  document.title = names[mode] + " · Chesscape";
  const board = document.createElement("div"),
    panel = document.createElement("aside");
  panel.className = "panel";
  layout.className = "layout";
  layout.replaceChildren(board, panel);
  const ctx = { board, panel, signal, store: store(mode) };
  const entry = modules[`../modes/${mode}/index.ts`];
  const mount = entry ? (await entry()).mount : undefined;
  if (signal.aborted) return;
  mount?.(ctx);
  const showWarning = () => {
    if (warning.textContent && !panel.contains(warning)) panel.append(warning);
  };
  showWarning();
  const observer = new MutationObserver(showWarning);
  observer.observe(panel, { childList: true, subtree: true });
  observer.observe(warning, { childList: true });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
}
addEventListener("hashchange", route);
addEventListener("pagehide", cycle.exit);
addEventListener("pageshow", (event) => {
  if (event.persisted) void route();
});
void route();

if (import.meta.env.PROD && window.isSecureContext && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // A failed install leaves the current online session usable.
  });
}

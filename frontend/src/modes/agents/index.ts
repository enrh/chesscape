import type { ModeContext } from "../../app/context";
import { action } from "../../app/controls";
import { watchReadiness, type Availability } from "../../agents/ready";
import { renderRoster, agents, type Agent } from "./roster";
import { play, fresh, restore } from "./game";
export { renderRoster, agents } from "./roster";

export function mount(ctx: ModeContext) {
  const read = () => (ctx.store.read() ?? {}) as Record<string, unknown>;
  const fingerprint = (record: Record<string, unknown>) =>
    JSON.stringify([record.gameRevision, record.game]);
  const initial = read();
  let revision = fingerprint(initial);
  let saved = restore(initial.game);
  function current() {
    if (ctx.signal.aborted) return false;
    const record = read();
    const latest = fingerprint(record);
    if (latest === revision) return true;
    revision = latest;
    saved = restore(record.game);
    browse();
    return false;
  }
  ctx.store.observe(current, ctx.signal);
  let state: Availability = "unknown";
  let roster: ReturnType<typeof renderRoster> | undefined;
  let view: AbortController | undefined;
  let confirmation: HTMLDialogElement | undefined;
  function dismiss() {
    confirmation?.close();
    confirmation?.remove();
    confirmation = undefined;
  }
  function stop() {
    dismiss();
    view?.abort();
    view = undefined;
    ctx.panel.onclick = null;
  }
  ctx.signal.addEventListener("abort", stop, { once: true });
  function save() {
    const record = {
      ...read(),
      game: { ...saved },
      gameRevision: Array.from(crypto.getRandomValues(new Uint32Array(4))),
    };
    revision = fingerprint(record);
    ctx.store.write(record);
  }
  function start(agent: Agent, reset = false) {
    if (!current()) return;
    if (!saved) return replace(agent, reset);
    const dialog = (confirmation = document.createElement("dialog"));
    const opponent = agents.find((a) => a.id === saved!.opponent)!;
    dialog.className = "agent-confirm";
    dialog.setAttribute("aria-labelledby", "replace-heading");
    dialog.innerHTML = `<section class="panel"><h3>New game</h3>
      <h2 id="replace-heading">Replace your current game?</h2>
      <p>Starting over will erase your saved game against ${opponent.name}.</p>
      <div class="actions"><button class="button primary" data-action="replace">Replace and play</button>
      <button class="button" data-action="cancel" autofocus>Cancel</button></div></section>`;
    dialog.addEventListener("cancel", dismiss, { once: true });
    dialog.onclick = (event) => {
      const button = (event.target as Element).closest("button");
      if (button?.dataset.action === "replace") replace(agent, reset);
      else if (button?.dataset.action === "cancel") dismiss();
    };
    ctx.panel.parentElement!.append(dialog);
    dialog.showModal();
  }
  function replace(agent: Agent, reset: boolean) {
    if (!current()) return;
    stop();
    saved =
      reset && saved
        ? { ...saved, moves: [], observation: "" }
        : fresh(agent.id);
    save();
    enter();
  }
  function enter() {
    if (!current()) return;
    if (state !== "available" || !saved) return;
    roster?.leave();
    roster = undefined;
    view = new AbortController();
    play({ ...ctx, signal: view.signal }, saved, save, {
      current,
      roster: browse,
      reset: () =>
        start(
          agents.find((a) => a.id === saved!.opponent)!,
          true,
        ),
      clear() {
        saved = undefined;
        ctx.store.clear();
        revision = fingerprint(read());
        browse();
      },
      lost() {
        readiness.unavailable();
      },
      probe() {
        readiness.recheck();
      },
    });
  }
  function actions() {
    if (!roster) return;
    roster.setAvailability(state);
    roster.actions.replaceChildren();
    if (state !== "available") return;
    const opponent = agents.find((agent) => agent.id === saved?.opponent);
    roster.actions.innerHTML =
      (opponent
        ? action("Resume against " + opponent.name, "resume", "arrow")
        : "") +
      action("Play against " + roster.selected.name, "start", "arrow");
    roster.actions.firstElementChild?.classList.add("primary");
    roster.actions.onclick = (e) => {
      const button = (e.target as Element).closest("button");
      if (button?.dataset.action === "resume") enter();
      if (button?.dataset.action === "start" && roster) start(roster.selected);
    };
  }
  function browse() {
    stop();
    roster ??= renderRoster(ctx, actions);
    actions();
  }
  const readiness = watchReadiness(ctx.signal, (next) => {
    state = next;
    browse();
  });
}

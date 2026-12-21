import type { ModeContext } from "../../app/context";
import { icon } from "../../app/icons";
import { action, toggle } from "../../app/controls";
import { classify } from "../../app/evaluation";
import { Board, pieceNames } from "../../board";
import { apply, replay, START } from "../../rules";
import {
  requestTurn,
  observation,
  Interrupted,
  Unavailable,
  type ToolEvent,
} from "../../agents/turn";
import { agents } from "./roster";

export const fresh = (opponent: string) => ({
  opponent,
  color: "white",
  moves: [] as string[],
  observation: "",
  commentary: true,
  activity: true,
  evaluation: false,
  coordinates: true,
  orientation: "white" as "white" | "black",
});
type Game = ReturnType<typeof fresh>;
export function restore(value: unknown): Game | undefined {
  const v = value as Partial<Game> | undefined;
  const agent = agents.find((a) => a.id === v?.opponent);
  if (!agent || !v || !Array.isArray(v.moves)) return;
  try {
    replay(START, v.moves);
  } catch {
    return;
  }
  const game = fresh(agent.id);
  game.moves = [...v.moves];
  if (observation(v.observation)) game.observation = v.observation;
  for (const key of [
    "activity",
    "commentary",
    "coordinates",
    "evaluation",
  ] as const)
    if (typeof v[key] === "boolean") game[key] = v[key];
  if (v.orientation === "black") game.orientation = "black";
  return game;
}

type Actions = Record<
  "roster" | "reset" | "clear" | "lost" | "probe",
  () => void
> & { current(): boolean };
export function play(
  ctx: ModeContext,
  game: Game,
  save: () => void,
  actions: Actions,
  evaluate = classify,
) {
  const agent = agents.find((a) => a.id === game.opponent)!;
  const route = location.hash;
  let position = replay(START, game.moves),
    selected = "",
    promotions: string[] = [];
  let turn: AbortController | undefined,
    evaluation: AbortController | undefined,
    quality = "";
  let events: ToolEvent[] = [];
  const toolLabels = {
    legal_moves: {
      started: "Checking legal moves",
      complete: "Checked legal moves",
    },
    stockfish: {
      started: "Evaluating with Stockfish",
      complete: "Evaluated position with Stockfish",
    },
  };
  function activity(event: ToolEvent) {
    const start = events.findIndex(
      (e) => e.tool === event.tool && e.status === "started",
    );
    if (event.status === "complete" && start >= 0) events[start] = event;
    else events.push(event);
  }
  ctx.signal.addEventListener(
    "abort",
    () => {
      turn?.abort();
      turn = undefined;
      evaluation?.abort();
    },
    { once: true },
  );
  let evaluationUnavailable = false;
  async function assess() {
    evaluationUnavailable = false;
    evaluation?.abort();
    quality = "";
    const move = game.moves.at(-1);
    if (!game.evaluation || !move) return;
    const token = (evaluation = new AbortController());
    let label;
    try {
      label = await evaluate(
        START,
        game.moves.slice(0, -1),
        move,
        token.signal,
      );
    } catch {}
    if (token.signal.aborted) return;
    quality = label || "";
    evaluationUnavailable = !quality;
    render();
  }
  async function reply() {
    if (
      ctx.signal.aborted ||
      !actions.current() ||
      turn ||
      position.turn !== "b" ||
      position.outcome
    )
      return;
    const token = (turn = new AbortController()),
      history = [...game.moves];
    const timeout = window.setTimeout(() => {
      if (turn !== token) return;
      token.abort();
      turn = undefined;
      actions.probe();
    }, 320_000);
    events = [];
    render();
    try {
      const result = await requestTurn(
        agent.id,
        history,
        (e) => {
          if (turn === token) {
            activity(e);
            render();
          }
        },
        token.signal,
      );
      if (
        !actions.current() ||
        location.hash !== route ||
        turn !== token ||
        game.opponent !== agent.id ||
        JSON.stringify(game.moves) !== JSON.stringify(history) ||
        position.turn !== "b" ||
        !position.legal.includes(result.move) ||
        !observation(result.about)
      )
        return;
      turn = undefined;
      position = apply(position, result.move);
      game.moves = position.moves;
      game.observation = result.about;
      save();
      void assess();
    } catch (error) {
      if (turn !== token) return;
      turn = undefined;
      events = events.filter((event) => event.status === "complete");
      if (error instanceof Unavailable) return actions.lost();
      if (error instanceof Interrupted) return actions.probe();
    } finally {
      clearTimeout(timeout);
    }
    render();
  }
  function commit(move: string) {
    if (
      ctx.signal.aborted ||
      !actions.current() ||
      position.turn !== "w" ||
      !position.legal.includes(move)
    )
      return;
    position = apply(position, move);
    game.moves = position.moves;
    selected = "";
    promotions = [];
    events = [];
    save();
    void assess();
    render();
    if (!position.outcome) void reply();
  }
  function move(from: string, to: string) {
    if (ctx.signal.aborted || position.turn !== "w" || promotions.length)
      return false;
    const options = position.legal.filter((m) => m.startsWith(from + to));
    if (options.length === 1) commit(options[0]);
    if (options.length > 1) {
      promotions = options;
      render();
      ctx.panel.querySelector<HTMLButtonElement>("[data-promotion]")?.focus();
    }
    return !!options.length;
  }
  const board = new Board(ctx.board, {
    move,
    activate(id) {
      if (ctx.signal.aborted || position.turn !== "w" || promotions.length)
        return;
      if (selected && move(selected, id)) return;
      selected =
        selected !== id && position.legal.some((m) => m.startsWith(id))
          ? id
          : "";
      render();
    },
    cancel() {
      selected = "";
      promotions = [];
      render();
    },
  });
  function render() {
    if (ctx.signal.aborted) return;
    const destinations = (moves: string[]) =>
      selected
        ? moves.filter((m) => m.startsWith(selected)).map((m) => m.slice(2, 4))
        : [];
    board.update({
      ...position,
      selected,
      orientation: game.orientation,
      coordinates: game.coordinates,
      targets: destinations(position.legal),
      captures: destinations(position.captures),
      lastMove: game.moves.at(-1),
      quality,
    });
    const status =
      position.outcome ||
      (position.turn === "w"
        ? "Your move"
        : turn
          ? agent.name + " is thinking"
          : "Turn interrupted");
    const retry = !position.outcome && position.turn === "b" && !turn;
    const outcome = position.outcome;
    let state = "", glyph = "";
    if (outcome) {
      state = outcome.startsWith("White wins") ? "ok" : outcome.startsWith("Black wins") ? "error" : "waiting";
      glyph = state === "error" ? "error" : "check";
    } else if (retry) {
      state = glyph = "error";
    } else if (turn) {
      state = "waiting";
      glyph = "pending";
    }
    const focused = (document.activeElement as HTMLElement)?.dataset.action;
    const focusedPromotion = (document.activeElement as HTMLElement)?.dataset
      .promotion;
    ctx.panel.innerHTML = `<div class="turn"><img data-portrait src="${agent.artwork.portrait}" alt=""><div><h3>${agent.name} · ${agent.elo} Elo</h3><h2 class="${state}" aria-live="polite">${glyph ? icon(glyph) : ""}${status}</h2></div></div>
      ${retry ? `<div><p>Your move to ${game.moves.at(-1)!.slice(2, 4)} is saved. Retry ${agent.name}’s turn when you’re ready.</p><div class="actions"><button class="button primary" data-action="retry">${icon("reset")}Retry turn</button></div></div>` : ""}
      ${promotions.length ? "<div><h3>Promote pawn</h3><div class='actions'>" + promotions.map((m) => '<button class="button" data-promotion="' + m + '">' + pieceNames[m[4] as "q"] + "</button>").join("") + action("Cancel", "cancel-promotion", "back") + "</div></div>" : ""}
      <div>${toggle("Commentary", "commentary", game.commentary)}${game.commentary ? "<blockquote></blockquote>" : ""}</div>
      <div>${toggle("Tool activity", "activity", game.activity)}${game.activity ? events.map((e) => '<p class="event">' + icon(e.status === "started" ? "pending" : "check") + toolLabels[e.tool][e.status] + "</p>").join("") : ""}</div>
      <div><h3>Board options</h3>${toggle("Coordinates", "coordinates", game.coordinates)}${toggle("Move evaluation", "evaluation", game.evaluation)}
      ${evaluationUnavailable ? "<p role='status'>Move evaluation unavailable.</p>" : ""}
      <div class="actions">${action("Flip board", "flip")}${action("Reset board", "reset")}</div></div>
      <div class="foot"><button class="clear" data-action="roster">${icon("back")}Return to roster</button><button class="clear" data-action="clear">${icon("clear")}Clear activity</button></div>`;
    const quote = ctx.panel.querySelector("blockquote");
    if (quote) quote.textContent = game.observation || agent.intro;
    if (focusedPromotion && promotions.includes(focusedPromotion))
      ctx.panel
        .querySelector<HTMLButtonElement>(
          `[data-promotion="${focusedPromotion}"]`,
        )
        ?.focus({ preventScroll: true });
    if (focused)
      ctx.panel
        .querySelector<HTMLButtonElement>(`[data-action="${focused}"]`)
        ?.focus({ preventScroll: true });
  }
  function cancelPromotion() {
    selected = "";
    promotions = [];
    render();
    ctx.board.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
  }
  ctx.panel.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && promotions.length) {
        cancelPromotion();
      }
    },
    { signal: ctx.signal },
  );
  ctx.panel.onclick = (e) => {
    if (ctx.signal.aborted || !actions.current()) return;
    const button = (e.target as Element).closest("button");
    const id = button?.dataset.action;
    if (
      button?.dataset.promotion &&
      promotions.includes(button.dataset.promotion)
    ) {
      commit(button.dataset.promotion);
      ctx.board.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
      return;
    }
    if (id === "cancel-promotion") return cancelPromotion();
    if (id === "retry") {
      void reply();
      return;
    }
    if (id === "clear" || id === "reset" || id === "roster")
      return actions[id]();
    if (id === "flip")
      game.orientation = game.orientation === "white" ? "black" : "white";
    else if (
      id === "activity" ||
      id === "commentary" ||
      id === "coordinates" ||
      id === "evaluation"
    )
      game[id] = !game[id];
    else return;
    save();
    if (id === "evaluation") void assess();
    render();
  };
  render();
  void assess();
}

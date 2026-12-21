import { Board, pieceNames } from "../../board";
import { icon } from "../../app/icons";
import { action, toggle, clearControl } from "../../app/controls";
import type { ModeContext } from "../../app/context";
import { classify, type Classify } from "../../app/evaluation";
import { type Position } from "../../rules";
import {
  answer,
  choose,
  fresh,
  ratings,
  restore,
  start,
  type Puzzle,
} from "./model";

export function evaluatePosition(
  position: Position,
  evaluator: Classify,
  signal: AbortSignal,
) {
  return evaluator(
    position.startFen,
    position.moves.slice(0, -1),
    position.moves.at(-1)!,
    signal,
  );
}

export async function mount(ctx: ModeContext) {
  try {
    const response = await fetch("./puzzles.json", { signal: ctx.signal });
    if (!response.ok) throw new Error();
    const puzzles: Puzzle[] = await response.json();
    if (!ctx.signal.aborted) play(ctx, puzzles);
  } catch {
    if (!ctx.signal.aborted) ctx.panel.textContent = "Puzzle data unavailable.";
  }
}

export function play(
  ctx: ModeContext,
  puzzles: Puzzle[],
  evaluator: Classify = classify,
) {
  let { puzzle, position, state } = restore(puzzles, ctx.store.read());
  const save = () => ctx.store.write(state);
  save();
  let selected: string | undefined,
    pending: string[] = [],
    feedback = "";
  let incorrectAttempts = 0;
  let timer: number | undefined,
    analysis: AbortController | undefined,
    quality: string | undefined,
    unavailable = false;
  function cancelAnalysis() {
    analysis?.abort();
    quality = undefined;
    unavailable = false;
  }
  function cleanup() {
    cancelAnalysis();
    window.clearTimeout(timer);
    timer = undefined;
    selected = undefined;
    pending = [];
    feedback = "";
    incorrectAttempts = 0;
  }
  ctx.signal.addEventListener("abort", cleanup, { once: true });
  async function evaluate() {
    cancelAnalysis();
    if (!state.evaluation) return;
    const controller = (analysis = new AbortController());
    let result;
    try {
      result = await evaluatePosition(position, evaluator, controller.signal);
    } catch {
      /* Keep solving when analysis is unavailable. */
    }
    if (controller.signal.aborted) return;
    quality = result || undefined;
    unavailable = !quality;
    render();
  }
  const board = new Board(ctx.board, {
    activate(id) {
      if (state.solved || timer !== undefined || pending.length) return;
      if (selected && tryMove(selected, id)) return;
      selected =
        selected !== id && position.legal.some((m) => m.startsWith(id))
          ? id
          : undefined;
      render();
    },
    move: tryMove,
    cancel() {
      selected = undefined;
      pending = [];
      render();
    },
  });
  function tryMove(from: string, to: string) {
    if (state.solved || timer !== undefined || pending.length) return false;
    const moves = position.legal.filter((m) => m.startsWith(from + to));
    if (!moves.length) return false;
    if (moves.length === 1) commit(moves[0]);
    else {
      selected = from;
      pending = moves;
      render();
      ctx.panel.querySelector<HTMLButtonElement>("[data-promotion]")?.focus();
    }
    return true;
  }
  function commit(move: string) {
    const result = answer(puzzle, position, move);
    selected = undefined;
    pending = [];
    if (!result) {
      incorrectAttempts++;
      feedback = "Try again.";
      render();
      return;
    }
    state.answers = result.after.moves.slice(1);
    state.solved = result.solved;
    if (state.solved && !state.counted) {
      state.count++;
      state.counted = true;
    }
    save();
    feedback = state.solved ? "" : "Correct.";
    position = result.played;
    if (result.after !== result.played)
      timer = window.setTimeout(() => {
        timer = undefined;
        position = result.after;
        feedback = "Correct. Keep going.";
        void evaluate();
        render();
      }, 190);
    void evaluate();
    render();
  }
  const content = document.createElement("div");
  content.style.display = "contents";
  const live = document.createElement("div");
  live.className = "sr-only";
  live.setAttribute("role", "status");
  ctx.panel.replaceChildren(content, live);
  function render() {
    const focus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : undefined;
    const focusedControl = focus?.dataset.action;
    const choices = position.legal.filter(
      (m) => selected && m.startsWith(selected),
    );
    board.update({
      pieces: position.pieces,
      orientation: state.orientation,
      coordinates: state.coordinates,
      selected,
      targets: choices.map((m) => m.slice(2, 4)),
      captures: choices
        .filter((m) => position.captures.includes(m))
        .map((m) => m.slice(2, 4)),
      lastMove: position.moves.at(-1),
      quality,
    });
    const side = position.turn === "w" ? "White" : "Black";
    const title = state.solved
      ? "Puzzle solved"
      : timer !== undefined
        ? side + " replies automatically"
        : side + " to move";
    const goal = puzzle.themes.includes("mateIn1")
      ? "Find checkmate in one."
      : "Find the best move.";
    const san = position.san.at(-1);
    const explanation = position.outcome?.endsWith("checkmate")
      ? `Checkmate with ${san}.`
      : `You completed the solution with ${san}.`;
    const header = state.solved
      ? `<h3>Puzzles · ${state.difficulty}</h3><h2 class="ok">${icon("check")}Puzzle solved</h2><p class="lead">${explanation}</p>`
      : `<div class="turn"><img alt="" src="./assets/pieces/${side.toLowerCase()}-king.svg"><div><h3>Puzzle in progress</h3><h2>${title}</h2></div></div>${timer === undefined ? `<p class="lead">${goal}</p>` : ""}`;
    content.innerHTML = `<div>${header}</div>
      ${pending.length ? `<div><h3>Promote pawn</h3><div class="actions">${pending.map((m) => `<button class="button" data-promotion="${m}">${pieceNames[m[4] as "q"]}</button>`).join("")}<button class="button" data-action="cancel">Cancel</button></div></div>` : ""}
      <div><h3>Training</h3><label class="row">Difficulty<select class="select" data-action="difficulty">${ratings.map((r) => `<option ${state.difficulty === r ? "selected" : ""}>${r}</option>`).join("")}</select></label><div class="row">Puzzle<code></code></div><div class="row">Solved<code>${state.count}</code></div><div class="actions">${action("Next puzzle", "next", "arrow")}</div></div>
      ${feedback ? `<div class="message ${feedback === "Try again." ? "incorrect" : "correct"}">${icon(feedback === "Try again." ? "error" : "check")}<p><strong>${feedback}</strong>${feedback === "Try again." ? " Choose another move." : ""}</p></div>` : ""}
      <div><h3>Board options</h3>${toggle("Coordinates", "coordinates", state.coordinates)}${toggle("Move evaluation", "evaluation", state.evaluation)}<div class="actions">${action("Flip board", "flip")}${action("Reset puzzle", "reset")}</div></div>${unavailable ? "<p>Move evaluation unavailable.</p>" : ""}${clearControl}`;
    content.querySelector("code")!.textContent = puzzle.id;
    content.querySelector('[data-action="next"]')!.classList.add("primary");
    const status = [
      title,
      feedback,
      feedback === "Try again."
        ? `Incorrect attempt ${incorrectAttempts}.`
        : "",
    ]
      .filter(Boolean)
      .join(". ");
    if (live.textContent !== status) live.textContent = status;
    if (focusedControl)
      content
        .querySelector<HTMLElement>(`[data-action="${focusedControl}"]`)
        ?.focus({ preventScroll: true });
    if (focus?.dataset.promotion)
      content
        .querySelector<HTMLElement>(
          `[data-promotion="${focus.dataset.promotion}"]`,
        )
        ?.focus();
  }
  function next(difficulty: number) {
    cleanup();
    puzzle = choose(puzzles, difficulty, state.id);
    state = {
      ...fresh(puzzle, difficulty),
      count: state.count,
      evaluation: state.evaluation,
      coordinates: state.coordinates,
    };
    position = start(puzzle);
  }
  ctx.panel.onchange = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    next(Number(target.value));
    save();
    void evaluate();
    render();
  };
  ctx.panel.onclick = (event) => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    const promotion = button.dataset.promotion;
    if (promotion && pending.includes(promotion)) {
      commit(promotion);
      ctx.board.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
      return;
    }
    switch (button.dataset.action) {
      case "cancel":
        cancelPromotion();
        return;
      case "clear":
        cleanup();
        ({ puzzle, position, state } = restore(puzzles, undefined));
        ctx.store.clear();
        render();
        return;
      case "next":
        next(state.difficulty);
        void evaluate();
        break;
      case "reset":
        cleanup();
        position = start(puzzle);
        state.answers = [];
        state.solved = false;
        void evaluate();
        break;
      case "flip":
        state.orientation = state.orientation === "white" ? "black" : "white";
        break;
      case "coordinates":
        state.coordinates = !state.coordinates;
        break;
      case "evaluation":
        state.evaluation = !state.evaluation;
        void evaluate();
        break;
      default:
        return;
    }
    save();
    render();
  };
  function cancelPromotion() {
    pending = [];
    selected = undefined;
    render();
    ctx.board.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }
  ctx.panel.onkeydown = (e) => {
    if (e.key === "Escape" && pending.length) cancelPromotion();
  };
  render();
  void evaluate();
}

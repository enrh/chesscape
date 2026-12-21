import "./history.css";
import { icon } from "../../app/icons";
import { classify } from "../../app/evaluation";
import { Board, pieceNames } from "../../board";
import { apply, replay, START } from "../../rules";
import { action, toggle, clearControl } from "../../app/controls";
import type { ModeContext } from "../../app/context";
import { moveFree, squares, validFree, type FreeBoard } from "./free";
const qualitySymbols: Record<string, string> = {
  Book: icon("book"),
  Excellent: "!",
  Good: icon("check"),
  Inaccuracy: "?!",
  Mistake: "?",
  Blunder: "??",
};

export interface OpenState {
  free?: FreeBoard;
  moves: string[];
  orientation: "white" | "black";
  coordinates: boolean;
  evaluation: boolean;
}
export const defaults = (): OpenState => ({
  moves: [],
  orientation: "white",
  coordinates: true,
  evaluation: true,
});
export function restore(value: unknown): OpenState {
  if (!value || typeof value !== "object") return defaults();
  const v = value as OpenState;
  if (
    !Array.isArray(v.moves) ||
    !["white", "black"].includes(v.orientation) ||
    typeof v.coordinates !== "boolean" ||
    typeof v.evaluation !== "boolean"
  )
    return defaults();
  try {
    const legal = replay(START, v.moves);
    if (v.free !== undefined && !validFree(v.free, legal.pieces))
      return { ...v, free: undefined };
    return { ...v };
  } catch {
    return defaults();
  }
}
export function evaluationMove(state: OpenState) {
  if (state.evaluation && !state.free) return state.moves.at(-1);
}

export function enableValidation(state: OpenState, restorePosition = false) {
  if (state.free?.lastMove && !restorePosition) return false;
  state.free = undefined;
  return true;
}

export function mount(ctx: ModeContext) {
  let state = restore(ctx.store.read()),
    position = replay(START, state.moves),
    selected: string | undefined,
    pending: string[] = [];
  let evaluation: AbortController | undefined,
    quality: string | undefined,
    notice = "",
    confirming = false;
  function cancel() {
    evaluation?.abort();
    quality = undefined;
    notice = "";
  }
  ctx.signal.addEventListener("abort", cancel, { once: true });
  async function evaluate() {
    cancel();
    const played = evaluationMove(state);
    if (!played) return;
    const controller = new AbortController();
    evaluation = controller;
    try {
      if (controller.signal.aborted) return;
      const result = await classify(
        START,
        state.moves.slice(0, -1),
        played,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      quality = result || undefined;
    } catch {
      if (controller.signal.aborted) return;
    }
    if (!quality) notice = "Move evaluation unavailable.";
    render();
  }
  const persist = () => ctx.store.write(state);
  const board = new Board(ctx.board, {
    activate(id) {
      if (pending.length || confirming) return;
      if (selected && tryMove(selected, id)) return;
      selected =
        selected !== id &&
        (state.free
          ? state.free.pieces[id]
          : position.legal.some((m) => m.startsWith(id)))
          ? id
          : undefined;
      render();
    },
    move: tryMove,
    cancel() {
      pending = [];
      selected = undefined;
      render();
    },
  });
  function commit(move: string) {
    position = apply(position, move);
    state.moves = position.moves;
    selected = undefined;
    pending = [];
    persist();
    void evaluate();
    render(true);
  }
  function tryMove(from: string, to: string) {
    if (pending.length || confirming) return false;
    if (state.free) {
      const next = moveFree(state.free, from, to);
      if (!next) return false;
      state.free = next;
      selected = undefined;
      persist();
      render(true);
      return true;
    }
    const moves = position.legal.filter((m) => m.startsWith(from + to));
    if (!moves.length) return false;
    if (moves.length > 1) {
      selected = from;
      pending = moves;
      render();
      ctx.panel.querySelector<HTMLButtonElement>("[data-promotion]")?.focus();
    } else commit(moves[0]);
    return true;
  }
  const live = document.createElement("div");
  live.className = "sr-only";
  live.setAttribute("role", "status");
  const content = document.createElement("div");
  content.style.display = "contents";
  ctx.panel.replaceChildren(live, content);
  function render(animateMove = false) {
    const promotion =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset.promotion
        : undefined;
    const focused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset.action
        : undefined;
    board.update({
      pieces: state.free?.pieces ?? position.pieces,
      coordinates: state.coordinates,
      orientation: state.orientation,
      selected,
      captures: state.free
        ? []
        : position.captures
            .filter((m) => selected && m.startsWith(selected))
            .map((m) => m.slice(2, 4)),
      targets: state.free
        ? selected
          ? squares.filter((id) => !state.free!.pieces[id])
          : []
        : position.legal
            .filter((m) => selected && m.startsWith(selected))
            .map((m) => m.slice(2, 4)),
      lastMove: state.free?.lastMove ?? state.moves.at(-1),
      animateMove,
      quality,
    });
    const color = position.turn === "w" ? "White" : "Black";
    const symbol = quality && qualitySymbols[quality];
    const qualityColor = quality && `var(--move-${quality.toLowerCase()})`;
    function moveCell(ply: number) {
      const san = position.san[ply] || "";
      if (ply === position.san.length - 1 && symbol) {
        return `<td class="current open-current" style="color:${qualityColor}">${san}<span class="open-symbol" aria-hidden="true">${symbol}</span></td>`;
      }
      return `<td>${san}</td>`;
    }
    const history = position.san
      .filter((_, i) => i % 2 === 0)
      .map(
        (_, i) =>
          `<tr><th scope="row">${i + 1}.</th>${moveCell(2 * i)}${moveCell(2 * i + 1)}</tr>`,
      )
      .join("");
    const status = state.free
      ? "Free moves"
      : position.outcome || color + " to move";
    if (live.textContent !== status) live.textContent = status;
    content.innerHTML = `<div class="turn"><img alt="" src="./assets/pieces/${color.toLowerCase()}-king.svg"><div><h3>${state.free ? "Open Board" : "Standard game"}</h3><h2>${status}</h2></div></div>
    ${pending.length ? `<div><h3>Promote pawn</h3><div class="actions">${pending.map((m) => `<button class="button" data-promotion="${m}">${pieceNames[m[4] as "q"]}</button>`).join("")}${action("Cancel", "cancel-promotion", "back")}</div></div>` : ""}
    <div><div class="row"><h3>Move history</h3><span class="mark">${symbol ? `<span aria-hidden="true" data-quality="${quality}" style="background-color:${qualityColor}">${symbol}</span>${quality}` : notice}</span></div><div class="moves-scroll"><table aria-label="Move history"><thead><tr><th>#</th><th>White</th><th>Black</th></tr></thead><tbody>${history}</tbody></table></div></div>
    <div data-options="standard"><h3>Board options</h3>${toggle("Move validation", "validation", !state.free)}${confirming ? `<section role="group" aria-label="Restore the last legal position"><p>Restore the last legal position to enable validation? Cancel to keep your free moves.</p><div class="actions">${action("Restore position", "restore", "reset")}${action("Cancel", "cancel", "back")}</div></section>` : ""}${toggle("Coordinates", "coordinates", state.coordinates)}${toggle("Move evaluation", "evaluation", !state.free && state.evaluation)}<div class="actions">${action("Flip board", "flip")}${action("Reset board", "reset")}</div></div>${clearControl}`;
    if (state.free) {
      const control = ctx.panel.querySelector<HTMLButtonElement>(
        '[data-action="evaluation"]',
      )!;
      control.disabled = true;
      control.classList.add("muted");
      control.querySelector<HTMLElement>("[data-switch]")!.dataset.switch =
        "disabled";
    }
    ctx.panel
      .querySelector('[data-action="restore"]')
      ?.classList.add("primary");
    const scroller = ctx.panel.querySelector(".moves-scroll")!;
    scroller.scrollTop = scroller.scrollHeight;
    if (promotion)
      ctx.panel
        .querySelector<HTMLButtonElement>(`[data-promotion="${promotion}"]`)
        ?.focus({ preventScroll: true });
    if (focused)
      ctx.panel
        .querySelector<HTMLButtonElement>(`[data-action="${focused}"]`)
        ?.focus({ preventScroll: true });
  }
  ctx.panel.onclick = (e) => {
    const btn = (e.target as Element).closest("button");
    if (!btn) return;
    if (btn.dataset.promotion && pending.includes(btn.dataset.promotion)) {
      commit(btn.dataset.promotion);
      ctx.board.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
      return;
    }
    switch (btn.dataset.action) {
      case "cancel-promotion":
        pending = [];
        selected = undefined;
        render();
        ctx.board.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
        return;
      case "validation":
        pending = [];
        selected = undefined;
        if (!state.free) state.free = { pieces: { ...position.pieces } };
        else if (!enableValidation(state)) {
          confirming = true;
          render();
          ctx.panel
            .querySelector<HTMLButtonElement>('[data-action="cancel"]')
            ?.focus();
          return;
        }
        void evaluate();
        break;
      case "restore":
      case "cancel":
        if (!confirming) return;
        if (btn.dataset.action === "restore") {
          enableValidation(state, true);
          void evaluate();
        }
        confirming = false;
        persist();
        render();
        ctx.panel
          .querySelector<HTMLButtonElement>('[data-action="validation"]')
          ?.focus();
        return;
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
      case "reset":
        confirming = false;
        cancel();
        state.moves = [];
        selected = undefined;
        pending = [];
        position = replay(START, []);
        if (state.free) state.free = { pieces: { ...position.pieces } };
        break;
      case "clear":
        confirming = false;
        cancel();
        state = defaults();
        selected = undefined;
        pending = [];
        position = replay(START, []);
        ctx.store.clear();
        render();
        return;
      default:
        return;
    }
    persist();
    render();
  };
  ctx.panel.onkeydown = (e) => {
    if (e.key === "Escape" && confirming)
      ctx.panel
        .querySelector<HTMLButtonElement>('[data-action="cancel"]')
        ?.click();
    if (e.key === "Escape" && pending.length) {
      pending = [];
      selected = undefined;
      render();
      ctx.board.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
    }
  };
  render();
  void evaluate();
}

import { icon } from "../app/icons";
import type { Pieces } from "../rules";
export interface BoardState {
  pieces: Pieces;
  orientation: "white" | "black";
  coordinates: boolean;
  selected?: string;
  targets?: string[];
  captures?: string[];
  lastMove?: string;
  animateMove?: boolean;
  quality?: string;
}
export interface BoardActions {
  activate(square: string): void;
  move(from: string, to: string): void;
  cancel?(): void;
}
export const pieceNames = {
  p: "pawn",
  r: "rook",
  n: "knight",
  b: "bishop",
  q: "queen",
  k: "king",
} as const;
const badges: Record<string, string> = {
  Book: icon("book"),
  Excellent: "!",
  Good: icon("check"),
  Inaccuracy: "?!",
  Mistake: "?",
  Blunder: "??",
};
export class Board {
  private order: string[] = [];
  private focusSquare = "e2";
  private previous?: BoardState;
  constructor(
    private host: HTMLElement,
    actions: BoardActions,
  ) {
    host.classList.add("board");
    host.setAttribute("role", "group");
    host.setAttribute("aria-label", "Chessboard");
    const square = (node: EventTarget | null) =>
      node instanceof Element
        ? node.closest<HTMLElement>("[data-square]")?.dataset.square
        : undefined;
    let pointer: { id: number; origin: string } | undefined;
    host.onpointerdown = (e) => {
      const origin = square(e.target);
      if (pointer || !e.isPrimary || e.button !== 0 || !origin) return;
      pointer = { id: e.pointerId, origin };
      host.setPointerCapture(e.pointerId);
    };
    const release = (e: PointerEvent) => {
      if (pointer?.id === e.pointerId) pointer = undefined;
    };
    host.onpointercancel = release;
    host.onlostpointercapture = release;
    host.onpointerup = (e) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      const { origin } = pointer;
      pointer = undefined;
      const dest = square(document.elementFromPoint(e.clientX, e.clientY));
      if (!dest) return;
      this.focusSquare = dest;
      this.cell(dest)?.focus({ preventScroll: true });
      if (origin !== dest) actions.move(origin, dest);
      else actions.activate(dest);
    };
    // Native buttons emit zero-detail clicks for keyboard and assistive activation.
    host.onclick = (e) => {
      const id = square(e.target);
      if (e.detail === 0 && id) {
        this.focusSquare = id;
        actions.activate(id);
      }
    };
    host.onkeydown = (e) => {
      const id = square(e.target);
      if (!id) return;
      if (e.key === "Escape") {
        actions.cancel?.();
        return;
      }
      const i = this.order.indexOf(id);
      const next: Record<string, number> = {
        ArrowLeft: i % 8 ? i - 1 : i,
        ArrowRight: i % 8 !== 7 ? i + 1 : i,
        ArrowUp: i >= 8 ? i - 8 : i,
        ArrowDown: i < 56 ? i + 8 : i,
      };
      if (Object.hasOwn(next, e.key)) {
        e.preventDefault();
        this.focusSquare = this.order[next[e.key]];
        this.cell(id)!.tabIndex = -1;
        const target = this.cell(this.focusSquare)!;
        target.tabIndex = 0;
        target.focus();
      }
    };
  }
  private cell(id: string) {
    return this.host.querySelector<HTMLButtonElement>(`[data-square="${id}"]`);
  }
  update(state: BoardState) {
    const hadFocus = this.host.contains(document.activeElement);
    const order = Array.from(
      { length: 64 },
      (_, i) => "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)),
    );
    if (state.orientation === "black") order.reverse();
    this.order = order;
    const cells = order.map((id, i) => {
      const cell = this.cell(id) ?? document.createElement("button"),
        piece = state.pieces[id];
      for (const overlay of cell.querySelectorAll(":scope > :not(img)"))
        overlay.remove();
      const current = cell.querySelector("img");
      cell.type = "button";
      cell.dataset.square = id;
      cell.tabIndex = id === this.focusSquare ? 0 : -1;
      cell.className =
        "sq" + ((Math.floor(i / 8) + (i % 8)) % 2 ? " dark" : "");
      let label = id;
      if (piece) {
        const name =
          (piece.color === "w" ? "white" : "black") +
          "-" +
          pieceNames[piece.type];
        label += " " + name.replace("-", " ");

        const img =
          current?.getAttribute("src") === "./assets/pieces/" + name + ".svg"
            ? current
            : new Image();
        img.alt = "";
        img.draggable = false;
        img.src = "./assets/pieces/" + name + ".svg";
        if (current !== img) {
          current?.remove();
          cell.append(img);
        }
      } else current?.remove();
      cell.setAttribute("aria-label", label);
      const description = [];
      if (state.selected === id) {
        cell.classList.add("selected");
        description.push("Selected");
      }
      if (state.targets?.includes(id)) {
        if (piece || state.captures?.includes(id)) {
          cell.classList.add("capture");
          description.push("Capture");
        } else {
          const dot = document.createElement("span");
          description.push("Legal destination");
          dot.className = "dot";
          cell.append(dot);
        }
      }
      if (state.lastMove?.slice(0, 2) === id) cell.classList.add("from");
      if (state.lastMove?.slice(2, 4) === id) {
        cell.classList.add("to");
        if (state.quality) {
          description.push(state.quality);
          const badge = document.createElement("i");
          badge.dataset.quality = state.quality;
          badge.innerHTML = badges[state.quality] || "";
          badge.style.background =
            "var(--move-" + state.quality.toLowerCase() + ")";
          badge.setAttribute("aria-label", state.quality);
          badge.title = state.quality;
          cell.append(badge);
        }
      }
      for (const [show, name, value] of [
        [i % 8 === 0, "rank", id[1]],
        [i >= 56, "file", id[0]],
      ] as const)
        if (state.coordinates && show) {
          const c = document.createElement("small");
          c.className = name;
          c.textContent = value;
          cell.append(c);
        }
      cell.setAttribute("aria-description", description.join(". "));
      return cell;
    });
    if (this.host.firstElementChild !== cells[0])
      this.host.replaceChildren(...cells);
    const prev = this.previous,
      move = state.lastMove;
    if (
      move &&
      prev &&
      state.animateMove !== false &&
      move !== prev.lastMove &&
      state.orientation === prev.orientation &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const from = move.slice(0, 2),
        to = move.slice(2, 4);
      const slide = (a: string, b: string) => {
        const old = this.cell(a)!.getBoundingClientRect(),
          dest = this.cell(b)!,
          rect = dest.getBoundingClientRect();
        const img = dest.querySelector("img");
        if (!img) return;
        img.classList.add("piece-slide");
        img.animate(
          [
            { transform: `translate(${old.x - rect.x}px,${old.y - rect.y}px)` },
            { transform: "none" },
          ],
          { duration: 170, easing: "ease-out" },
        );
      };
      slide(from, to);
      if (
        prev.pieces[from]?.type === "k" &&
        from[0] === "e" &&
        ["g", "c"].includes(to[0])
      ) {
        const rook = to[0] === "g" ? "h" : "a",
          dest = to[0] === "g" ? "f" : "d";
        if (
          !state.pieces[rook + to[1]] &&
          !prev.pieces[dest + to[1]] &&
          prev.pieces[rook + to[1]]?.type === "r" &&
          state.pieces[dest + to[1]]?.type === "r"
        )
          slide(rook + to[1], dest + to[1]);
      }
    }
    this.previous = state;
    if (hadFocus) this.cell(this.focusSquare)?.focus({ preventScroll: true });
  }
}

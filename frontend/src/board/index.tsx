import { useEffect, useRef, useState } from "react";
import { SQUARES, type Square } from "chess.js";
import type { Pieces } from "../chess";
import { QualityBadge } from "../evaluation/Badge";
export const names = {
  p: "pawn",
  r: "rook",
  n: "knight",
  b: "bishop",
  q: "queen",
  k: "king",
};
export interface BoardProps {
  pieces: Pieces;
  flipped?: boolean;
  coordinates?: boolean;
  selected?: Square | null;
  targets?: Square[];
  standard?: boolean;
  lastMove?: string | null;
  quality?: string | null;
  onSquare?: (square: Square) => void;
  onMove?: (from: Square, to: Square) => void;
  disabled?: boolean;
}
export function Board({
  pieces,
  flipped = false,
  coordinates = true,
  selected,
  targets = [],
  standard = true,
  lastMove,
  quality,
  onSquare,
  onMove,
  disabled,
}: BoardProps) {
  const squares = flipped ? [...SQUARES].reverse() : SQUARES;
  const board = useRef<HTMLDivElement>(null),
    origin = useRef<Square | null>(null),
    suppress = useRef(false);
  const [focus, setFocus] = useState<Square>("a8");
  const previous = useRef(lastMove);
  useEffect(() => {
    const changed = previous.current !== lastMove;
    previous.current = lastMove;
    if (
      !changed ||
      !lastMove ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const moves = [[lastMove.slice(0, 2), lastMove.slice(2, 4)]];
    const [from, to] = moves[0];
    if (
      standard &&
      pieces[to as Square]?.type === "k" &&
      from[0] === "e" &&
      ["g", "c"].includes(to[0]) &&
      from[1] === to[1] &&
      pieces[((to[0] === "g" ? "f" : "d") + to[1]) as Square]?.type === "r"
    ) {
      moves.push([
        (to[0] === "g" ? "h" : "a") + to[1],
        (to[0] === "g" ? "f" : "d") + to[1],
      ]);
    }
    for (const [start, end] of moves) {
      const a = board.current
        ?.querySelector('[data-square="' + start + '"]')
        ?.getBoundingClientRect();
      const image = board.current?.querySelector(
        '[data-square="' + end + '"] img',
      );
      const b = image?.parentElement?.getBoundingClientRect();
      if (a && b && image) {
        const tile = image.parentElement!;
        tile.classList.add("sliding");
        const animation = image.animate(
          [
            {
              transform:
                "translate(" + (a.x - b.x) + "px," + (a.y - b.y) + "px)",
            },
            { transform: "translate(0,0)" },
          ],
          { duration: 190, easing: "ease-out" },
        );
        void animation.finished
          .finally(() => tile.classList.remove("sliding"))
          .catch(() => {});
      }
    }
  }, [lastMove, pieces, standard]);
  return (
    <div
      className="board"
      ref={board}
      role="group"
      aria-label="Chessboard"
      onPointerCancel={() => {
        origin.current = null;
      }}
    >
      {squares.map((sq, i) => {
        const p = pieces[sq],
          color = p?.color === "w" ? "White" : "Black";
        return (
          <button
            key={sq}
            type="button"
            data-square={sq}
            aria-label={sq + ", " + (p ? color + " " + names[p.type] : "empty")}
            aria-disabled={disabled}
            tabIndex={focus === sq ? 0 : -1}
            className={[
              "sq",
              (Math.floor(i / 8) + i) % 2 ? "dark" : "light",

              sq === lastMove?.slice(0, 2) ? "origin" : "",
              sq === lastMove?.slice(2, 4) ? "destination" : "",
            ].join(" ")}
            onFocus={() => setFocus(sq)}
            onKeyDown={(e) => {
              const delta: Record<string, number> = {
                ArrowDown: 8,
                ArrowUp: -8,
                ArrowRight: 1,
                ArrowLeft: -1,
              };
              if (e.key in delta) {
                e.preventDefault();
                const next = i + delta[e.key];
                if (
                  next >= 0 &&
                  next < 64 &&
                  (Math.abs(delta[e.key]) === 8 || i >> 3 === next >> 3)
                )
                  (board.current?.children[next] as HTMLElement)?.focus();
              }
            }}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              origin.current = sq;
              suppress.current = false;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              const to = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest<HTMLElement>("[data-square]")?.dataset.square as
                Square | undefined;
              if (!to) suppress.current = true;
              if (
                !disabled &&
                origin.current &&
                to &&
                to !== origin.current &&
                onMove
              ) {
                suppress.current = true;
                onMove(origin.current, to);
              }
              origin.current = null;
            }}
            onClick={() => {
              if (!disabled && !suppress.current) onSquare?.(sq);
              suppress.current = false;
            }}
          >
            {(selected === sq || targets.includes(sq)) && (
              <span
                aria-hidden="true"
                className={
                  "square-overlay " + (selected === sq ? "selected" : "legal")
                }
              />
            )}
            {coordinates && i % 8 === 0 && <sup>{sq[1]}</sup>}
            {coordinates && i >= 56 && <sub>{sq[0]}</sub>}
            {p && (
              <img
                className={"piece " + names[p.type]}
                draggable={false}
                alt=""
                src={
                  "./assets/pieces/" +
                  color.toLowerCase() +
                  "-" +
                  names[p.type] +
                  ".svg"
                }
              />
            )}
            {quality && sq === lastMove?.slice(2, 4) && (
              <QualityBadge quality={quality} />
            )}
          </button>
        );
      })}
    </div>
  );
}

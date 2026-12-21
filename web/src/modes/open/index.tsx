import { useMemo, useRef, useState } from "react";
import { Board } from "../../board";
import { Toggle, StorageNotice } from "../../app/controls";
import { Icon } from "../../app/Icon";
import { readRecord, writeRecord, clearRecord } from "../../storage";
import { replay } from "../../rules";
import useEvaluation from "../../analysis";

import { startFree, placementOf, emptySquares, moveFree, indexOfSquare, validFree, type FreeBoard } from "./free";

const defaults = {
  moves: [] as string[],
  free: null as FreeBoard | null,
  flipped: false,
  coordinates: true,
  evaluation: true,
};
type Saved = typeof defaults;
function valid(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const v = value as Saved;
  if (
    !Array.isArray(v.moves) ||
    [v.flipped, v.coordinates, v.evaluation].some(
      (option) => typeof option !== "boolean",
    )
  )
    return false;
  try {
    return validFree(v.free, replay(undefined, v.moves).placement);
  } catch {
    return false;
  }
}
export default function OpenBoard() {
  const play = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(() => readRecord("open", valid, defaults));
  const [selected, select] = useState<string | null>(null);
  const [promotion, prompt] = useState<string | null>(null);
  const state = useMemo(() => replay(undefined, saved.moves), [saved.moves]);
  const [confirming, confirm] = useState(false);
  const validationControl = useRef<HTMLElement>(null);
  const free = saved.free;
  const quality = useEvaluation(undefined, saved.moves, !free && saved.evaluation);
  const available = state.legal.filter((move) => move.slice(0, 2) === selected);
  const destinations = free ? (selected ? emptySquares(free) : []) : Array.from(
    new Set(available.map((move) => move.slice(2, 4))),
  );
  function closePromotion(piece?: string) {
    if (!promotion) return;
    const square = piece ? promotion.slice(2) : promotion.slice(0, 2);
    if (piece) commit(promotion + piece);
    else prompt(null);
    play.current
      ?.querySelector<HTMLButtonElement>(`[data-square="${square}"]`)
      ?.focus();
  }
  function update(change: Partial<Saved>) {
    const next = { ...saved, ...change };
    writeRecord("open", next);
    setSaved(next);
  }
  function commit(move: string) {
    update({ moves: [...saved.moves, move] });
    select(null);
    prompt(null);
  }
  function choose(square: string) {
    if (confirming) return;
    if (free) {
      if (selected && free.cells[indexOfSquare(square)] === " ") {
        update({ free: moveFree(free, selected, square) });
        select(null);
      } else {
        select(square !== selected && free.cells[indexOfSquare(square)] !== " " ? square : null);
      }
      return;
    }
    if (promotion || state.outcome) return;
    const move = available.find((move) => move.slice(2, 4) === square);
    if (move) {
      if (move.length === 5) prompt(move.slice(0, 4));
      else commit(move);
      return;
    }
    select(
      square !== selected && state.legal.some((move) => move.startsWith(square))
        ? square
        : null,
    );
  }
  const side = state.turn === "w" ? "White" : "Black";
  const notation =
    Math.ceil(saved.moves.length / 2) +
    (state.turn === "b" ? ". " : "… ") +
    state.recentSan;
  return (
    <div ref={play} className="play">
      <Board
        {...saved}
        placement={free ? placementOf(free) : state.placement}
        animateCastling={!free}
        selected={selected}
        onSelect={choose}
        destinations={destinations}
        lastMove={free ? free.lastMove : state.lastMove}
        quality={!free && quality}
      />
      <aside className={confirming ? "restoring" : undefined}>
        <StorageNotice />
        <section className="stack" aria-live="polite">
          <div className="meta">Position</div>
          <h2 className="turn">
            {!free && <i className={"stone " + side.toLowerCase()} />}
            {free ? "Free movement" : state.outcome ??
              side + " to move" + (state.game.isCheck() ? " · Check" : "")}
          </h2>
          <p className="inline">
            {free ? "Move any piece to an empty square." : saved.moves.length ? (
              <>
                <code>{notation}</code>
                {saved.moves.length === 1 && state.lastMove === "e2e4"
                  ? "King’s Pawn Opening"
                  : ""}
              </>
            ) : (
              "Standard starting position"
            )}
          </p>
          {promotion && (
            <div role="group" aria-label="Promote pawn" className="stack">
              <p>Promote pawn</p>
              <div className="row">
                {Object.entries({
                  q: "Queen",
                  r: "Rook",
                  b: "Bishop",
                  n: "Knight",
                }).map(([piece, label]) => (
                  <button
                    key={piece}
                    autoFocus={piece === "q"}
                    onClick={() => closePromotion(piece)}
                  >
                    {label}
                  </button>
                ))}
                <button onClick={() => closePromotion()}>Cancel</button>
              </div>
            </div>
          )}
        </section>
        <section ref={validationControl}>
          <Toggle label="Validate moves" checked={!free} onChange={() => {
            select(null);
            prompt(null);
            if (free?.lastMove) confirm(true);
            else update({ free: free ? null : startFree(state.placement) });
          }} />
          {confirming && <div className="stack" role="group" aria-labelledby="restore-message">
            <p className="feedback warn" id="restore-message"><Icon name="warning" />Discard free moves and resume the saved game{saved.moves.length ? " after " + notation : ""}?</p>
            <div className="row">
              <button autoFocus className="primary" onClick={() => {
                update({ free: null });
                confirm(false);
                validationControl.current?.querySelector("input")?.focus();
              }}>Resume saved game</button>
              <button onClick={() => {
                confirm(false);
                validationControl.current?.querySelector("input")?.focus();
              }}>Cancel</button>
            </div>
          </div>}
        </section>
        <section className="options">
          <Toggle
            label="Board coordinates"
            checked={saved.coordinates}
            onChange={() => update({ coordinates: !saved.coordinates })}
          />
          <Toggle
            label="Move evaluation"
            disabled={!!free}
            checked={!free && saved.evaluation}
            onChange={() => update({ evaluation: !saved.evaluation })}
          />
          <div className="actions">
            <button onClick={() => update({ flipped: !saved.flipped })}>
              <Icon name="flip" />
              Flip board
            </button>
            <button
              onClick={() => {
                clearRecord("open");
                setSaved(defaults);
                confirm(false);
                select(null);
                prompt(null);
              }}
            >
              <Icon name="reset" />
              Reset board
            </button>
          </div>
        </section>
        <span aria-live="polite" className="sr-only">
          {selected
            ? "Selected " +
              selected +
              ". Destinations " +
              destinations.join(", ")
            : ""}
        </span>
      </aside>
    </div>
  );
}

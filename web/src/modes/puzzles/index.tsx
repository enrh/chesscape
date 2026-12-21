import { useEffect, useMemo, useState } from "react";
import { Board } from "../../board";
import { StorageNotice, Toggle } from "../../app/controls";
import { Icon } from "../../app/Icon";
import { readRecord, writeRecord, clearRecord } from "../../storage";
import useEvaluation from "../../analysis";
import { replay } from "../../rules";
import {
  advance,
  nearest,
  start,
  valid,
  type Puzzle,
  type Session,
} from "./model";

import "./puzzles.css";

export default function Puzzles() {
  const [data, setData] = useState<Puzzle[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("./puzzles.json", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then((rows) => {
        if (!controller.signal.aborted) setData(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);
  if (data) return <Activity puzzles={data} />;
  return (
    <div className="play puzzles-loading">
      <Board placement="8/8/8/8/8/8/8/8" onSelect={() => {}} />
      <aside>
        <section className="stack" role="status">
          <div className="meta">Puzzle · 500 Elo</div>
          <h2 className="turn">
            {!failed && <i className="loading" aria-hidden="true" />}
            {failed ? "Puzzle unavailable" : "Loading puzzle"}
          </h2>
          {failed ? (
            <button
              onClick={() => {
                setFailed(false);
                retry(attempt + 1);
              }}
            >
              Retry
            </button>
          ) : (
            <p>Finding the closest rating…</p>
          )}
        </section>
        {!failed && (
          <>
            <section className="stack">
              <label className="between">
                Target rating{" "}
                <input className="rating" type="number" value="500" disabled />
              </label>
              <button className="primary" disabled>
                <i className="loading" aria-hidden="true" />
                Loading…
              </button>
            </section>
            <section className="options">
              <Toggle
                label="Board coordinates"
                checked
                disabled
                onChange={() => {}}
              />
              <Toggle
                label="Move evaluation"
                checked
                disabled
                onChange={() => {}}
              />
              <div className="actions">
                <button disabled>
                  <Icon name="flip" />
                  Flip board
                </button>
                <button disabled>
                  <Icon name="reset" />
                  Clear puzzle
                </button>
              </div>
            </section>
          </>
        )}
      </aside>
    </div>
  );
}

function Activity({ puzzles }: { puzzles: Puzzle[] }) {
  const [saved, setSaved] = useState<Session>(
    () =>
      readRecord<Session | null>("puzzles", (v) => valid(v, puzzles), null) ??
      start(nearest(puzzles, 500), 500),
  );
  useEffect(() => {
    writeRecord("puzzles", saved);
  }, [saved]);
  const [boardGeneration, setBoardGeneration] = useState(0);
  const [rating, setRating] = useState(String(saved.target));
  const [intermediate, showIntermediate] = useState<number | null>(null);
  const [selected, select] = useState<string | null>(null);
  const [promotion, prompt] = useState<string | null>(null);
  const [miss, setMiss] = useState(false);
  const puzzle = useMemo(
    () => puzzles.find((p) => p.id === saved.id)!,
    [puzzles, saved.id],
  );
  const ply = intermediate ?? saved.ply;
  const moves = useMemo(() => puzzle.moves.slice(0, ply), [puzzle, ply]);
  const state = useMemo(() => replay(puzzle.fen, moves), [puzzle, moves]);
  const quality = useEvaluation(puzzle.fen, moves, saved.evaluation && ply > 1);
  const done = ply === puzzle.moves.length;
  useEffect(() => {
    if (intermediate === null) return;
    const timer = setTimeout(() => showIntermediate(null), 240);
    return () => clearTimeout(timer);
  }, [intermediate]);
  function update(change: Partial<Session>) {
    const next = { ...saved, ...change };
    writeRecord("puzzles", next);
    setSaved(next);
  }
  function reset(clear: boolean) {
    const target = clear ? 500 : saved.target;
    const next = start(nearest(puzzles, target, Math.random, saved.id), target);
    if (clear) clearRecord("puzzles");
    else
      Object.assign(next, {
        coordinates: saved.coordinates,
        evaluation: saved.evaluation,
      });
    setBoardGeneration((generation) => generation + 1);
    update(next);
    setRating(String(target));
    showIntermediate(null);
    select(null);
    prompt(null);
    setMiss(false);
  }
  function commit(uci: string) {
    const next = advance(puzzle, ply, uci);
    select(null);
    prompt(null);
    setMiss(next === ply);
    if (next === ply) return;
    if (next === ply + 2) showIntermediate(ply + 1);
    update({ ply: next });
  }
  const available = state.legal.filter((move) => move.slice(0, 2) === selected);
  const destinations = [...new Set(available.map((move) => move.slice(2, 4)))];
  function choose(square: string) {
    if (done || intermediate !== null || promotion) return;
    const move = available.find((move) => move.slice(2, 4) === square);
    if (move) {
      if (move.length === 5) prompt(move.slice(0, 4));
      else commit(move);
    } else if (
      square !== selected &&
      state.legal.some((move) => move.startsWith(square))
    )
      select(square);
    else {
      if (selected && square !== selected) setMiss(true);
      select(null);
    }
  }
  const side = state.turn === "w" ? "White" : "Black";
  const notation =
    state.game.moveNumber() -
    (state.turn === "w" ? 1 : 0) +
    (state.turn === "w" ? "… " : ". ") +
    state.recentSan;
  const mate = puzzle.themes.find((t) => /^mateIn[1-9]$/.test(t));
  const hint = mate
    ? "Find mate in " +
      ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][
        Number(mate.slice(6)) - 1
      ] +
      "."
    : "Find the best move.";
  const ratingOK =
    Number.isSafeInteger(Number(rating)) && Number(rating) >= 500;
  return (
    <div className="play">
      <Board
        key={boardGeneration}
        {...saved}
        placement={state.placement}
        destinations={destinations}
        selected={selected}
        lastMove={state.lastMove}
        quality={quality}
        onSelect={choose}
      />
      <aside>
        <StorageNotice />
        <section className="stack" aria-live="polite">
          <div className="meta">Puzzle · {puzzle.rating} Elo</div>
          <h2 className="turn">
            {!done && <i className={"stone " + side.toLowerCase()} />}{" "}
            {done ? "Puzzle solved" : side + " to move"}
          </h2>
          {done ? (
            <p className="feedback">
              {notation}
              {state.game.isCheckmate() ? " · Checkmate" : ""}
            </p>
          ) : (
            <p className="inline">
              <code>{notation}</code>
              {intermediate !== null
                ? "Opponent reply"
                : ply === 1
                  ? hint
                  : "Continue the line."}
            </p>
          )}
          {miss && (
            <p className="feedback warn">
              Try again. The position is unchanged.
            </p>
          )}
          {promotion && (
            <div className="stack" role="group" aria-label="Promote pawn">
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
                    onClick={() => commit(promotion + piece)}
                  >
                    {label}
                  </button>
                ))}
                <button onClick={() => prompt(null)}>Cancel</button>
              </div>
            </div>
          )}
        </section>
        <section className="stack">
          <label className="between">
            Target rating{" "}
            <input
              className="rating"
              type="number"
              min="500"
              step="1"
              value={rating}
              onChange={(e) => {
                const value = e.target.value;
                setRating(value);
                const target = Number(value);
                if (Number.isSafeInteger(target) && target >= 500)
                  update({ target });
              }}
            />
          </label>
          <button
            className="primary"
            disabled={!ratingOK}
            onClick={() => reset(false)}
          >
            New puzzle
          </button>
        </section>
        <section className="options">
          <Toggle
            label="Board coordinates"
            checked={saved.coordinates}
            onChange={() => update({ coordinates: !saved.coordinates })}
          />
          <Toggle
            label="Move evaluation"
            checked={saved.evaluation}
            onChange={() => update({ evaluation: !saved.evaluation })}
          />
          <div className="actions">
            <button onClick={() => update({ flipped: !saved.flipped })}>
              <Icon name="flip" />
              Flip board
            </button>
            <button onClick={() => reset(true)}>
              <Icon name="reset" />
              Clear puzzle
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import type { Square } from "chess.js";
import { Board, names } from "../../board";
import { pieceMap, replay } from "../../chess";
import { Toggle, Icon } from "../../app/controls";
import { readRecord, storageKey } from "../../app/storage";
import {
  choose,
  outside,
  start,
  targets,
  validate,
  type Activity,
  type Puzzle,
} from "./model";

import { evaluate } from "../../evaluation";

export default function Puzzles() {
  const [rows, setRows] = useState<Puzzle[]>();
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("./puzzles.json", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error("Puzzle download failed");
        return r.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) setRows(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  if (!rows)
    return error ? (
      <p role="alert">
        Could not load puzzles.{" "}
        <button
          onClick={() => {
            setError(false);
            retry(attempt + 1);
          }}
        >
          Retry
        </button>
      </p>
    ) : (
      <p role="status">Loading puzzles…</p>
    );
  return <ActivityPanel rows={rows} />;
}

function ActivityPanel({ rows }: { rows: Puzzle[] }) {
  const [load] = useState(() =>
    readRecord("puzzles", (v) => validate(v, rows)),
  );
  const [s, set] = useState(() => load.record || start(choose(rows, 500)));
  const [warning, warn] = useState(load.error);
  const [shown, show] = useState<number | null>(null);
  const [selected, select] = useState<Square | null>(null);
  const [promotion, promote] = useState<string[]>([]);
  const [badge, setBadge] = useState<{
    id: string;
    quality: string | null;
    cursor: number;
  } | null>(null);
  const timers = useRef<number[]>([]);
  const p = rows.find((row) => row.id === s.id)!;
  const count = shown ?? s.cursor;
  const game = useMemo(
    () => replay(p.moves.slice(0, count), p.fen),
    [p, count],
  );
  const last = p.moves[count - 1];
  const previous = game.history({ verbose: true }).at(-1)!;
  const notation =
    previous.before.split(" ")[5] +
    (previous.color === "b" ? "…" : ". ") +
    previous.san;
  const solved = count === p.moves.length;
  const blocked = warning.startsWith("Saved activity");
  const locked = blocked || shown !== null;
  function save(record: Activity) {
    try {
      localStorage.setItem(storageKey("puzzles"), JSON.stringify(record));
    } catch {
      warn("Storage is unavailable. This activity is temporary.");
    }
  }
  useEffect(() => {
    if (!load.record && !load.error) save(s);
    return () => timers.current.forEach(clearTimeout);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (!blocked && s.evaluation && count > 1)
      void evaluate({
        fen: p.fen,
        moves: p.moves.slice(0, count - 1),
        move: last,
        revision: count,
        signal: controller.signal,
      })
        .then((result) => {
          if (!controller.signal.aborted && result.revision === count)
            setBadge({ id: p.id, quality: result.quality, cursor: count });
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setBadge({ id: p.id, quality: null, cursor: count });
        });
    return () => controller.abort();
  }, [blocked, s.evaluation, p, count, last]);
  function commit(next: Activity) {
    const record = { ...next, revision: s.revision + 1 };
    save(record);
    set(record);
    select(null);
    promote([]);
    if (!next.evaluation || next.id !== s.id) setBadge(null);
  }
  function play(uci: string) {
    if (locked || solved) return;
    if (uci !== p.moves[count]) return commit({ ...s, feedback: outside });
    const end = Math.min(count + 2, p.moves.length);
    commit({ ...s, cursor: end, feedback: "" });
    show(count + 1);
    timers.current = [
      window.setTimeout(() => {
        if (end === count + 1) return show(null);
        show(end);
        timers.current = [window.setTimeout(() => show(null), 200)];
      }, 210),
    ];
  }
  function move(from: Square, to: Square) {
    if (locked || solved || promotion.length) return;
    const options = game
      .moves({ square: from, verbose: true })
      .filter((m) => m.to === to);
    if (!options.length)
      return commit({ ...s, feedback: "That move is illegal." });
    if (options.length > 1) return promote(options.map((m) => m.lan));
    play(options[0].lan);
  }
  function clear() {
    if (!confirm("Clear saved puzzle activity and preferences?")) return;
    timers.current.forEach(clearTimeout);
    show(null);
    select(null);
    promote([]);
    setBadge(null);
    try {
      localStorage.removeItem(storageKey("puzzles"));
      warn("");
    } catch {
      warn("Storage is unavailable. This activity is temporary.");
    }
    set(start(choose(rows, 500, s.id)));
  }
  function next() {
    commit({
      ...start(choose(rows, s.target, s.id), s.target),
      coordinates: s.coordinates,
      evaluation: s.evaluation,
    });
  }
  const evaluation =
    s.evaluation && badge?.id === p.id && badge.cursor === count ? badge : null;
  return (
    <div className="layout">
      <Board
        key={p.id}
        pieces={pieceMap(game)}
        flipped={s.flipped}
        coordinates={s.coordinates}
        lastMove={last}
        quality={evaluation?.quality}
        selected={selected}
        targets={
          selected
            ? game.moves({ square: selected, verbose: true }).map((m) => m.to)
            : []
        }
        disabled={locked || solved || !!promotion.length}
        onMove={move}
        onSquare={(to) => {
          if (to === selected) return select(null);
          if (game.get(to)?.color === game.turn()) return select(to);
          if (selected) move(selected, to);
        }}
      />
      <aside>
        <div>
          <small>
            Puzzle · <code>{p.id}</code>
          </small>
          <h2>
            {solved
              ? "Puzzle solved"
              : (game.turn() === "w" ? "White" : "Black") + " to play"}
          </h2>
        </div>
        <div aria-live="polite">
          <h3>{solved ? "End of the line" : "Find the next move"}</h3>
          <p>
            {solved
              ? game.isCheckmate()
                ? "Checkmate with "
                : "Line completed with "
              : (previous.color === "b" ? "Black" : "White") + " played "}
            <code>{notation}</code>.{" "}
            {solved ? "" : "Follow the puzzle line from this position."}
          </p>
          {evaluation && (
            <p>
              {evaluation.quality ? (
                <>
                  Move evaluation ·{" "}
                  <Icon name={evaluation.quality.toLowerCase()} />{" "}
                  {evaluation.quality}
                </>
              ) : (
                "Move evaluation unavailable."
              )}
            </p>
          )}
          {s.feedback && (
            <p className="alert">
              <Icon name="alert" />
              {s.feedback}
            </p>
          )}
          {warning && <p role="alert">{warning}</p>}
          {promotion.length > 0 && (
            <div>
              <h3>Promote pawn</h3>
              {promotion.map((m) => (
                <button key={m} onClick={() => play(m)}>
                  {names[m[4] as keyof typeof names]}
                </button>
              ))}
              <button onClick={() => promote([])}>Cancel</button>
            </div>
          )}
        </div>
        <div>
          <h3>Puzzle difficulty</h3>
          <label className="rating">
            Target rating{" "}
            <select
              className="button"
              value={s.target}
              disabled={locked}
              onChange={(e) => commit({ ...s, target: Number(e.target.value) })}
            >
              {targets.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button className="button primary" disabled={locked} onClick={next}>
              {solved ? "Next puzzle" : "New puzzle"}
            </button>
          </div>
        </div>
        <div className="options">
          <h3>Board options</h3>
          <div className="actions">
            <button
              className="button"
              disabled={locked}
              onClick={() => commit({ ...s, flipped: !s.flipped })}
            >
              <Icon name="flip" />
              Flip board
            </button>
          </div>
          <Toggle
            label="Coordinates"
            on={s.coordinates}
            disabled={locked}
            change={() => commit({ ...s, coordinates: !s.coordinates })}
          />
          <Toggle
            label="Move evaluation"
            on={s.evaluation}
            disabled={locked}
            change={() => commit({ ...s, evaluation: !s.evaluation })}
          />
        </div>
        <button className="clear" onClick={clear}>
          <Icon name="trash" />
          Clear saved activity
        </button>
      </aside>
    </div>
  );
}

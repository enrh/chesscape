import { useEffect, useMemo, useRef, useState } from "react";
import { type Square, SQUARES, DEFAULT_POSITION } from "chess.js";
import { Board, names } from "../../board";
import { outcome, pieceMap, replay } from "../../chess";
import { Icon, Toggle } from "../../app/controls";
import { storageKey, readRecord } from "../../app/storage";
import { initial, validate, type Activity } from "./model";
import { QualityBadge } from "../../evaluation/Badge";
import { evaluate } from "../../evaluation";
export default function Open() {
  const [load] = useState(() => readRecord("open", validate)),
    [s, set] = useState(load.record || initial);
  const [warning, warn] = useState(load.error),
    [feedback, say] = useState(""),
    [selected, select] = useState<Square | null>(null);
  const [promotion, promote] = useState<string | null>(null),
    [badge, setBadge] = useState<{
      moves: Activity["moves"];
      quality: string | null;
    } | null>(null);
  const game = useMemo(() => replay(s.moves), [s.moves]),
    pieces = s.free || pieceMap(game),
    final = outcome(game);
  const last = s.free ? s.last : s.moves.at(-1),
    reviewMoves = s.evaluation && !s.free && s.moves.length ? s.moves : null,
    currentBadge = badge?.moves === reviewMoves ? badge : null,
    quality = currentBadge?.quality ?? null;
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [s.moves, currentBadge]);
  const blocked = warning.startsWith("Saved activity");
  useEffect(() => {
    const abort = new AbortController();
    if (!reviewMoves) {
      setBadge(null);
      return;
    }
    void evaluate({
      fen: DEFAULT_POSITION,
      moves: reviewMoves.slice(0, -1),
      move: reviewMoves.at(-1)!,
      revision: reviewMoves.length,
      signal: abort.signal,
    })
      .then((result) => {
        if (!abort.signal.aborted && result.revision === reviewMoves.length)
          setBadge({ moves: reviewMoves, quality: result.quality });
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setBadge({ moves: reviewMoves, quality: null });
        });
    return () => abort.abort();
  }, [reviewMoves]);
  function commit(next: Activity, keepSelection = false) {
    if (blocked) return;
    const record = { ...next, revision: s.revision + 1 };
    try {
      localStorage.setItem(storageKey("open"), JSON.stringify(record));
    } catch {
      warn("Storage is unavailable. This activity is temporary.");
    }
    set(record);
    if (!keepSelection) select(null);
    promote(null);
    say("");
  }
  function move(from: Square, to: Square) {
    if (blocked || promotion || from === to) return;
    if (s.free) {
      if (!pieces[from] || pieces[to]) return say("Choose an empty square.");
      const free = { ...pieces, [to]: pieces[from] };
      delete free[from];
      commit({ ...s, free, dirty: true, last: from + to });
      return;
    }
    if (final) return;
    const options = game
      .moves({ square: from, verbose: true })
      .filter((m) => m.to === to);
    if (!options.length) return say("That move is illegal.");
    if (options.some((m) => m.promotion)) {
      promote(from + to);
      return;
    }
    commit({ ...s, moves: [...s.moves, from + to] });
  }
  function square(to: Square) {
    if (to === selected) return select(null);
    if (pieces[to] && (s.free || pieces[to]?.color === game.turn())) {
      select(to);
      say("");
      return;
    }
    if (selected) move(selected, to);
  }
  function toggleRules() {
    if (
      s.dirty &&
      !confirm("Discard free moves and restore your standard game?")
    )
      return;
    commit({
      ...s,
      free: s.free ? null : pieceMap(game),
      dirty: false,
      last: null,
    });
  }
  function clear() {
    if (!confirm("Clear saved Open Board activity and preferences?")) return;
    try {
      localStorage.removeItem(storageKey("open"));
      warn("");
    } catch {
      warn("Storage is unavailable. This activity is temporary.");
    }
    set(initial());
    select(null);
    promote(null);
    say("");
    setBadge(null);
  }
  const san = game.history();
  return (
    <div className="layout">
      <Board
        pieces={pieces}
        flipped={s.flipped}
        coordinates={s.coordinates}
        standard={!s.free}
        lastMove={last}
        quality={quality}
        selected={selected}
        targets={
          selected
            ? s.free
              ? SQUARES.filter((sq) => !pieces[sq])
              : game.moves({ square: selected, verbose: true }).map((m) => m.to)
            : []
        }
        disabled={blocked || !!promotion || (!s.free && !!final)}
        onSquare={square}
        onMove={move}
      />
      <aside>
        <div aria-live="polite">
          <small>{s.free ? "Free exploration" : "Local game"}</small>
          <h2>
            {s.free
              ? "Free movement"
              : final || (game.turn() === "w" ? "White" : "Black") + " to move"}
          </h2>
          {!s.free && !final && game.isCheck() && <p>Check</p>}
          {feedback && <p>{feedback}</p>}
          {currentBadge && !quality && s.evaluation && !s.free && last && (
            <p>Move evaluation unavailable.</p>
          )}
          {warning && <p>{warning}</p>}
        </div>
        {promotion && (
          <div role="group" aria-label="Promotion">
            <h3>Promote pawn</h3>
            <div className="actions">
              {(["q", "r", "b", "n"] as const).map((type) => (
                <button
                  className="button"
                  key={type}
                  onClick={() =>
                    commit({ ...s, moves: [...s.moves, promotion + type] })
                  }
                >
                  {names[type]}
                </button>
              ))}
              <button className="button" onClick={() => promote(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        <div>
          <h3>Move history</h3>
          {san.length ? (
            <div className="history" ref={history}>
              <table aria-label="Move history">
                <tbody>
                  {san
                    .filter((_, i) => i % 2 === 0)
                    .map((v, i) => (
                      <tr key={i}>
                        <th>{i + 1}.</th>
                        <td>{v}</td>
                        <td>{san[i * 2 + 1]}</td>
                        <td>
                          {i === Math.floor((san.length - 1) / 2)
                            ? quality && (
                                <QualityBadge named quality={quality} />
                              )
                            : ""}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No moves yet.</p>
          )}
        </div>
        <div>
          <h3>Rules</h3>
          <Toggle
            label="Validate moves"
            on={!s.free}
            change={toggleRules}
            disabled={blocked}
          />
          <p>Turn off to move any piece to an empty square.</p>
        </div>
        <div className="options">
          <h3>Board options</h3>
          <div className="actions">
            <button
              className="button"
              onClick={() => commit({ ...s, flipped: !s.flipped }, true)}
            >
              <Icon name="flip" />
              Flip board
            </button>
            <button
              className="button"
              onClick={() => {
                if (confirm("Reset this board?"))
                  commit({
                    ...initial(),
                    flipped: s.flipped,
                    coordinates: s.coordinates,
                    evaluation: s.evaluation,
                    free: s.free ? pieceMap(replay([])) : null,
                  });
              }}
            >
              <Icon name="reset" />
              Reset board
            </button>
          </div>
          <Toggle
            label="Coordinates"
            on={s.coordinates}
            change={() => commit({ ...s, coordinates: !s.coordinates })}
          />
          <Toggle
            label="Move evaluation"
            on={!s.free && s.evaluation}
            disabled={!!s.free || blocked}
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

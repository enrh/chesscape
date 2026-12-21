import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_POSITION, type Square } from "chess.js";
import { Board, names } from "../../board";
import { Icon, Toggle } from "../../app/controls";
import { profiles } from "../../agent-api/roster";
import type { Progress } from "../../agent-api/turn";
import { replay, pieceMap, outcome } from "../../chess";
import type { Game, defaults } from "./save";

import { evaluate } from "../../evaluation";
import { QualityBadge } from "../../evaluation/Badge";
type Evaluation = Awaited<ReturnType<typeof evaluate>>;

export function GamePanel({
  game,
  busy,
  events,
  notice,
  move,
  clear,
  leave,
  retry,
  preference,
}: {
  game: Game;
  busy: boolean;
  events: Progress[];
  notice: string;
  move: (uci: string) => void;
  clear: () => void;
  leave: () => void;
  retry: () => void;
  preference: (p: keyof typeof defaults) => void;
}) {
  const position = useMemo(() => replay(game.moves), [game.moves]);
  const san = position.history(),
    end = outcome(position),
    due = position.turn() === "b";
  const profile = profiles.find((p) => p.id === game.agentId)!;
  const [selected, select] = useState<Square | null>(null);
  const [promotion, promote] = useState<string | null>(null);
  const [feedback, say] = useState("");
  const [badge, setBadge] = useState<Evaluation | null>(null);
  const { moves, evaluation } = game;
  const last = moves.at(-1);
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [moves, badge]);
  useEffect(() => {
    const abort = new AbortController();
    if (!evaluation) setBadge(null);
    if (evaluation && last)
      void evaluate({
        fen: DEFAULT_POSITION,
        moves: moves.slice(0, -1),
        move: last,
        revision: moves.length,
        signal: abort.signal,
      })
        .then((result) => {
          if (!abort.signal.aborted && result.revision === moves.length)
            setBadge(result);
        })
        .catch(() => {
          if (!abort.signal.aborted)
            setBadge({ revision: moves.length, quality: null });
        });
    return () => abort.abort();
  }, [moves, evaluation, last]);
  const quality =
    game.evaluation && badge?.revision === moves.length ? badge.quality : null;
  function commit(uci: string) {
    select(null);
    promote(null);
    say("");
    move(uci);
  }
  function intent(from: Square, to: Square) {
    const choices = position
      .moves({ square: from, verbose: true })
      .filter((m) => m.to === to);
    if (!choices.length) {
      say("Choose a legal destination.");
      return;
    }
    if (choices[0].promotion) promote(from + to);
    else commit(from + to);
  }
  return (
    <div className="layout">
      <Board
        pieces={pieceMap(position)}
        selected={selected}
        targets={
          selected
            ? position
                .moves({ square: selected, verbose: true })
                .map((m) => m.to)
            : []
        }
        coordinates={game.coordinates}
        flipped={game.flipped}
        lastMove={last}
        quality={quality}
        disabled={busy || due || !!end || !!promotion}
        onMove={intent}
        onSquare={(sq) => {
          if (position.get(sq)?.color === "w") {
            select(selected === sq ? null : sq);
            say("");
          } else if (selected) intent(selected, sq);
        }}
      />
      <aside>
        <div className="opponent">
          <img className="portrait" width="62" src={profile.portrait} alt="" />
          <div>
            <small>
              {profile.name} · Target Elo {profile.elo}
            </small>
            <h2 aria-live="polite" aria-atomic="true">
              {end || (due ? profile.name + " to move" : "Your move")}
            </h2>
          </div>
        </div>
        <div>
          <h3>Move history</h3>
          <div className="history" ref={history}>
            <table aria-label="Move history">
              <tbody>
                {san.map(
                  (m, i) =>
                    i % 2 === 0 && (
                      <tr key={i}>
                        <th>{i / 2 + 1}.</th>
                        <td>{m}</td>
                        <td>{san[i + 1]}</td>
                        <td>
                          {i + 2 >= san.length && quality && (
                            <QualityBadge named quality={quality} />
                          )}
                        </td>
                      </tr>
                    ),
                )}
              </tbody>
            </table>
          </div>
          {game.evaluation &&
            last &&
            badge?.revision === moves.length &&
            !quality && <p>Move evaluation unavailable.</p>}
          <p
            role="status"
            className={notice ? "cross" : busy ? "loading" : undefined}
          >
            {busy && <Icon name="loading" />}
            {notice ||
              feedback ||
              (busy
                ? profile.name + " is thinking…"
                : due && !end
                  ? "Your move is saved. Retry from this position."
                  : "")}
          </p>
          {!busy && due && !end && (
            <button className="button" onClick={retry}>
              Retry turn
            </button>
          )}
        </div>
        {promotion && (
          <div>
            <h3>Promote pawn</h3>
            {(["q", "r", "b", "n"] as const).map((p) => (
              <button key={p} onClick={() => commit(promotion + p)}>
                {names[p]}
              </button>
            ))}
            <button className="button" onClick={() => promote(null)}>
              Cancel
            </button>
          </div>
        )}
        <div>
          <Toggle
            label="Commentary"
            on={game.commentary}
            change={() => preference("commentary")}
          />
          {game.commentary && game.lastObservation && (
            <blockquote>{game.lastObservation}</blockquote>
          )}
        </div>
        <div>
          <Toggle
            label="Tool activity"
            on={game.tools}
            change={() => preference("tools")}
          />
          {game.tools && (
            <div aria-live="polite">
              {events
                .filter((e) => busy || e.status === "complete")
                .map((e, i) => (
                  <p
                    key={i}
                    className={e.status === "started" ? "loading" : "check"}
                  >
                    <Icon name={e.status === "started" ? "loading" : "check"} />
                    {e.tool === "stockfish"
                      ? "Stockfish analysis"
                      : "Legal move lookup"}{" "}
                    {e.status === "started" ? "in progress" : "completed"}
                  </p>
                ))}
            </div>
          )}
        </div>
        <div className="options">
          <h3>Board options</h3>
          <button className="button" onClick={() => preference("flipped")}>
            <Icon name="flip" /> Flip board
          </button>
          <Toggle
            label="Coordinates"
            on={game.coordinates}
            change={() => preference("coordinates")}
          />
          <Toggle
            label="Move evaluation"
            on={game.evaluation}
            change={() => preference("evaluation")}
          />
        </div>
        <button className="button" onClick={leave}>
          Opponent roster
        </button>
        <button className="clear" onClick={clear}>
          <Icon name="trash" /> Clear saved activity
        </button>
      </aside>
    </div>
  );
}

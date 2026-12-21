import { useLayoutEffect, useRef, useState } from "react";
import {
  profiles,
  useRosterAvailability,
  type Profile,
} from "../../agent-api/roster";
import { turn, type Progress } from "../../agent-api/turn";
import { applyMove, outcome, replay } from "../../chess";
import { Roster } from "./Roster";
import { GamePanel } from "./panel";
import { defaults, key, readSlot, type Game } from "./save";

export default function Agents() {
  const { availability, recheck } = useRosterAvailability(() => leave());

  const [slot, display] = useState(readSlot);
  const current = useRef(slot);
  const [playing, play] = useState(false);
  const [notice, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [events, report] = useState<Progress[]>([]);
  const [replacement, confirm] = useState<{
    profile: Profile;
    raw: string | null;
  } | null>(null);
  const owner = useRef<(() => void) | null>(null);
  const generation = useRef(0);
  const request = useRef<AbortController | null>(null);
  function refresh(next = readSlot()) {
    current.current = next;
    display(next);
  }
  function leave(message = "") {
    generation.current++;
    request.current?.abort();
    request.current = null;
    owner.current?.();
    owner.current = null;
    play(false);
    setBusy(false);
    report([]);
    confirm(null);
    notify(message);
    refresh();
  }
  useLayoutEffect(() => {
    const hide = () => leave();
    const changed = (e: StorageEvent) => {
      if (e.key === key() || e.key === null)
        leave("Saved activity changed. Choose again.");
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("storage", changed);
      hide();
    };
  }, []);
  useLayoutEffect(() => {
    if (availability === "available") refresh();
  }, [availability]);
  function matches(raw: string | null, actual = readSlot()) {
    if (actual.raw !== raw || (actual.error && actual.raw === null)) {
      leave(actual.error || "Saved activity changed. Choose again.");
      return false;
    }
    return true;
  }
  function save(game: Game) {
    if (!owner.current || !matches(current.current.raw)) return false;
    try {
      const raw = JSON.stringify(game);
      localStorage.setItem(key(), raw);
      refresh({ raw, game, error: "" });
      return true;
    } catch {
      notify("Could not save this move. Check browser storage.");
      return false;
    }
  }
  function clear() {
    if (!owner.current || !matches(current.current.raw)) return;
    request.current?.abort();
    request.current = null;
    try {
      localStorage.removeItem(key());
      leave();
    } catch {
      leave("Could not clear saved activity.");
    }
  }
  function acquire(
    action: "start" | "resume" | "clear",
    expected: string | null,
    profile?: Profile,
  ) {
    if (!navigator.locks) {
      notify("Browser locking is unavailable. Saved activity is read-only.");
      return;
    }
    const token = ++generation.current;
    void navigator.locks
      .request(
        key(),
        { mode: "exclusive", ifAvailable: true },
        async (lock) => {
          if (generation.current !== token) return;
          if (!lock) {
            notify("This game is open in another tab.");
            return;
          }
          const actual = readSlot();
          if (!matches(expected, actual)) return;
          refresh(actual);
          let release!: () => void;
          const held = new Promise<void>((resolve) => {
            release = resolve;
          });
          owner.current = release;
          notify("");
          confirm(null);
          if (action === "clear") {
            clear();
            return;
          }
          if (action === "start" && profile) {
            const old = current.current.game;
            const prefs = Object.fromEntries(
              Object.keys(defaults).map((k) => [
                k,
                old?.[k as keyof typeof defaults] ??
                  defaults[k as keyof typeof defaults],
              ]),
            );
            if (
              !save({
                ...defaults,
                ...prefs,
                version: 1,
                gameId: crypto.randomUUID(),
                agentId: profile.id,
                color: "w",
                moves: [],
                revision: 0,
                lastObservation: null,
              })
            ) {
              release();
              owner.current = null;
              return;
            }
          }
          if (current.current.game) {
            play(true);
            await held;
          }
        },
      )
      .catch(() => {
        if (generation.current === token)
          leave("Browser locking is unavailable. Saved activity is read-only.");
      });
  }
  async function reply() {
    const game = current.current.game;
    if (
      !owner.current ||
      request.current ||
      !game ||
      !matches(current.current.raw)
    )
      return;
    const position = replay(game.moves);
    if (position.turn() !== "b" || outcome(position)) return;
    const active = new AbortController();
    request.current = active;
    setBusy(true);
    notify("");
    report([]);
    const timer = window.setTimeout(() => {
      if (request.current !== active) return;
      active.abort();
      request.current = null;
      setBusy(false);
      notify("Reply timed out. Your move is saved.");
      recheck();
    }, 330000);
    try {
      const result = await turn(
        game.agentId,
        game.moves,
        active.signal,
        (event) => {
          if (request.current === active) {
            report((list) => [
              ...list.filter((entry) => entry.tool !== event.tool),
              event,
            ]);
          }
        },
      );
      if (
        request.current !== active ||
        !owner.current ||
        !matches(current.current.raw)
      )
        return;
      const latest = current.current.game;
      if (
        !latest ||
        latest.gameId !== game.gameId ||
        latest.moves !== game.moves
      )
        return;
      if (result.event === "error") {
        notify("Agent could not finish the turn. Your move is saved.");
        return;
      }
      const words = new Set(result.about.match(/\w+(?:=[NBRQ])?/g));
      if (position.moves().some((san) => words.has(san.replace(/[+#]$/, ""))))
        throw Error("Candidate move in observation");
      applyMove(position, result.move);
      save({
        ...latest,
        revision: latest.revision + 1,
        moves: [...latest.moves, result.move],
        lastObservation: result.about,
      });
    } catch {
      if (request.current === active) {
        notify("Reply interrupted. Your move is saved.");
        recheck();
      }
    } finally {
      window.clearTimeout(timer);
      active.abort();
      if (request.current === active) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  const game = slot.game;
  if (availability === "available" && playing && game)
    return (
      <GamePanel
        game={game}
        busy={busy}
        events={events}
        notice={notice}
        retry={reply}
        clear={clear}
        leave={() => leave()}
        preference={(pref) => {
          if (current.current.game === game)
            save({ ...game, [pref]: !game[pref], revision: game.revision + 1 });
        }}
        move={(uci) => {
          if (current.current.game !== game || request.current) return;
          const board = replay(game.moves);
          if (board.turn() !== "w") return;
          applyMove(board, uci);
          if (
            save({
              ...game,
              moves: [...game.moves, uci],
              revision: game.revision + 1,
            })
          ) {
            notify("");
            if (!outcome(board)) void reply();
          }
        }}
      />
    );
  return (
    <Roster
      availability={availability}
      onSelectionChange={() => confirm(null)}
      actions={(selection) => (
        <div>
          {(notice || slot.error) && (
            <p role="status">{notice || slot.error}</p>
          )}
          {game && (
            <button
              className="button"
              onClick={() => acquire("resume", slot.raw)}
            >
              Resume {profiles.find((p) => p.id === game.agentId)?.name}
            </button>
          )}
          {selection && !slot.error && (
            <button
              className="button"
              onClick={() =>
                game
                  ? confirm({ profile: selection, raw: slot.raw })
                  : acquire("start", slot.raw, selection)
              }
            >
              Start with {selection.name}
            </button>
          )}
          {replacement && (
            <div role="group" aria-label="Replace saved game">
              <p>
                Replace your saved game against{" "}
                {profiles.find((p) => p.id === game?.agentId)?.name}?
              </p>
              <button className="button" onClick={() => confirm(null)}>
                Cancel
              </button>
              <button
                className="button"
                onClick={() =>
                  acquire("start", replacement.raw, replacement.profile)
                }
              >
                Replace game
              </button>
            </div>
          )}
          {slot.raw !== null && (
            <button
              className="button"
              onClick={() => acquire("clear", slot.raw)}
            >
              Clear saved activity
            </button>
          )}
        </div>
      )}
    />
  );
}

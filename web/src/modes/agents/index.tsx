import { useEffect, useMemo, useRef, useState } from "react";
import { Board } from "../../board";
import { StorageNotice, Toggle } from "../../app/controls";
import { Icon } from "../../app/Icon";
import useEvaluation from "../../analysis";
import { clearRecord, readRecord, writeRecord } from "../../storage";
import { replay } from "../../rules";
import { profiles, requestReply, safeProse, type Progress } from "./api";
import { useAccess } from "./access";

type Game = { id: string; moves: string[]; observation: string | null };
const defaults = {
  game: null as Game | null,
  coordinates: true,
  evaluation: true,
  flipped: false,
  commentary: true,
  tools: true,
};
type Save = typeof defaults;
function valid(raw: unknown) {
  const s = raw as Save;
  if (
    !s ||
    !Object.keys(defaults).every(
      (k) => k === "game" || typeof s[k as keyof Save] === "boolean",
    )
  )
    return false;
  if (s.game === null) return true;
  const g = s.game;
  if (
    !g ||
    !profiles.some((p) => p.id === g.id) ||
    !Array.isArray(g.moves) ||
    !(g.observation === null || safeProse(g.observation))
  )
    return false;
  try {
    replay(undefined, g.moves);
    return true;
  } catch {
    return false;
  }
}
const styles = [
  "Impulsive attacks",
  "Inventive sacrifices",
  "Rapid development",
  "Patient defense",
  "Straight exchanges",
  "Tactical combinations",
  "Attacking initiative",
  "Calculated counterattacks",
  "Positional pressure",
  "Complex tactics",
  "Precise endgames",
  "Adaptive play",
];
const portrait = (id: string) => (
  <img className="art" alt="" src={"./assets/agents/" + id + "-portrait.png"} />
);

export default function Agents() {
  const [saved, setSaved] = useState(() =>
    readRecord("agents", valid, defaults),
  );
  const latest = useRef(saved);
  const [playing, play] = useState(false);
  const [replace, setReplace] = useState<string | null>(null);
  const [selected, select] = useState<string | null>(null);
  const [promotion, promote] = useState<string[]>([]);
  const [failed, fail] = useState(false);
  const [events, setEvents] = useState<Progress[]>([]);
  const confirmation = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const attempt = useRef<AbortController | null>(null);
  const game = saved.game;
  const position = useMemo(() => replay(undefined, game?.moves ?? []), [game]);
  const quality = useEvaluation(
    undefined,
    game?.moves ?? [],
    playing && saved.evaluation,
  );
  const profile = profiles.find((p) => p.id === game?.id);
  function save(patch: Partial<Save>) {
    latest.current = { ...latest.current, ...patch };
    writeRecord("agents", latest.current);
    setSaved(latest.current);
  }
  function cancel() {
    attempt.current?.abort();
    attempt.current = null;
  }
  function browse() {
    cancel();
    play(false);
    setReplace(null);
    fail(false);
    select(null);
    promote([]);
    setEvents([]);
  }
  const access = useAccess(browse);
  useEffect(() => cancel, []);
  function restoreExternal(next: Save) {
    browse();
    latest.current = next;
    setSaved(next);
  }
  useEffect(() => {
    const key = "chesscape:" + new URL(".", location.href).pathname + ":agents";
    const changed = (event: StorageEvent) => {
      if (event.key !== null && event.key !== key) return;
      const next = readRecord("agents", valid, defaults);
      if (JSON.stringify(next) !== JSON.stringify(latest.current))
        restoreExternal(next);
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  useEffect(() => {
    if (replace) confirmation.current?.focus({ preventScroll: true });
    else if (playing) panel.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [replace, playing]);
  async function reply(pending: Game) {
    if (attempt.current || latest.current.game !== pending) return;
    const pos = replay(undefined, pending.moves);
    if (pos.outcome || pos.turn !== "b") return;
    const controller = new AbortController();
    attempt.current = controller;
    const owns = () =>
      attempt.current === controller && latest.current.game === pending;
    const timeout = window.setTimeout(() => controller.abort(), 195000);
    fail(false);
    setEvents([]);
    try {
      const result = await requestReply(
        pending.id,
        pending.moves,
        (event) => {
          if (owns()) setEvents((list) => [...list, event]);
        },
        controller.signal,
      );
      if (!owns()) return;
      controller.signal.throwIfAborted();
      // A different tab may have written before its storage event arrived here.
      const current = readRecord("agents", valid, defaults);
      if (JSON.stringify(current.game) !== JSON.stringify(pending)) {
        restoreExternal(current);
        return;
      }
      latest.current = current;
      save({
        game: {
          ...pending,
          moves: [...pending.moves, result.move],
          observation: result.about,
        },
      });
    } catch {
      if (owns() && (await access.check.current(true)) && owns()) fail(true);
    } finally {
      window.clearTimeout(timeout);
      if (attempt.current === controller) attempt.current = null;
    }
  }
  function start(id: string) {
    browse();
    save({ game: { id, moves: [], observation: null } });
    play(true);
  }
  function resume() {
    if (!game) return;
    play(true);
    void reply(game);
  }
  function commit(move: string) {
    if (
      !game ||
      game !== latest.current.game ||
      position.turn !== "w" ||
      !position.legal.includes(move)
    )
      return;
    const next = { ...game, moves: [...game.moves, move] };
    select(null);
    promote([]);
    save({ game: next });
    void reply(next);
  }
  function closePromotion(move?: string) {
    const square = move ? move.slice(2, 4) : selected;
    if (move) commit(move);
    else promote([]);
    panel.current
      ?.querySelector<HTMLButtonElement>('[data-square="' + square + '"]')
      ?.focus();
  }
  function choose(square: string) {
    if (position.turn !== "w" || promotion.length || position.outcome) return;
    const choices = position.legal.filter((m) =>
      m.startsWith(selected + square),
    );
    if (choices.length > 1) promote(choices);
    else if (choices.length) commit(choices[0]);
    else
      select(
        square !== selected && position.legal.some((m) => m.startsWith(square))
          ? square
          : null,
      );
  }
  if (!access.online || !playing || !game || !profile)
    return (
      <>
        <StorageNotice />
        {access.online &&
          (replace && profile ? (
            <div className="notice">
              <div>
                <h3>Replace your game against {profile.name}?</h3>
                <p>
                  Starting with {profiles.find((p) => p.id === replace)?.name}{" "}
                  clears the saved game.
                </p>
              </div>
              <div className="row">
                <button
                  ref={confirmation}
                  className="primary"
                  onClick={() => start(replace)}
                >
                  Replace game
                </button>
                <button onClick={() => setReplace(null)}>Cancel</button>
              </div>
            </div>
          ) : profile ? (
            <div className="notice">
              <div>
                <div className="meta">
                  {access.restored ? "Access restored" : "Saved game"}
                </div>
                <h3>
                  {profile.name} · {profile.elo} Elo
                </h3>
              </div>
              <button className="primary" onClick={resume}>
                Resume {profile.name}
              </button>
            </div>
          ) : (
            <p className="bar">Choose an opponent to start a game.</p>
          ))}
        <div className="cards">
          {profiles.map((p, i) => (
            <article
              className={
                "profile " +
                (access.online && (replace ?? game?.id) === p.id
                  ? "chosen"
                  : "")
              }
              key={p.id}
            >
              <div className="between">
                <div>
                  <div className="meta">{p.elo} Elo</div>
                  <h2>{p.name}</h2>
                </div>
                {portrait(p.id)}
              </div>
              <p>{styles[i]}</p>
              {access.online && (
                <button
                  disabled={!!replace}
                  onClick={() =>
                    game?.id === p.id
                      ? resume()
                      : game
                        ? setReplace(p.id)
                        : start(p.id)
                  }
                >
                  {game?.id === p.id ? "Resume " : "Play "}
                  {p.name}
                </button>
              )}
            </article>
          ))}
        </div>
      </>
    );
  const pending = position.turn === "b" && !position.outcome;
  const history = position.game.history();
  const offset = 2 * Math.floor((history.length - 1) / 2);
  const observation = game.observation ?? profile.intro;
  return (
    <div
      className="play"
      ref={panel}
      tabIndex={-1}
      aria-label="Agent game"
      role="group"
    >
      <Board
        placement={position.placement}
        selected={selected}
        destinations={position.legal
          .filter((m) => selected && m.startsWith(selected))
          .map((m) => m.slice(2, 4))}
        coordinates={saved.coordinates}
        flipped={saved.flipped}
        lastMove={position.lastMove}
        quality={quality}
        onSelect={choose}
      />
      <aside>
        <StorageNotice />
        <section className="stack" aria-live="polite">
          <div className="between">
            <div className="stack">
              <div className="meta">
                {profile.name} · {profile.elo} Elo
              </div>
              <h2 className="turn">
                {pending && !failed && <i className="loading" />}
                {position.outcome ?? (pending ? "Agent turn" : "Your turn")}
              </h2>
            </div>
            {portrait(profile.id)}
          </div>
          <p className="inline">
            {history.length > 0 && (
              <code>
                {1 + offset / 2}. {history.slice(offset).join(" ")}
              </code>
            )}
            {pending ? "Reply pending" : "You play White"}
          </p>
          {!!promotion.length && (
            <div className="row" role="group" aria-label="Promote pawn">
              {promotion.map((m) => (
                <button
                  key={m}
                  autoFocus={m[4] === "q"}
                  onClick={() => closePromotion(m)}
                >
                  {{ q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }[m[4]]}
                </button>
              ))}
              <button onClick={() => closePromotion()}>Cancel</button>
            </div>
          )}
          {failed && (
            <>
              <p className="feedback error">
                Reply interrupted. Your move is saved.
              </p>
              <button className="primary" onClick={() => void reply(game)}>
                <Icon name="reset" />
                Retry
              </button>
            </>
          )}
        </section>
        <section>
          <Toggle
            label="Agent commentary"
            checked={saved.commentary}
            onChange={() => save({ commentary: !saved.commentary })}
          />
          {saved.commentary && observation && (
            <div className="quote">“{observation}”</div>
          )}
          <Toggle
            label="Show tool activity"
            checked={saved.tools}
            onChange={() => save({ tools: !saved.tools })}
          />
          {saved.tools &&
            events.map((event, i) => (
              <div className="event" key={i}>
                {event.tool === "stockfish" ? "Stockfish" : "Legal moves"}
                <span className={event.status === "complete" ? "ok" : ""}>
                  {event.status === "complete" ? (
                    <>
                      <Icon name="check" />
                      Complete
                    </>
                  ) : (
                    "Started"
                  )}
                </span>
              </div>
            ))}
        </section>
        <section className="stack">
          <button onClick={browse}>Browse opponents</button>
        </section>
        <section className="options">
          <Toggle
            label="Board coordinates"
            checked={saved.coordinates}
            onChange={() => save({ coordinates: !saved.coordinates })}
          />
          <Toggle
            label="Move evaluation"
            checked={saved.evaluation}
            onChange={() => save({ evaluation: !saved.evaluation })}
          />
          <div className="actions">
            <button onClick={() => save({ flipped: !saved.flipped })}>
              <Icon name="flip" />
              Flip board
            </button>
            <button
              onClick={() => {
                browse();
                clearRecord("agents");
                latest.current = defaults;
                setSaved(defaults);
              }}
            >
              <Icon name="reset" />
              Clear game
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}

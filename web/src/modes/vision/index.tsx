import { useState } from "react";
import { Board } from "../../board";
import { StorageNotice, Toggle } from "../../app/controls";
import { Icon } from "../../app/Icon";
import { clearRecord, readRecord, writeRecord } from "../../storage";
import { defaults, flip, guess, isLight, orient, orientations, validSession, type Session } from "./session";

export default function Vision() {
  const [session, setSession] = useState(() => readRecord("vision", validSession, defaults));
  const [selectionNumber, setSelectionNumber] = useState(0);
  function select(square: string) {
    setSelectionNumber(number => number + 1);
    save(guess(session, square));
  }
  function save(next: Session) {
    writeRecord("vision", next);
    setSession(next);
  }
  return (
    <div className="play">
      <Board placement="8/8/8/8/8/8/8/8" flipped={session.flipped}
        coordinates={session.coordinates} onSelect={select} />
      <aside>
        <StorageNotice />
        <section className="stack" aria-live="polite" aria-atomic="true">
          <div className="meta">Find this square</div>
          <div className={"target" + (isLight(session.target) ? " light" : "")}>{session.target}</div>
          {session.missed || session.solved > 0 ? (
            <div className="feedback">
              <span className={session.missed ? "warn" : "ok"}><Icon name={session.missed ? "warning" : "check"} /></span>
              {session.missed && selectionNumber > 0 && (
                <span className="sr-only">Selection {selectionNumber}. </span>
              )}
              {session.missed ? "Try " + session.target + " again." : "Correct. Find the next square."}
            </div>
          ) : <p>Select the matching square.</p>}
        </section>
        <section className="stack">
          <div className="meta">Session</div>
          <div className="score">{session.firstTry} <span>/ {session.solved}</span></div>
          <p>First-try solves / targets solved</p>
        </section>
        <section className="stack">
          <div className="meta">
            Orientation{session.orientation === "Random" && (" · " + (session.flipped ? "Black" : "White") + " at bottom")}
          </div>
          <div className="segments" role="group" aria-label="Orientation">
            {orientations.map(side => (
              <button key={side} aria-pressed={session.orientation === side}
                onClick={() => save(orient(session, side))}>{side}</button>
            ))}
          </div>
        </section>
        <section className="options">
          <Toggle label="Board coordinates" checked={session.coordinates}
            onChange={() => save({ ...session, coordinates: !session.coordinates })} />
          <div className="actions">
            <button onClick={() => save(flip(session))}><Icon name="flip" />Flip board</button>
            <button onClick={() => { clearRecord("vision"); setSelectionNumber(0); setSession(defaults); }}>
              <Icon name="reset" />Clear session
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}

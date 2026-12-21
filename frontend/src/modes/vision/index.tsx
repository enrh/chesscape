import { useState } from "react";
import { Board } from "../../board";
import { Icon, Toggle } from "../../app/controls";
import { readRecord, storageKey } from "../../app/storage";
import { guess, initial, newSession, orientations, tileColor, validate, type Session } from "./model";

export default function Vision() {
  const [load] = useState(() => readRecord("vision", validate));
  const [session, setSession] = useState(load.record ?? initial);
  const [warning, warn] = useState(load.error);
  const blocked = warning.startsWith("Saved activity");
  const temporary = "Storage is unavailable. This activity is temporary.";
  function save(next: Session) {
    if (blocked) return;
    const record = { ...next, revision: session.revision + 1 };
    try {
      localStorage.setItem(storageKey("vision"), JSON.stringify(record));
    } catch {
      warn(temporary);
    }
    setSession(record);
  }
  function clear() {
    if (!confirm("Clear saved Vision activity and preferences?")) return;
    try {
      localStorage.removeItem(storageKey("vision"));
      warn("");
    } catch {
      warn(temporary);
    }
    setSession(initial);
  }
  return (
    <div className="layout">
      <Board pieces={{}} flipped={session.flipped} coordinates={session.coordinates}
        disabled={blocked} onSquare={square => save(guess(session, square))} />
      <aside>
        <div><small>Vision practice</small><h2>Find the square</h2></div>
        {warning && <p role="alert">{warning}</p>}
        <div className="target" role="status" aria-live="polite" aria-atomic="true">
          <div className={"tile " + tileColor(session.target)}>{session.target}</div>
          <div><h3>Score</h3><strong>{session.correct} / {session.attempts}</strong>
            {session.feedback === "correct" && <p className="check"><Icon name="check" />Previous square correct</p>}
            {session.feedback === "miss" && <p className="alert"><Icon name="alert" />Try again</p>}
          </div>
        </div>
        <div><h3>Starting orientation</h3>
          <div className="actions" role="group" aria-label="Starting orientation">
            {orientations.map(side => <button key={side} disabled={blocked}
              aria-pressed={side === session.orientation}
              className={side === session.orientation ? "button choice" : "button"}
              onClick={() => save({ ...session, orientation: side })}>
              {side === session.orientation && <Icon name="ok" />}{side}
            </button>)}
          </div>
          <p>{session.orientation === "Random" ? "Random picks a side once at the start of your session." : "Orientation stays fixed until you flip the board."}</p>
          <div className="actions"><button className="button primary" disabled={blocked}
            onClick={() => save(newSession(session))}>New session</button></div>
        </div>
        <div className="options"><h3>Board options</h3>
          <p>{session.flipped ? "Black" : "White"} at bottom</p>
          <div className="actions"><button className="button" disabled={blocked}
            onClick={() => save({ ...session, flipped: !session.flipped })}><Icon name="flip" />Flip board</button></div>
          <Toggle label="Coordinates" disabled={blocked} on={session.coordinates}
            change={() => save({ ...session, coordinates: !session.coordinates })} />
        </div>
        <button className="clear" onClick={clear}><Icon name="trash" />Clear saved activity</button>
      </aside>
    </div>
  );
}

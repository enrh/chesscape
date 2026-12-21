import { useState, type ReactNode } from "react";
import {
  profiles,
  type Availability,
  type Profile,
} from "../../agent-api/roster";
import { Icon } from "../../app/controls";
import "./roster.css";

export function Roster({
  availability,
  actions,
  onSelectionChange,
}: {
  availability: Availability;
  onSelectionChange?: () => void;
  actions?: (selection: Profile | null) => ReactNode;
}) {
  const [expanded, expand] = useState<Profile | null>(null);
  const [selection, select] = useState<Profile | null>(null);
  const available = availability === "available";
  return (
    <div className="roster agent-roster">
      <h2>{available ? "Choose an opponent" : "Opponent roster"}</h2>
      {!available && (
        <>
          <p role="status" className="cross">
            <Icon name="cross" />
            {availability === "checking"
              ? "Checking API availability"
              : "API unavailable"}
          </p>
          <p>
            Browse all twelve opponents. Your saved game stays in this browser.
          </p>
        </>
      )}
      {available && actions?.(selection)}
      <div className="cards">
        {profiles.map((profile) => (
          <div key={profile.id} className="agent-entry">
            <button
              className={
                "card" + (available && selection === profile ? " chosen" : "")
              }
              aria-expanded={expanded === profile}
              aria-controls={"profile-" + profile.id}
              onClick={() => expand(expanded === profile ? null : profile)}
            >
              <img
                className="portrait"
                width="62"
                height="62"
                src={profile.portrait}
                alt=""
              />
              <span>
                <strong>{profile.name}</strong>
                <code>Target Elo {profile.elo}</code>
                <span>{profile.tactics}</span>
              </span>
            </button>
            <div
              id={"profile-" + profile.id}
              hidden={expanded !== profile}
              className="agent-details"
            >
              <img
                className="portrait"
                width="138"
                src={profile.fullBody}
                alt={profile.appearance}
              />
              <p>“{profile.intro}”</p>
              <p>{profile.about}</p>
              <dl>
                {[
                  ["Voice", profile.voice],
                  ["Strategy", profile.strategy],
                  ["Common mistake", profile.commonMistake],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {available && (
                <button
                  className="button"
                  aria-pressed={selection === profile}
                  onClick={() => {
                    if (selection !== profile) onSelectionChange?.();
                    select(profile);
                  }}
                >
                  {selection === profile ? "Selected" : "Select"} {profile.name}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

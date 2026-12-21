import { useEffect, useState, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { readRecord, writeRecord } from "../storage";
import { Icon } from "./Icon";
import "./style.css";

const labels = {
  open: "Open Board",
  vision: "Vision",
  puzzles: "Puzzles",
  agents: "Agents",
} as const;
type Mode = keyof typeof labels;
const modes = Object.keys(labels) as Mode[];
const modules = import.meta.glob<{ default: ComponentType }>(
  "../modes/*/index.tsx",
  { eager: true },
);
function resolveMode(): Mode {
  const hash = location.hash.slice(1) as Mode;
  return modes.includes(hash)
    ? hash
    : readRecord<Mode>(
        "last-tab",
        (value) => modes.includes(value as Mode),
        "open",
      );
}
function App() {
  const [mode, setMode] = useState(resolveMode);
  useEffect(() => {
    const navigate = () => {
      setMode(resolveMode());
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    writeRecord("last-tab", mode);
    document.title = labels[mode] + " · Chesscape";
  }, [mode]);
  const ModeView = modules["../modes/" + mode + "/index.tsx"]?.default;
  return (
    <>
      <header>
        <div className="wrap">
          <img src="./assets/logo.svg" alt="Chesscape" />
          <nav aria-label="Modes">
            {modes.map((id) => (
              <a
                key={id}
                href={"#" + id}
                onClick={(event) => {
                  if (
                    event.button === 0 &&
                    !event.ctrlKey &&
                    !event.metaKey &&
                    !event.shiftKey &&
                    !event.altKey
                  )
                    writeRecord("last-tab", id);
                }}
                aria-current={mode === id ? "page" : undefined}
              >
                <Icon name={id === "agents" ? "roster" : id} />
                {labels[id]}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap">
        <h1>{labels[mode]}</h1>
        {ModeView && <ModeView key={mode} />}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // Static hosting still works when the browser denies offline storage.
  });
}

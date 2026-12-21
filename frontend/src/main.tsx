import { createRoot } from "react-dom/client";
import { useEffect, useState, type ComponentType } from "react";
import { Icon } from "./app/controls";
import "./style.css";
import { Distribution } from "./app/Distribution";
const modes = import.meta.glob<{ default: ComponentType }>(
  "./modes/*/index.tsx",
  { eager: true },
);
const pages = [
  ["open", "Open Board", "board"],
  ["vision", "Vision", "vision"],
  ["puzzles", "Puzzles", "puzzle"],
  ["agents", "Agents", "agents"],
];
function route() {
  return (
    location.hash
      .slice(1)
      .replace(/^\/?open-board$/, "open")
      .replace(/^\//, "") || "open"
  );
}
function App() {
  const [id, setId] = useState(route);
  useEffect(() => {
    const update = () => setId(route());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const page = pages.find(([key]) => key === id) || pages[0];
  const Mode = modes["./modes/" + page[0] + "/index.tsx"]?.default;
  return (
    <>
      <header>
        <img src="./assets/logo.svg" alt="Chesscape" width="152" />
      </header>
      <main>
        <section>
          <nav aria-label="Activities">
            {pages.map(([key, title, icon]) => (
              <a
                key={key}
                href={"#" + (key === "open" ? "open-board" : key)}
                aria-current={page[0] === key ? "page" : undefined}
              >
                <Icon name={icon} />
                {title}
              </a>
            ))}
          </nav>
          <h1>{page[1]}</h1>
          {Mode && <Mode key={id} />}
        </section>
      </main>
      {import.meta.env.PROD && <Distribution />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

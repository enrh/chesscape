import type { ModeContext } from "../../app/context";
import { action, clearControl, toggle } from "../../app/controls";
import { icon } from "../../app/icons";
import { Board } from "../../board";
import { answer, dark, sides, start, valid } from "./session";
import "./vision.css";

export function mount(ctx: ModeContext) {
  const saved = ctx.store.read();
  let state = valid(saved) ? saved : start();
  if (!valid(saved)) ctx.store.write(state);
  const board = new Board(ctx.board, {
    activate(square) {
      if (state.ended) return;
      state = answer(state, square);
      ctx.store.write(state);
      render();
      announcement.textContent = (state.last ? "Correct." : "Incorrect.") + " Find " + state.target + ".";
    },
    move() {},
  });
  const announcement = document.createElement("p");
  announcement.className = "sr-only";
  announcement.role = "status";
  function render() {
    board.update({ orientation: state.orientation, coordinates: state.coordinates, pieces: {} });
    for (const cell of ctx.board.querySelectorAll("button")) cell.disabled = state.ended;
    const isDark = dark(state.target);
    ctx.panel.innerHTML = `
      ${state.ended ? "<h2>Session ended</h2>" : `<div class="target-row"><strong class="target ${isDark ? "dark" : ""}">${state.target}</strong>
        <div><h3>Find the square</h3><h2>${isDark ? "Dark" : "Light"} square</h2></div></div>`}
      <div><h3>${state.ended ? "Session score" : "Current session"}</h3>
        <div class="row score"><span>Correct</span><strong>${state.hits} <small>/ ${state.attempts}</small></strong></div>
        <div class="row"><span>Last answer</span>${state.last === null ? "<span>—</span>" :
          state.last ? '<span class="ok">' + icon("check") + 'Correct</span>' : '<span class="error">' + icon("error") + 'Incorrect</span>'}</div></div>
      <div><h3>Practice side</h3><div class="segments vision-sides" role="group" aria-label="Practice side">
        ${sides.map(side => `<button data-action="${side}" aria-pressed="${state.side === side}"><span class="${state.side === side ? "chosen" : ""}">${state.side === side ? icon("check") : ""}${side}</span></button>`).join("")}</div></div>
      <div><h3>Board options</h3>${toggle("Coordinates", "coordinates", state.coordinates)}
        <div class="actions">${action("Flip board", "flip")}${state.ended ? action("Start session", "start", "arrow") : action("End session", "end", "stop")}</div></div>${clearControl}`;
    ctx.panel.append(announcement);
  }
  ctx.panel.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const id = event.target.closest<HTMLElement>("[data-action]")?.dataset.action;
    if (!id) return;
    const side = sides.find(side => side === id);
    if (side) {
      if (side === state.side) return;
      state = start(side, state.coordinates);
    } else if (id === "start") state = start(state.side, state.coordinates);
    else if (id === "end") state.ended = true;
    else if (id === "coordinates") state.coordinates = !state.coordinates;
    else if (id === "flip") state.orientation = state.orientation === "white" ? "black" : "white";
    else if (id === "clear") state = start();
    if (id === "clear") ctx.store.clear();
    else ctx.store.write(state);
    announcement.textContent = "";
    render();
    const next = id === "start" ? "end" : id === "end" ? "start" : id;
    ctx.panel.querySelector<HTMLElement>(`[data-action="${next}"]`)?.focus({ preventScroll: true });
  }, { signal: ctx.signal });
  render();
}

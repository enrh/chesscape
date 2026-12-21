import profiles from "../../../../docs/design/agents.json";
import type { ModeContext } from "../../app/context";
import { icon } from "../../app/icons";
import type { Availability } from "../../agents/ready";
import "./roster.css";

export const agents = profiles;
export type Agent = (typeof agents)[number];

export function renderRoster(
  ctx: ModeContext,
  onSelect?: (agent: Agent) => void,
) {
  const record = () => {
    const value = ctx.store.read();
    return value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  };
  let selected =
    agents.find((agent) => agent.id === record().selectedId) ?? agents[0];
  const layout = ctx.panel.parentElement!;
  layout.classList.add("agents-roster");
  ctx.board.hidden = true;
  ctx.panel.innerHTML = `
    <div><h2>Opponent roster</h2><p class="availability" role="status"></p></div>
    <div class="people"></div>
    <section class="profile" aria-label="Selected profile"></section>
    <div class="roster-actions"></div>`;
  const people = ctx.panel.querySelector<HTMLElement>(".people")!;
  const profile = ctx.panel.querySelector<HTMLElement>(".profile")!;
  const status = ctx.panel.querySelector<HTMLElement>(".availability")!;
  const actions = ctx.panel.querySelector<HTMLElement>(".roster-actions")!;
  function showProfile() {
    for (const button of people.querySelectorAll("button")) {
      const active = button.dataset.id === selected.id;
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("active", active);
    }
    profile.innerHTML = `
      <img class="agent-figure" src="${selected.artwork.figure}" alt="${selected.appearance}">
      <div><div class="turn"><img data-portrait src="${selected.artwork.portrait}" alt="">
      <div><h3>Selected profile</h3><h2>${selected.name} <small>${selected.elo} Elo</small></h2></div></div>
      <p>${selected.about}</p><blockquote>${selected.intro}</blockquote></div>`;
  }
  for (const agent of agents) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "person";
    button.dataset.id = agent.id;
    button.innerHTML = `<img data-portrait src="${agent.artwork.portrait}" alt="">
      <strong>${agent.name}</strong><small>${agent.elo}</small>`;
    button.onclick = () => {
      selected = agent;
      ctx.store.write({ ...record(), selectedId: agent.id });
      showProfile();
      onSelect?.(agent);
    };
    people.append(button);
  }
  showProfile();
  return {
    actions,
    get selected() {
      return selected;
    },
    setAvailability(state: Availability) {
      const labels = {
        unknown: "Checking availability. Browse all 12 opponents.",
        unavailable: "API unavailable. Browse all 12 opponents.",
        available: "API available. Choose an opponent.",
      };
      const symbol =
        state === "available"
          ? "check"
          : state === "unknown"
            ? "pending"
            : "offline";
      status.innerHTML = icon(symbol) + labels[state];
      actions.hidden = state !== "available";
    },
    leave() {
      layout.classList.remove("agents-roster");
      ctx.board.hidden = false;
    },
  };
}

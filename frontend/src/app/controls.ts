import { icon } from "./icons";
export const action = (label: string, id: string, glyph = id) =>
  `<button class="button" data-action="${id}">${icon(glyph)}${label}</button>`;
export const toggle = (label: string, id: string, on: boolean) =>
  `<button class="row switch-row" role="switch" aria-checked="${on}" data-action="${id}">${label}<i data-switch="${on ? "on" : "off"}"></i></button>`;
export const clearControl = `<div class="foot"><button class="clear" data-action="clear">${icon("clear")}Clear activity</button></div>`;

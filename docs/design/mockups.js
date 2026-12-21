// Static design samples. Only section links navigate.
const icons = {
  open: "M3 3H21V21H3ZM3 12H21M12 3V21M3 3L12 12M12 12L21 21",
  vision: "M2 12Q12-4 22 12Q12 28 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12",
  puzzles: "M4 4H10A3 3 0 1 1 16 4H20V10A3 3 0 1 0 20 16V20H14A3 3 0 1 0 8 20H4V14A3 3 0 1 1 4 8Z",
  agents: "M12 2V6M4 6H20V20H4ZM1 12H4M20 12H23M9 11V14M15 11V14",
  book: "M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6ZM12 6V20",
  clear: "M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17",
  reset: "M4 4V10H10M4 10A8.4 8.4 0 1 1 5 17",
  flip: "M3 8H20L15 3M21 16H4L9 21",
  stop: "M5 5H19V19H5Z",
  arrow: "M3 12H21M14 5L21 12L14 19",
  back: "M21 12H3M10 5L3 12L10 19",
  down: "M6 9L12 15L18 9",
  check: "M4 12L9 17L20 6",
  error: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V13M12 16V16.2",
  pending: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L15 14",
  offline: "M3 3L21 21M5 8Q3 9 2 10M9 6Q16 4 22 10M5 14Q9 10 12 12M18 13L19 14M10 18Q12 16 14 18"
};
const icon = id => `<svg class="icon ${id}" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[id]}"/></svg>`;
const modes = {open: "Open Board", vision: "Vision", puzzles: "Puzzles", agents: "Agents"};
for (const screen of document.querySelectorAll(".screen")) {
  const current = screen.id === "game" ? "agents" : screen.id;
  const tabs = Object.entries(modes).map(([id, name]) =>
    `<a href="#${id}" ${id === current ? 'aria-current="page"' : ""}>${icon(id)}${name}</a>`);
  screen.insertAdjacentHTML("afterbegin", `<header><img src="assets/logo.svg" alt="Chesscape">
    <nav aria-label="Modes">${tabs.join("")}</nav></header>`);
}

const people = [
  ["Pip", 800, "111101101111100"], ["Patch", 950, "111101101111100"],
  ["Kite", 1100, "101101110101101"], ["Mica", 1250, "101111111101101"],
  ["Rivet", 1400, "110101110101101"], ["Juno", 1550, "111001001101111"],
  ["Flint", 1700, "111100110100100"], ["Nyx", 1850, "101111111111101"],
  ["Sable", 2000, "111100111001111"], ["Cipher", 2150, "111100100100111"],
  ["Vesper", 2300, "101101101101010"], ["Axiom", 2400, "010101111101101"]
];
document.querySelector(".people").innerHTML = people.map(([name, elo]) =>
  `<div class="person ${name === "Pip" ? "active" : ""}">
    <span data-portrait="${name}"></span><b>${name}</b><small>${elo}</small>
   </div>`).join("");
// Temporary pixel initials occupy the eventual square avatar slots.
for (const portrait of document.querySelectorAll("[data-portrait]")) {
  const [, , pixels] = people.find(([name]) => name === portrait.dataset.portrait);
  const path = Array.from(pixels, (bit, i) => bit === "1" ? `M${i % 3 + 3} ${Math.floor(i / 3) + 2}h1v1h-1Z` : "").join("");
  portrait.innerHTML = `<svg viewBox="0 0 9 9" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;
}

for (const options of document.querySelectorAll("[data-options]")) {
  const mode = options.dataset.options;
  const fields = ["Coordinates"];
  if (mode === "standard") fields.unshift("Move validation");
  if (mode !== "vision") fields.push("Move evaluation");
  const settings = fields.map(field =>
    `<div class="row">${field}<i data-switch="${field === "Move evaluation" && mode !== "standard" ? "off" : "on"}"></i></div>`);
  options.innerHTML = `<h3>Board options</h3>${settings.join("")}
    <div class="actions">
      <span class="button">${icon("flip")}Flip board</span>
      <span class="button">${mode === "vision" ? icon("stop") + "End session" : icon("reset") + "Reset board"}</span>
    </div>`;
}
for (const el of document.querySelectorAll("[data-icon]")) el.outerHTML = icon(el.dataset.icon);
for (const el of document.querySelectorAll("[data-switch]")) {
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", el.dataset.switch);
}

const pieces = {k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn"};
function piece(key) {
  const color = key === key.toUpperCase() ? "white" : "black";
  const name = pieces[key.toLowerCase()];
  return `<img src="assets/pieces/${color}-${name}.svg" alt="${color} ${name}">`;
}

const marks = {Book: icon("book"), Excellent: "!", Good: icon("check"), Inaccuracy: "?!", Mistake: "?", Blunder: "??"};
const positions = {
  opening: {
    ranks: "r.bqkb.r/.ppp.ppp/p.n..n../....p.../B...P.../.....N../PPPP.PPP/RNBQK..R",
    from: "g8", to: "f6", quality: "Book", selected: "f3", capture: "e5", legal: ["g1", "h4", "d4", "g5"]
  },
  empty: {ranks: "........".repeat(8)},
  puzzle: {
    // IxSSN after 27…Nxg7.
    ranks: ".r..rk../p.q..pnQ/.......p/...p..../......../..pB.P../PP...K.P/....RN..",
    from: "e6", to: "g7"
  },
  pip: {
    ranks: "r.bqkbnr/pppp.ppp/..n...../....p.../....P.../.....N../PPPP.PPP/RNBQKB.R",
    from: "b8", to: "c6"
  }
};
for (const board of document.querySelectorAll("[data-position]")) {
  const pos = positions[board.dataset.position];
  board.innerHTML = Array.from(pos.ranks.replaceAll("/", ""), (letter, n) => {
    const x = n % 8, y = Math.floor(n / 8);
    const rank = 8 - y, file = "abcdefgh"[x], square = file + rank;
    const classes = ["sq"];
    if ((x + y) % 2) classes.push("dark");
    for (const state of ["from", "to", "selected", "capture"]) {
      if (pos[state] === square) classes.push(state);
    }
    return `<span class="${classes.join(" ")}" data-square="${square}">
      ${letter === "." ? "" : piece(letter)}
      ${pos.legal?.includes(square) ? '<i class="dot"></i>' : ""}
      ${square === pos.to && pos.quality ? `<i data-quality="${pos.quality}"></i>` : ""}
      ${x === 0 ? `<small class="rank">${rank}</small>` : ""}
      ${y === 7 ? `<small class="file">${file}</small>` : ""}
    </span>`;
  }).join("");
}

document.querySelector(".piece-set").innerHTML = Object.entries(pieces).map(([key, name]) =>
  `<figure><figcaption>${name}</figcaption>
    <div class="sq">${piece(key.toUpperCase())}</div><div class="sq dark">${piece(key.toUpperCase())}</div>
    <div class="sq dark">${piece(key)}</div><div class="sq">${piece(key)}</div>
   </figure>`).join("");
document.querySelector(".quality-set").innerHTML = Object.keys(marks).map((quality, i) =>
  `<figure><div class="sq ${i % 2 ? "dark" : ""}">${piece("NbKpQr"[i])}<i data-quality="${quality}"></i></div>
   <figcaption>${quality}</figcaption></figure>`).join("");
for (const el of document.querySelectorAll("[data-quality]")) {
  const label = el.dataset.quality;
  el.innerHTML = marks[label];
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", label);
  el.style.background = `var(--move-${label.toLowerCase()})`;
}

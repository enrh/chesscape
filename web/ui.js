const icons = {
  open: 'M3 3h18v18H3z M3 12h18M12 3v18 M6 6h3v3H6zM15 15h3v3h-3z',
  vision: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15.4 12a3.4 3.4 0 1 1-6.8 0a3.4 3.4 0 1 1 6.8 0Z',
  puzzles: 'M4 4h6a3 3 0 1 0 6 0h4v6a3 3 0 1 0 0 6v4H4v-5a3 3 0 1 0 0-6Z',
  agents: 'M3 19v-8l3-4h12l3 4v8ZM12 7V3M10 3h4M8 12v2m8-2v2',
  reset: 'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
  flip: 'M3 8h17l-5-5M21 16H4l5 5',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  down: 'm6 9 6 6 6-6',
  play: 'm8 4 12 8-12 8Z',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  back: 'M21 12H4m6-6-6 6 6 6',
  check: 'm4 12 5 5L20 6',
  cross: 'M5 5l14 14M19 5 5 19',
  warn: 'M12 3 2 20h20ZM12 10v3m0 3v.3',
  wait: 'M12 3a9 9 0 1 1-9 9',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  book: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  tools: 'm7 6-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
  comment: 'M3 4h18v13H9l-6 4ZM8 9h8m-8 4h5',
};
export const icon = key => `<svg viewBox="0 0 24 24" class="icon" aria-hidden="true">
  <path d="${icons[key]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`;


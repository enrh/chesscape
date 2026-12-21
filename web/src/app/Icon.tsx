const artwork = {
  open: "M3 3h18v18H3z M3 12h18 M12 3v18",
  vision:
    "M12 2v4m0 12v4M2 12h4m12 0h4 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  puzzles:
    "M4 4h6a2.5 2.5 0 1 1 5 0h5v6a2.5 2.5 0 1 0 0 5v5h-6a2.5 2.5 0 1 0-5 0H4v-6a2.5 2.5 0 1 1 0-5z",
  roster:
    "M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 20v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1 M19 4q5 3 0 6M20 14q3 1 3 5",
  flip: "M3 8h17l-4-4M21 16H4l4 4",
  reset: "M4 4v6h6 M4 10a8 8 0 1 1 1 7",
  check: "M4 12l5 5L20 6",
  warning: "M12 3 2 20h20z M12 9v4m0 3v.2",
  error: "M5 5l14 14M19 5 5 19",
};
export function Icon({ name }: { name: keyof typeof artwork }) {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={artwork[name]} />
    </svg>
  );
}

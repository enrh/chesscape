import {
  isValidElement,
  useRef,
  useState,
  useLayoutEffect,
  type CSSProperties,
  type ReactNode,
} from "react";

const names: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
export interface BoardProps {
  placement: string;
  flipped?: boolean;
  coordinates?: boolean;
  selected?: string | null;
  destinations?: readonly string[];
  lastMove?: string | null;
  onSelect: (square: string) => void;
  quality?: ReactNode;
  animateCastling?: boolean;
}
export function Board({
  placement,
  flipped = false,
  coordinates = true,
  selected,
  destinations = [],
  lastMove,
  onSelect,
  quality,
  animateCastling = true,
}: BoardProps) {
  const pieces = placement
    .split(" ")[0]
    .replaceAll("/", "")
    .replace(/[1-8]/g, (n) => " ".repeat(Number(n)));
  const board = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState("a1");
  const prior = useRef(placement);
  const [slide, setSlide] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (prior.current !== placement) {
      prior.current = placement;
      setSlide(
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? null
          : (lastMove ?? null),
      );
    }
  }, [placement, lastMove]);
  const cells = Array.from({ length: 64 }, (_, i) => {
    const index = flipped ? 63 - i : i,
      file = "abcdefgh"[index % 8],
      rank = 8 - Math.floor(index / 8);
    const square = file + rank,
      p = pieces[index],
      name = names[p?.toLowerCase()],
      side = p === p?.toUpperCase() ? "white" : "black";
    const from = lastMove?.slice(0, 2),
      to = lastMove?.slice(2, 4);
    let origin = slide?.slice(2, 4) === square ? slide.slice(0, 2) : null;
    if (
      animateCastling && slide &&
      /^e([18])[cg]\1$/.test(slide) &&
      pieces[
        "abcdefgh".indexOf(slide[2]) + 8 * (8 - Number(slide[3]))
      ]?.toLowerCase() === "k"
    ) {
      const kingSide = slide[2] === "g";
      if (square === (kingSide ? "f" : "d") + slide[3])
        origin = (kingSide ? "h" : "a") + slide[3];
    }
    const scale = ((flipped ? -1 : 1) * 100) / 0.88;
    const style = origin
      ? ({
          "--dx": (origin.charCodeAt(0) - file.charCodeAt(0)) * scale + "%",
          "--dy": (rank - Number(origin[1])) * scale + "%",
        } as CSSProperties)
      : undefined;
    return (
      <button
        key={square}
        type="button"
        data-square={square}
        aria-label={square + (name ? ", " + side + " " + name : ", empty")}
        aria-describedby={to === square && isValidElement<{ id?: string }>(quality) ? quality.props.id : undefined}
        aria-pressed={selected === square}
        tabIndex={focus === square ? 0 : -1}
        className={[
          "sq",
          ((index % 8) + rank) % 2 ? "dark" : "",
          from === square ? "last origin" : "",
          to === square ? "last arrival" : "",
          selected === square ? "selected" : "",
          destinations.includes(square) ? "dest" : "",
        ].join(" ")}
        onFocus={() => setFocus(square)}
        onClick={() => onSelect(square)}
        onKeyDown={(event) => {
          const delta: Record<string, number> = {
            ArrowUp: -8,
            ArrowDown: 8,
            ArrowLeft: -1,
            ArrowRight: 1,
          };
          if (!(event.key in delta)) return;
          event.preventDefault();
          const j = i + delta[event.key];
          if (
            j >= 0 &&
            j < 64 &&
            (Math.abs(delta[event.key]) === 8 ||
              Math.floor(i / 8) === Math.floor(j / 8))
          )
            board.current?.querySelectorAll("button")[j]?.focus();
        }}
      >
        {name && (
          <img
            draggable={false}
            alt=""
            key={origin ?? square}
            className={"pc" + (origin ? " sliding" : "")}
            style={style}
            onAnimationEnd={() => setSlide(null)}
            src={"./assets/pieces/" + side + "-" + name + ".svg"}
          />
        )}
        {coordinates && i % 8 === 0 && (
          <small className="coord rank">{rank}</small>
        )}
        {coordinates && i >= 56 && <small className="coord file">{file}</small>}
        {to === square && quality}
      </button>
    );
  });
  return (
    <div
      className="board"
      ref={board}
      role="group"
      aria-label={"Chessboard, " + (flipped ? "Black" : "White") + " at bottom"}
    >
      {cells}
    </div>
  );
}

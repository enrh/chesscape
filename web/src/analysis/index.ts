import { createElement, useEffect, useId, useRef, useState } from "react";
import { EvaluationEngine, isBook } from "./engine";

const symbols = { Book: "▤", Excellent: "!", Good: "✓", Inaccuracy: "?!", Mistake: "?", Blunder: "??" };
export default function useEvaluation(initialFen: string | undefined, moves: readonly string[], enabled: boolean) {
  const badgeId = useId();
  const engine = useRef<EvaluationEngine | null>(null);
  const history = moves.join(" ");
  const key = enabled && history ? JSON.stringify([initialFen, history]) : "";
  const book = !!key && isBook(initialFen, history);
  const [result, setResult] = useState<{ key: string; name: keyof typeof symbols }>();
  useEffect(() => () => engine.current?.dispose(), []);
  useEffect(() => {
    setResult(undefined);
    if (!key || book) return;
    const controller = new AbortController();
    engine.current ??= new EvaluationEngine();
    engine.current.evaluate(initialFen, history, controller.signal).then(name => {
      if (name && !controller.signal.aborted) setResult({key, name});
    });
    return () => controller.abort();
  }, [key, book, initialFen, history]);
  const name = book ? "Book" : key && result?.key === key ? result.name : undefined;
  return name ? createElement("b", { id: badgeId, role: "img", "aria-label": name,
    className: "quality-badge badge" + (symbols[name].length === 2 ? " double" : ""),
    style: { backgroundColor: "var(--quality-" + name.toLowerCase() + ")" } }, symbols[name]) : null;
}

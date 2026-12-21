export type Classify = (
  fen: string,
  prior: string[],
  played: string,
  signal: AbortSignal,
) => Promise<string | null | undefined>;
const evaluators = import.meta.glob<{ classify: Classify }>(
  "../evaluation/index.ts",
);

export const classify: Classify = async (
  startFen,
  priorMoves,
  played,
  signal,
) => {
  const load = Object.values(evaluators)[0];
  if (!load || signal.aborted) return null;
  const evaluator = await load();
  if (signal.aborted) return null;
  return evaluator.classify(startFen, priorMoves, played, signal);
};

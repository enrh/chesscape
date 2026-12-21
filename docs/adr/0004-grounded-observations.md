# Ground Agent observations in verified chess facts

Both [live prototype turns](../../prototypes/agent-play/README.md) produced legal moves and inaccurate descriptions of the bishops. Limiting the length of free text did little to protect accuracy or prevent a hint about the next move.

Let the model select a move and a focus for its observation. Derive the actual facts from the replayed game and the selected move. Render the observation using the selected Agent's own short, reviewed phrasing for those facts. A template may state only what its predicate proves. Keep untrusted prose, tool results, scores, plans and alternative lines out of the public event.

This limits variation and requires editing lines for all twelve voices. It makes each assertion testable, keeps the decision with the model and avoids another model request to review prose.

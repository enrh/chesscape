# Commit an Agent reply in the browser only after clean stream completion

A connection can break after a plausible result and a stateless server has no saved turn to reconcile. The browser saves the player's move first, streams progress, then appends one verified reply only if the entire response succeeds against the same pending history. Retry can incur another model charge and produce a different move, so only the player can request it.

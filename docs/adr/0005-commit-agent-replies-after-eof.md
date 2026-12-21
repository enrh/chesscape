# Commit an Agent reply only after the stream ends

A result can arrive before a broken connection, a second result or a trailing error. Show real tool events as they arrive, but stage the result privately until a clean end of stream. Then validate the entire exchange, the active game and request, and legality against the saved position. Save the new history and observation together before showing the move.

A player can wait a little longer for the board to change. In exchange an invalid or interrupted stream requires no rollback. The original saved history remains ready for explicit Retry. This guarantees one local application of a successful reply. A disconnected request may already have consumed provider credits, so never replay a POST automatically.

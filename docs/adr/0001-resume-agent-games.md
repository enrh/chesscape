# Resume one saved Agent game

Keep one current Agent game per browser so a returning player has a single game to resume. When the API becomes reachable again, offer Resume on the roster so the player can finish browsing, and name the saved opponent before asking for confirmation to replace the game.

An interrupted or failed Agent turn leaves the player's completed move in history. If the API remains reachable, keep the game open and offer Retry. If it becomes unreachable, preserve the game behind the roster and offer Retry after the player resumes. Explicit retry gives the player control over when another model request starts.

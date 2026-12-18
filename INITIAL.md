# Introduction

Chesscape is a simple chess application that allows users to explore an
open chess board, practice chess vision, solve puzzles, and play against
AI agents who have different personalities and target Elo ratings.

Chesscape is also intended to demonstrate agentic engineering, both in
how the application is developed and iterated upon, and how agents are
used within the application itself.

## Server backend

The application will have a stateless server backend dedicated
exclusively to playing against Agents. The intended technologies are
`python-chess` and `pydantic-ai`, with tools exposed to the model for
validation, analysis, commentary, and legal move options.

Use Docker Compose to run the backend locally. Use a separate Compose
project name for each run.

All other functionality should operate independently of the
server backend.

Every build must include the Agent play client and stateless API.
The public demonstration serves the static application. To enable
games, the operator hosts the API and configures model access.

There will be no server-side persistent state, profiles, authentication,
nor role-based access of any kind. Each mode should retain its current
activity in the browser, with an option to clear that cached information.

## Page design

The application should have a clean, geometric, subtly cyberpunk
aesthetic without relying too heavily on excessive colors, visual
effects, or line separators for organizing the layout.

The application should support both desktop and mobile devices.
Wireframes and visual mockups for both layouts will be developed and
approved before implementation.

The application should feature a custom-designed chess piece set that
complements the overall visual aesthetic while preserving the immediate
recognizability of traditional chess pieces.

All six piece types, in both white and black variants, should be visually
mocked up and approved before implementation.

The mockups should also demonstrate move evaluation indicators positioned
near the upper-right corner of the piece's object. These indicators
should communicate move classifications through distinct symbols and
colors without obscuring the piece or compromising board readability.

## Page defaults

All pages should feature a large chess board accompanied by a panel
containing relevant information and controls for that page, with the
exception of the Agents page prior to starting a game.

On desktop, the panel should appear to the right of the board. On mobile,
the panel may be repositioned to accommodate the available screen space.

The page heading should contain only the page title. All contextual
information, instructions, game status, statistics, feedback, and
controls should be contained within the panel rather than distributed
around the page or placed beneath the page title.

Highlight the starting and ending squares of the most recent move. Slide
the pieces into their destination squares rather than immediate change.

The panel should prioritize the information most relevant to the current
activity, followed by contextual controls and supporting information. The
board should remain the primary visual focus.

Common controls, where applicable, should include:
- Flip board
- Reset board
- Toggle board coordinates
- Toggle move evaluation

Stockfish should be used to evaluate and classify moves, such as
excellent, good, inaccuracy, mistake, or blunder. Where supporting data is
available, book moves should take precedence over other
move classifications.

## Agents

Agents, also referred to as bots, are chess opponents with distinct
personalities, playing styles, common tactics, weaknesses, and
difficulty ratings.

The model must ultimately select its own chess move, using tools with
capabilities appropriate to the Agent's target difficulty rating.

Players should optionally be able to observe actual Agent tool activity
without revealing candidate moves or variations.

There will be a total of 12 agents with target difficulty ratings ranging
from 800 to 2400.

Each agent should have a unique name, personality, pixel-art avatar, and
full-body character icon.

- **Pip** (Elo 800)
  - Enthusiastic and impulsive.
  - Oversized utility jacket, round glasses, and untidy hair.
  - Attacks quickly but overlooks threats.
- **Patch** (Elo 950)
  - Curious and inventive.
  - Mechanical arm, patched clothing, and a backwards cap.
  - Experiments with unconventional moves and sacrifices.
- **Kite** (Elo 1100)
  - Adventurous and optimistic.
  - Aviator goggles, lightweight jacket, and flowing scarf.
  - Favors rapid development but frequently overextends.
- **Mica** (Elo 1250)
  - Quiet and cautious.
  - Short silver hair, angular glasses, and an oversized sweater.
  - Prioritizes king safety but misses opportunities.
- **Rivet** (Elo 1400)
  - Practical and good-humored.
  - Stocky mechanic with rolled sleeves and heavy utility boots.
  - Favors material advantages and straightforward exchanges.
- **Juno** (Elo 1550)
  - Competitive and confident.
  - Asymmetrical haircut and a fitted burgundy tactical jacket.
  - Actively pursues forks, pins, and tactical combinations.
- **Flint** (Elo 1700)
  - Bold and uncompromising.
  - Broad shoulders, shaved head, and a charcoal military-style coat.
  - Sacrifices material for initiative and attacking opportunities.
- **Nyx** (Elo 1850)
  - Witty and elusive.
  - Hooded coat, high collar, and a narrow illuminated visor.
  - Invites aggression before launching calculated counterattacks.
- **Sable** (Elo 2000)
  - Reserved and disciplined.
  - Immaculate dark suit, slicked-back hair, and metallic gloves.
  - Gradually exploits positional and structural weaknesses.
- **Cipher** (Elo 2150)
  - Methodical and analytical.
  - Geometric cybernetic implants and a minimalist laboratory coat.
  - Excels at calculating complex tactical sequences.
- **Vesper** (Elo 2300)
  - Refined and patient.
  - Long white hair and a flowing, geometrically patterned overcoat.
  - Favors strategic maneuvering and precise endgames.
- **Axiom** (Elo 2400)
  - Calm and enigmatic.
  - Tall humanoid android with an angular porcelain face and black attire.
  - Adapts to opponents and favors objectively strong play.

## Pages

There will be four primary pages or tabs, each featuring different
controls and information.

### Open Board

The open board should allow users to freely explore chess positions. It
should also support a casual game between two in person players.

By default, standard chess rules will be enforced. Users should be able to
disable move validation using a toggle.

When move validation is disabled, users should be able to move pieces
freely to any unoccupied square, regardless of standard chess rules.

### Vision

Vision practice should present an empty chess board and provide the user
with a square coordinate that they must identify on the board.

The panel should prominently display the target coordinate within a large
square indicator. The indicator should have a black or white background
corresponding to target square color, contrasting text for readability.

Users should be able to practice from a white, black, or randomly selected
board orientation. A random orientation should be selected once at the
start of each session and remain fixed throughout the session.

All session controls, scoring, and feedback should be contained in panel.

### Puzzles

Users should be able to solve chess puzzles and select their preferred
difficulty rating. These puzzles are available within `puzzles.json`.

Apply the first move in each puzzle to the supplied FEN before presenting
the position to the player.

### Agents

Bundle all 12 Agent profiles and their artwork with the application.
When the API is available, players can select any Agent and start a game.
When the API is unavailable, including on the public demonstration,
show only the browsable roster. Hide game controls and preserve any
game already saved in the browser.

Each Agent should play in a manner consistent with its personality,
difficulty, preferred tactics, and characteristic weaknesses.

Agents should provide brief, in-character observations about the current
position and recent moves, reflecting their personality, playing style,
and difficulty level.

These observations should appear in the side panel without revealing
candidate moves or planned variations. Players should be able to toggle
Agent commentary independently of tool activity.

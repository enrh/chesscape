# Introduction

Chesscape is a simple chess application that allows users to explore an open
chess board, practice chess vision, solve puzzles, and play against AI agents.

Chesscape is also intended to demonstrate agentic engineering, both in how the
application is developed and how agents are used within the application itself.

The application will have a stateless server backend dedicated exclusively to
playing against Agents. The intended technologies are python-chess and
PydanticAI, with tools exposed to the model for validation, analysis, and
move options.

All other functionality should operate independently of the server backend
and work offline after the initial download.

The public demonstration will showcase the Agent roster, but playing against
Agents will require a self-hosted instance with model access configured by
the operator.

There will be no server-side persistent state, user profiles, authentication,
nor role-based access of any kind. Each mode should retain its current
activity locally in the browser, with an option to clear that data.

## Self-hosted model compatibility

Agent play requires a provider, API endpoint, model ID, and reasoning effort
that work together with function tools enabled. Make the endpoint explicit
in deployment examples. For `gpt-6-luna` on OpenAI Chat Completions, the
provider specifies these settings for tool use:

```sh
export CHESSCAPE_MODEL=openai-chat:gpt-6-luna
export CHESSCAPE_REASONING_EFFORT=none
```

Here `none` is an explicit value. The provider rejected `low` with Pip's tools
on this endpoint and identified the Responses API as an alternative. Verify
each endpoint and model combination used for deployment with its own settings.

After changing the model settings, restart the self-hosted server and play
`e2e4` against Pip in a new game. The live smoke test passes when the request
includes Pip's tools and the browser commits the provider's legal reply.
Record this result separately from scripted-model tests. An HTTP 200 only
confirms that the turn stream opened.

If the provider rejects the request, preserve the position for retry. Tell
the player that the model request failed and give the operator the provider
status, rejected parameter, and actionable reason in the server log. Keep
credentials, prompts, and raw provider payloads out of diagnostics.

## Design

The application should have a clean, geometric, subtly cyberpunk aesthetic
without relying on excessive colors, visual effects, or line separators.

The application should support both desktop and mobile devices. Wireframes
and visual mockups for both layouts will be developed and approved before
implementation.

The application should feature a custom-designed chess piece set that
complements the overall visual aesthetic while preserving the immediate
recognizability of traditional chess pieces.

All six piece types, in both white and black variants, should be visually
mocked up and approved before implementation.

The mockups should also demonstrate move evaluation indicators positioned near
the upper-right corner of a piece's square. These indicators should communicate
move classifications through distinct symbols and colors without obscuring the
piece or compromising board readability.

## Page Defaults

All pages should feature a large chess board accompanied by a panel containing
relevant information and controls for that page, with the exception of the
Agents page prior to starting a game.

On desktop, the panel should appear to the right of the board. The mobile
arrangement will be determined during the design process.

Common controls, where applicable, should include:
- Flip board
- Reset board
- Toggle board coordinates
- Toggle move evaluation

Stockfish should be used to evaluate and classify moves, such as excellent,
good, inaccuracy, mistake, or blunder. Book moves should also be identified
where supporting data is available.

## Agents

Agents, also referred to as bots, are chess opponents with distinct
personalities, playing styles, common tactics, weaknesses, and difficulty
ratings.

The model must ultimately select its own chess move, using tools with
capabilities appropriate to the Agent's target difficulty rating.

Players should optionally be able to observe actual Agent tool activity
without revealing candidate moves or variations.

There will be a total of 12 agents with target difficulty ratings ranging from
800 to 2400.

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

There will be four primary pages or tabs, each featuring different controls
and information.

### Open Board

The open board should allow users to freely explore chess positions.

By default, standard chess rules will be enforced. Users should be able to
disable move validation using a toggle.

When move validation is disabled, users should be able to move pieces freely
to any unoccupied square, regardless of standard chess rules.

### Vision

Vision practice should present an empty chess board and provide the user with
a square coordinate that they must identify on the board.

Users should be able to practice from a white, black, or randomly selected
board orientation.

### Puzzles

Users should be able to solve chess puzzles and select their preferred
difficulty rating.

Puzzles should be sourced from a curated subset of an openly licensed chess
puzzle database, such as Lichess, and made available offline.

### Agents

Users should be able to browse the Agent roster and, when self-hosted,
select and play a game against any of the 12 Agents.

Each Agent should play in a manner consistent with its personality, difficulty,
preferred tactics, and characteristic weaknesses.

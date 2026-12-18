# Technical architecture

With the product requirements, visual designs, and technical exploration
established, we will define the architecture that guides implementation.
The architecture should favor simplicity and incorporate the findings from
our successfully validated Agent play prototype.

```text
Delegate this task to a fresh subagent using gpt-6.3-astra
with high reasoning effort.

Read INITIAL.md, the product discovery documentation, approved
visual designs, Agent profiles, and technical exploration findings.

Use CONTRACT.md for the roster, profiles and streamed move API.
Keep game history in the browser. Test the single legal move update
and unchanged board on errors, interruptions or invalid responses.
Use the supplied puzzles.json and apply the first move to each FEN
before presenting the position. Follow PREFLIGHT.md for run isolation.

Cover these concerns in the technical architecture.

- Frontend technologies and application structure.
- Chessboard interactions, game state, and move validation.
- Browser-based Stockfish integration and move quality indicators.
- Puzzle data sourcing, licensing, and distribution.
- Offline functionality and static hosting on GitHub Pages.
- Stateless backend services for Agent play.
- Agent personalities, difficulty, tools, and positional commentary.
- API contracts and streamed Agent tool activity.
- Provider configuration, credential handling, and error diagnostics.
- Docker Compose deployment and local development.
- Automated testing and release validation.

Use the validated Agent play prototype as the reference for
integrating PydanticAI, python-chess, Stockfish, and model providers.

Use the same frontend for public static hosting and self-hosted play.
Bundle all 12 profiles and their artwork so the roster works without
the API. Define how the browser detects API availability and recovery
without a paid model call. Show only the roster while the API is
unavailable. Preserve any game in browser storage during an outage.

Establish clear component boundaries and integration contracts
to support parallel implementation by independent subagents.

Define a testing strategy that includes deterministic automated
tests and end-to-end validation using a real model provider.

Favor established technologies and straightforward solutions.
Avoid introducing infrastructure, persistence, or abstractions
that are not required by the product.

Document the architecture in docs/architecture.md and record
consequential architectural decisions under docs/adr/ where needed.

Do not create implementation tickets or begin application
development during this stage.

Wait for the subagent to complete and report its deliverables.
```

Review the technical architecture and save the resulting documentation
before proceeding with implementation planning.

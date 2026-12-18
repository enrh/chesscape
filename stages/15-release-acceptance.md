# Release acceptance

With implementation and independent code review complete, we will validate the
integrated application against its requirements, approved designs, and technical
architecture. Release acceptance should establish that Chesscape is usable
as a complete application across features.

```text
Delegate release acceptance to a fresh subagent using
gpt-6.3-astra with high reasoning effort.

Read INITIAL.md, the approved project documentation, technical
exploration findings, and all implementation tickets.

Validate all of these aspects of the integrated application.

- Production builds and automated tests.
- Functionality of all four application modes.
- Desktop and mobile usability.
- Fidelity to approved visual designs and character assets.
- Chess rules, Stockfish analysis, and move quality indicators.
- Puzzle functionality and offline operation.
- Static hosting compatibility with GitHub Pages.
- Self-hosted deployment through Docker Compose.
- Agent gameplay, positional commentary, and streamed tool activity.
- Provider configuration and error handling.

Exercise the application through browser-based end-to-end tests
in addition to unit tests.

Test the same frontend with and without the API. On static hosting
and with the self-hosted API unreachable, verify that Agents shows
only the 12 bundled profiles and artwork, with no game controls.
Check that Open Board, Vision and Puzzles still work. Interrupt an
Agent turn, verify the board and history remain unchanged, then
restore the API and verify play is available again without rebuilding.

Verify that the production Agent integration incorporates the
findings from the validated technical exploration prototype.

Delegate necessary corrections to fresh implementation subagents
using gpt-6.2-astra with medium reasoning effort. Independently
review and revalidate their changes.

Document the exact commands required for the maintainer to build,
run, and validate the production application using a real model
provider.

Do not request or store real provider credentials. Do not treat
successful simulated-provider tests as live-provider validation.

Write the release report to docs/release-acceptance.md and the
production operating instructions to docs/self-hosting.md. Include
the commands and evidence described below. Update the report after
the production live check.

Update implementation tickets with their actual validation results.
Record outstanding requirements and known limitations explicitly.

Do not create Git commits.

Report release acceptance results, unresolved issues, and any
remaining validation required from the maintainer.
```

## Live validation

Verify the maintainer's authorization and limits for this live check.
Following the documented deployment instructions, run the production
application from the host environment using real provider credentials.

Play against an Agent and verify legal move selection, positional commentary,
streamed tool activity, and continued gameplay across multiple turns.

Resolve any remaining failures and record the live validation results before
proceeding with final integration.

## Production operation and release results

Use the release acceptance report at `docs/release-acceptance.md` for browser,
build, static deployment and verification commands. Use
the self-hosting guide at `docs/self-hosting.md` to build, run and qualify the
production application with a real model provider. Implementation-ticket
validation results are retained in `.scratch/chesscape/issues/`.

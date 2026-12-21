# Chesscape · run-261221-03

**Release accepted on 21 December 2026.** All ten tickets are complete. The [release report](docs/release-acceptance.md) records the checks, commands and limits. The [self-hosting guide](docs/self-hosting.md) explains how to run the production stack.

## Results

The final keyless command `tests/deployment/qualify` exited **0** at `complete`. The port regression, 99 Vitest cases, 114 pytest cases and 79 Chromium cases passed with no skips. Static and Compose builds matched byte for byte. The team tested the project subpath locally and used Chromium phone emulation down to 320 px. There was no public deployment or physical-device test. Python-chess emitted one upstream deprecation warning.

All three live checks used OpenAI `gpt-6-luna` through `OpenAIResponsesModel` with low reasoning effort. Each attempt allowed 300 seconds, six model requests and 16,384 cumulative output tokens.

| Check | Observed outcome |
| --- | --- |
| Stage 01 preflight | A typed reply included a valid fresh receipt from one legal move lookup and a legal UCI move. |
| Stage 07 prototype | The first smoke test timed out before tool activity. DNS failed on the first bridge subnet. After retry authorization and a verified subnet change, Rivet played 2…Nc6 with both tools. |
| Stage 15 production | One Chromium game against Rivet reached **1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6**. Three move POSTs produced three legal replies, with zero retries. The test stopped at the approved target. |

Every production response included the start and completion of legal move lookup and Stockfish before the result. Each appended exactly one move. Reload and Resume preserved all six plies. Rivet’s humor fit the profile. Its second comment counted one developed knight at the start of the turn. Both sides had developed a knight by the time it appeared. The final comment described pressure on the center somewhat loosely. No candidate lines or scores appeared. All twelve opponents were tested with scripted responses. Only Rivet was sampled live.

## Decisions and approvals

The maintainer directed us to use the recommendations. Two Superpowers questions and three grill-with-docs questions determined the following behavior.

| Question | Accepted recommendation |
| --- | --- |
| What happens when the API returns? | Keep the player on the roster and offer Resume. Browsing stays uninterrupted. |
| How many Agent games are saved? | Keep one. Confirm replacement by naming the saved opponent. |
| What happens to free edits when validation resumes? | Confirm before discarding edits and restore the last legal position, including turn, castling, en passant and draw history. |
| How are puzzles scored? | Follow the supplied solution after applying its first move. Play the opponent replies automatically. A different legal mate is outside that line and carries no judgment about its chess quality. |
| What happens when an Agent reply is interrupted? | Keep the player's move. Resuming costs no model call. The player explicitly chooses Retry. |

The maintainer approved discovery and the prototype call at the first stop, then approved the [designs](docs/design/mockups.html), [architecture](docs/architecture.md), [plan](.scratch/chesscape/spec.md) and start of implementation at the second. The second decision separately authorized the bounded Rivet game. The local run record at `.scratch/runs/run-261221-03/run.md` preserves the questions, approvals, command history, troubleshooting and per-ticket timings.

Vision uses an untimed correct/attempts score. Random chooses the facing once per session. These were working defaults. The existing brief already required offline reopening. Local analysis uses two authored opening lines, then depth-10 Stockfish with fixed centipawn loss thresholds. The twelve opponents have target ratings. No strength calibration was attempted.

## What was built

One frontend with relative asset paths serves Open Board, Vision, Puzzles and all twelve Agent profiles. The local modes reopen offline after the first successful download. An unreachable API leaves the roster browsable and hides play controls. The same site gains Agent play when the stateless FastAPI service is available. The browser owns the game history and accepts a reply only after a complete stream, legal replay and a successful save.

The approved [identity](docs/design/identity.html), [wireframes](docs/design/wireframes.html), [mockups](docs/design/mockups.html) and [characters](docs/design/agents.html) remain alongside the implementation. The supplied 5,000 puzzles were checked against the Lichess export and replayed through 24,198 legal plies. The release includes local notices and a matching Stockfish.js source download with its verified network and rebuild instructions. We inspected the source package and ran the shipped engine in Chromium. We did not recompile the upstream engine.

## Engineering record

The primary agent coordinated ten [implementation tickets](.scratch/chesscape/issues/). During planning, the independent reviewer confirmed the proposed ticket boundaries, dependencies and tests for both deployment types. Fresh gpt-6.2-astra workers at medium effort implemented each ticket. Fresh gpt-6.3-astra reviewers at high effort checked each ticket and the integrated application. Open Board and the API overlapped first. Vision, puzzles and roster work then ran concurrently, followed by overlapping analysis, Agent play and deployment work. Offline packaging preceded integrated qualification.

Review led to fixes for repetition with a pinned en passant pawn, overlapping move animations, hidden board orientation, long histories, stale evaluation results, duplicate fields in a streamed reply, opponent replacement, score disclosures, port reuse and false offline readiness under a broader service worker. The Agent status now announces turn changes and game results. Browser assertions covered its live region. No spoken screen-reader session was conducted.

The first four combined attempts exited 1 during deployment checks or port checks. The tests had raced startup, availability and asynchronous board restoration. The port checks also treated recently closed connections as occupied. Two full runs then completed successfully. Whole-application review prompted further score filtering and a live heading for the Agent panel. Release acceptance repeated the clean build and checks after those changes.

## Handoff

The run began at 18:41 UTC. Discovery was approved at 18:52 and implementation at 19:40. Release acceptance concluded at approximately 20:26. The maintainer authorized the prototype retry between approval stops. A separate multi-opponent live sample and a single-builder comparison were outside the approved run. There are no comparison timings, provider request totals beyond browser POSTs, or cached, uncached and output token counts to report.

The supplied workspace exposed no Git history, so the seed SHA is unavailable. All 24 supplied files, including `README.md`, match the initial checksums. No repository was initialized and no commits were created.

Final integration removed generated builds, dependency caches, the temporary network override and this run’s Docker image tags. The original Python environment remains available. Use the build steps in the self-hosting guide to launch a new stack.

Keep the application, tests, dependency locks, deployment files, notices, updated tracker, release documents and this report together for the maintainer’s final implementation commit. The earlier approved material and prototype remain in the workspace. The local run directory holds numbered snapshots, evidence and captures separately from the application transfer.

# Chesscape · run-261221-02

**Release acceptance passed on 21 December 2026.** The same web build supports Open Board, Vision, Puzzles and a browsable twelve-opponent roster on static hosting. Running the stateless API and configuring a provider adds games to that roster. The local builds and live game were verified on this host.

Use the [release record](docs/release-acceptance.md) for exact checks, results and limitations, and the [self-hosting guide](docs/self-hosting.md) to run the application. For the product and artwork, see the [specification](.scratch/chesscape/spec.md), [identity](docs/design/identity.html), [wireframes](docs/design/wireframes.html), [mockups](docs/design/mockups.html) and [characters](docs/design/agents.html).

## Decisions and approvals

The maintainer instructed us to use the recommended answers. The six answers below reflect that instruction. There was no separate vote on each question.

| Source | Decision | Accepted recommendation |
| --- | --- | --- |
| Superpowers | Where should a returning player land? | Show the roster and an explicit Resume action. |
| Superpowers | What follows a wrong square in Vision? | Count a miss and keep the same target. |
| Superpowers | What follows a wrong puzzle move? | Restore the position for another attempt without giving away the answer. |
| Matt Pocock | How should validated play resume? | Warn before dropping free edits and restore the paused game and history. Let the player stay in free movement. |
| Matt Pocock | Should an interrupted turn start on reconnect? | Require an explicit Retry before a new paid request. |
| Matt Pocock | Should another immediate mate count? | Accept any legal immediate mate. Otherwise follow the supplied line. |

The team assumed Open Board on first visit, separate local activity in each mode and confirmation before replacing a saved game. See [brainstorming](docs/brainstorming.md), the [glossary](GLOSSARY.md) and [architecture](docs/architecture.md). Any additional individual discovery answers are unrecorded.

At Stop 1 the maintainer approved discovery and separately authorized two live prototype turns. At Stop 2 they approved the designs, architecture, ticket plan and implementation, and separately authorized one production game with three Juno replies. Both responses were “Approve both”. The full-run request authorized live preflight. All three checks used `openai:gpt-6-luna` through `OpenAIResponsesModel` with low reasoning effort.

## What the live checks established

* **Preflight** completed one legal opening turn with a matching tool receipt, two requests and 56 output tokens. The ceiling was 300 seconds, eight requests and 32,768 output tokens.
* **Prototype** used the same White position after 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6. Pip castled in 2.930 s (787 input, 97 output). Axiom played Ng5 in 2.715 s (812 input, 99 output). Both used two requests with zero cached input and no retries. Both moves were legal and both comments got the bishops wrong. The production design lets the model choose the move and observation topic, then derives facts from the board and uses the character's phrasing.
* The prototype and production limits were 300 seconds, eight requests and 8,192 output tokens per turn. Production was capped at 24 requests and 24,576 output tokens in all. No extra live retries were authorized.
* **Production** verified three consecutive replies in one host-driven Chromium game against Juno. Two roster GETs returned 502 as the API started. The next check succeeded before play. All three move POSTs succeeded on the first attempt. The browser checked the board, saved game and move history after each reply. A separate python-chess replay confirmed the three observations. Both tools showed started and complete events before every result. No candidate lists or plans were displayed.

| Game | Juno's observation | First tool / reply in browser | Provider requests | Input / cached / output |
| --- | --- | --- | --- | --- |
| 1. Nh3 Nf6 | “Mark that. My knight just left the back rank.” | 2.091 / 3.469 s | 2 | 820 / 0 / 69 |
| 2. Ng5 d5 | “My pawn. On d5.” | 0.935 / 2.444 s | 2 | 847 / 0 / 69 |
| 3. Nxh7 Nxh7 | “Their knight came off the board on my move. Count it.” | 0.917 / 2.803 s | 2 | 912 / 0 / 167 |

Total usage in production was six requests, 2,579 input tokens, zero cached and 305 output. The second observation was accurate but offered little insight. This sample checks legality and factual phrasing in one short game. Playing strength and sustained variety remain unmeasured.

## Implementation and review

The primary coordinator used the session settings. Their exact model and effort were unrecorded. Fresh `gpt-6.2-astra` builders at medium effort owned each ticket. Different `gpt-6.3-astra` reviewers at high effort checked them. Open Board and Agent choice began in parallel. The Agent game, grading and API work overlapped next. Puzzles, Vision and recovery followed as their owners became available. Distribution and the release rehearsal followed the integrated modes. The run record and ticket comments preserve UTC intervals, overlap, corrections and reruns.

| Ticket | Review outcome |
| --- | --- |
| 01 · Open Board | Fixed pinned en passant repetition and preserved motion and markers during rapid grading. |
| 02 · Agent choice | Improved grounded wording and distinguished provider failures without exposing payloads. |
| 03 · Vision | Displayed the actual orientation after a random start and fixed focus contrast. |
| 04 · Puzzles | Showed both plies in sequence while saving them together and corrected the mate count. |
| 05 · Grading | Made notices easier to find and covered loss and mate cases from Black's side. |
| 06 · API | Rejected alternate castling encodings and stopped reflecting invalid request bodies. |
| 07 · Agent game | Reset the side on Clear and clarified replacement and save failures. |
| 08 · Recovery | Bound Start to the selected opponent and side even if a lock arrived late. Required an explicit retry with a charge warning. |
| 09 · Deployment | Fixed offline hash routes, incomplete cache repair, provider key selection and build context exclusions. |
| 10 · Acceptance | Scoped browser status checks, waited through the API probe, captured stream bytes as read and required the exact live opt-in. |

The independent whole-application review then caught three more problems. Redirects could repeat paid POSTs, a scrolled mobile roster could hide the new game board and duplicate JSON fields could silently change a reply. All three were fixed and retested before release. The reviewer also compared 84 positions against python-chess.

## Validation and limits

* The first three full implementation rehearsals exited 1 at the native test mount, ambiguous status assertions and an outage timing race, respectively. Three separate proxy checks failed while capturing the reply stream. The fourth passed. Two full rehearsals exited 0 before the final review fixes. A separate archive walkthrough first tried a puzzle before the board mounted and passed after the test waited for the new heading.
* Final independent acceptance `R9bJIV6m` exited **0** with 60 Node tests, 82 Python tests and eight repeated recovery checks. No framework skips. Replayed all 5,000 puzzles. Exercised native Stockfish and browser WASM, identical frontend files on static and Compose hosts, offline reload and cache updates, mobile and desktop layouts, missing credentials, server outages and explicit recovery. Scripted checks were isolated from paid qualification.
* Browser evidence comes from Chromium on desktop and emulated phone viewports. The static deployment was tested locally under a project path. No public site or image was published. Offline use requires a complete initial download and retained storage. Use a secure context with Web Locks for games and keep the unauthenticated paid API on a trusted host.
* Four sampled puzzles matched public Lichess records. The supplied file's exact provenance and redistribution terms remain unconfirmed. Check those before publication and retain source and license downloads for covered components. The twelve ratings are targets. Other production opponents and providers were untested live.
* No separate comparison budget was approved. The three-opponent, five-reply sample and a same-day single-builder replay were not run. There is no measured speedup or comparable builder token total. The maintainer supplied the standing answers and approved both stops. No further product intervention was needed.

## Maintainer handoff

Use the reviewed manifests and change lists in the local evidence directory `.scratch/runs/run-261221-02/milestones/` for transfer. Milestones 01–13 retain the preparation, prototype, design and planning work. Apply 14–16 together for the single final implementation and release commit. Include the HTML and artwork dependencies, browser and API sources, npm lock and Python pins, deployment configuration, scripts, fixtures, tests, operating guides, completed tracker Markdown and this report. Keep the approved prototype and licenses. The seed SHA was unavailable in the supplied workspace. All 24 original files, including README, still match the local `seed.sha256` record. Temporary build notes a worker put in README during ticket 05 were moved to [the engine guide](docs/engine.md) and README was restored byte for byte.

The run record `run.md`, checksums, logs, screenshots and snapshots stay under `.scratch/runs/run-261221-02/`, outside the application transfer. Generated builds, run-specific dependencies and deployment resources were removed. The pre-existing host virtual environment was preserved. The maintainer owns the transfer and all Git commits. No repository was initialized and no commits were made.


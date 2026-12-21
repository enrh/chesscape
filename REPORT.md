# Chesscape final report

**Run `run-261221-01` · 21 December 2026 · Technical release acceptance passed**

All 16 stages are complete. The final clean acceptance command exited **0** with **182 tests passed**. The corrected production build then completed two consecutive live turns against Cipher. The [release report](docs/release-acceptance.md) contains the test procedures, failures, corrections, screenshots and live game records.

**One maintainer review remains open.** [Ticket 10](.scratch/chesscape/issues/10-release.md) reserves human review of [Cipher’s two observations](docs/release-acceptance.md#final-production-game). The review agents checked both against the positions. A separate human assessment is unrecorded. No new provider call is needed to review them.

## Verify the handoff

Run these read-only checks from the workspace root. They use the retained evidence and require neither a running server nor provider credentials.

```bash
set -e
R=.scratch/runs/run-261221-01
sha256sum --quiet -c "$R/seed.sha256"
sha256sum --quiet -c "$R/milestones/16-integration/workspace.sha256"
grep -E '^Ran |^ +Tests  |^ +[0-9]+ passed \(|^Exit ' "$R/15-reviewed-full.txt"
test "$(tail -n 1 "$R/15-reviewed-full.txt")" = "Exit 0"
printf 'Seed and release files match. Recorded acceptance exit is 0.\n'
```

The hashes check the 24 original files and all 176 files in the stage 16 snapshot. This report was requested after handoff and is separate from that snapshot. The commands above check file integrity and the recorded result. To run the tests again, follow [Reproduce the deterministic run](docs/release-acceptance.md#reproduce-the-deterministic-run). It builds fresh artifacts and exercises Docker and Chromium without a paid provider.

| Final suite | Passed |
| --- | ---: |
| Preflight | 15 |
| Web unit tests | 99 |
| Browser tests under a Pages-style subpath | 46 |
| Network-disabled API tests with native Stockfish | 18 |
| Browser tests of all twelve controlled opponents | 2 |
| Recovery tests through production nginx | 2 |
| **Total** | **182** |

The [full command log](.scratch/runs/run-261221-01/15-reviewed-full.txt) records one uninterrupted run. Deployment checks also verified identical static files, offline reload, failed cache updates and API restart. Desktop Chromium and mobile emulation were tested. Physical devices, other browser engines and public deployment were outside this run.

## Decisions and implementation

The maintainer directed the team to use the Superpowers and Matt Pocock recommendations. The [run record](.scratch/runs/run-261221-01/run.md) preserves the questions and answers. At stop 1 the maintainer approved discovery and the prototype check. At stop 2 the maintainer approved the designs, architecture, ticket plan, implementation and separate production check.

| Area | Accepted decision |
| --- | --- |
| Navigation | Open Board on first visit, then restore the last mode. Each mode keeps its own local state. |
| Open Board | Preserve the legal game during free movement. Confirm before discarding edits, then restore the exact history and special rights. |
| Vision | Keep the target after a miss. Count first-try solves separately and preserve the untimed session. |
| Puzzles | Pick the nearest rating from 5,000 bundled puzzles. Follow the supplied line, retain the position after mistakes and leave solved boards visible. |
| Agents | Keep one saved game. Confirm replacement. A failed turn with a healthy roster offers Retry. An outage shows only the twelve profiles until access returns and the player chooses Resume. |

The [architecture](docs/architecture.md) uses one static frontend for Pages and Compose. Browser Stockfish evaluates moves locally. The stateless API replays the submitted history, supplies tools appropriate to the chosen Agent and leaves the move choice to the model. The browser accepts one legal reply only after the stream ends cleanly.

Fresh implementation workers used `gpt-6.2-astra` at medium effort. Independent reviewers used `gpt-6.3-astra` at high effort. The [execution ledger](.scratch/runs/run-261221-01/implementation.md) records ownership, overlap, review findings and fixes. The coordinator’s exact model and effort are unrecorded. The seed commit SHA is unrecorded because Git metadata was unavailable. The seed checksums provide the file baseline.

## Live validation and corrections

All live checks used `openai:gpt-6-luna` through `OpenAIResponsesModel` at low reasoning effort. Counts below separate provider requests from browser turns.

| Check | Model requests | Output tokens | Outcome |
| --- | ---: | ---: | --- |
| [Readiness](.scratch/runs/run-261221-01/live.txt) | 2 | 75 | Legal move and tool receipt verified |
| [Prototype](.scratch/runs/run-261221-01/prototype-live.txt) | 2 | 101 | Cipher selected a legal knight move after both tools ran |
| [Initial production turn](.scratch/runs/run-261221-01/15-initial-usage.jsonl) | 2 | 100 | API succeeded. Browser checker stalled before it recorded the reply |
| [Replacement turn](.scratch/runs/run-261221-01/15-replacement-usage.jsonl) | 2 | 106 | Legal reply. Commentary implied absent pawn support and hinted at Black’s response |
| [Corrected production game](.scratch/runs/run-261221-01/15-usage.jsonl) | 4 | 183 | Two consecutive replies verified |

The maintainer authorized five more attempts after the checker stalled. The team used three and stopped after success. No automatic turn retries occurred. Production used **four browser turns, eight model requests and 389 output tokens** in total. No comparison sampling or implementation-only rerun was conducted.

The revised checker verified the displayed position and saved history directly. After the commentary failure, the API supplied facts calculated from the pre-reply board. Both server and browser tightened their checks for speculative replies. Independent review and the full 182-test run covered those changes.

In the corrected game, **1. e4 c5 2. Nf3 Nc6**, Legal moves and Stockfish each started and completed before both replies. The browser saved each move once. [Independent replay](.scratch/runs/run-261221-01/15-board-checks.txt) confirmed the e4 pawn attacked d5 and had no direct defender. The f3 knight attacked d4 and e5 and was defended by the queen on d1 and pawn on g2. Neither observation disclosed the reply. Two turns establish this behavior for the sampled game. Agent strength and consistent voice across the roster remain unverified.

## Maintainer handoff

- [83 paths changed since the approved plan](.scratch/runs/run-261221-01/final-commit-paths.txt) cover the combined implementation and release commit.
- [176 transfer paths](.scratch/runs/run-261221-01/transfer-paths.txt) cover the complete stage 16 workspace. [152 additions since the seed](.scratch/runs/run-261221-01/since-seed-paths.txt) include earlier milestones.
- [Self-hosting instructions](docs/self-hosting.md) cover setup, local preflight, production operation and teardown. [Design references](docs/design/mockups.html) and [Agent artwork](docs/design/agents.html) remain in the workspace.

The team removed generated builds, test artifacts, temporary dependencies and run-specific services. The supplied local environment and run evidence remain outside the transfer. Links into `.scratch/runs/` require the retained evidence directory. The maintainer owns the transfer and all Git commits. No Git commits were made. The original `README.md` remains unchanged.

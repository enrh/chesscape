# 12: Qualify production behavior

Status: complete

**Blocked by:** [11 Ship offline and private deployments](11-deployment.md)

**What to build:** Demonstrate the same build works on static hosting and private Compose, and prepare bounded live verification.

**Ownership:** Integration owner owns production browser automation and reproducible procedures. Reuse the isolated test-only Compose setup from 11 for scripted browser checks. Stage 15 reviewer owns release evidence.

**References:** [Stories 1–15](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [mockups](../../../docs/design/mockups.html), [identity](../../../docs/design/identity.html), [wireframes](../../../docs/design/wireframes.html), [agents](../../../docs/design/agents.html), [prototype](../../../prototypes/agent-play/README.md), [implementation](../../../stages/14-orchestrated-implementation.md), [release](../../../stages/15-release-acceptance.md).

## Acceptance and validation

- [x] Automate clean production build and full offline suites plus desktop and mobile Playwright. Verify fidelity, accessibility, four modes, rules, evaluation, restoration and clearing. From a cold Pages project path install, disconnect and reload before visiting any other mode. Check actual WASM, puzzles and all twelve profiles with art and no play controls.
- [x] Run private Compose with deterministic provider responses. Exercise all opponent choices, streamed activity before completion and independent commentary. Actually stop the API mid-turn, verify unchanged saved FEN and history, roster only and other modes working, then restart without rebuilding. Confirm Resume, explicit Retry and POST counts. Test configuration and provider failures.
- [x] Provide reproducible commands and a live browser procedure with no default paid calls. Record automated outcomes, support independent whole-app review and rerun after fixes. Keep release evidence pending.

## Stage 15 only

Track separately from stage 14 completion.

- [x] Independently repeat release checks and record exact commands, outcomes, skipped checks and limitations in `docs/release-acceptance.md`. Write `docs/self-hosting.md` covering build, configuration, preflight, startup, real-provider validation, diagnosis and teardown without storing or requesting keys.
- [x] Verify authorization and limits first. Approval covered two Juno replies in one production browser game with openai:gpt-6-luna at low effort, each capped at 300 seconds, eight model requests and 16,384 output tokens. No automatic repeats. Stop at limits.
- [x] Record live evidence separately from simulations and prototype results. Verify continued legal play, genuine tool pairs, voice, positional accuracy and absence of disclosed plans. Document failures, independently review corrections, revalidate within authorization and update the report and tickets.

## Comments

- 2026-12-20 04:35 UTC · Fresh implementer `implement12` assigned after approval. Automate clean production qualification, offline and isolated private browser suites. Prepare separately gated live browser checks for Stage 15, do not call live here.

- 2026-12-20 04:41 UTC · `check12` flagged inherited provider variables in the manual browser procedure, a 15-second roster probe race during simulated provider failure, missing explicit startup settings and incomplete endpoint coverage. Delegated fixes. Worker passed preliminary 1280px and 390px browser exercises, scripted two-reply rehearsal, 71 Vitest, 22 browser checks and 31 server tests. A repeat stopped for a closing TCP connection. After expiry the worker started the clean integrated command with new release screenshots.

- 2026-12-20 04:45 UTC · `check12` confirmed corrections including tier and per-profile path coverage. Primary confirmed synthetic key removal in browser parent and child and reviewed desktop and mobile PNGs in review/qualification. Initial integrated command failed reading consumed Chromium synthetic 429 body. Worker fixed with an in-page clone. Final `node web/tests/deployment/private.mjs`, `node web/tests/deployment/two-turns.mjs --scripted`, and `node web/tests/deployment/static.mjs` passed across reruns at both widths, including API SIGKILL and restart of the same container, unchanged FEN/history, no unsolicited POSTs and invalid configuration. Scripted Juno sequence e2e4 a7a5 g1f3 a5a4, real tool pairs visible 1082.0 / 1071.5 ms before the responses ended. Earlier stages of `bash tests/qualify.sh` passed. Repeat from scratch after independent whole-application review. Stage 15 remains open.

- 2026-12-20 04:48 UTC · During review, an evidence PNG captured a sliding pawn before it landed. Worker updated the helper to wait for animation and font completion after timing measurements, with a bounded wait for Juno scoring.

- 2026-12-20 04:52 UTC · The primary clean run passed 72 Vitest, 27 development browser and 32 backend tests. The private deployment check read ‘Your turn’ before the first POST while Web Locks acquisition was pending. No live calls. The worker fixed the test to await POST counts and two plies in the same saved game. Reviewed revised waits. Repeated entire `bash tests/qualify.sh` at 04:51 UTC.

- 2026-12-20 04:55 UTC · Clean primary `CHESSCAPE_SCREENSHOTS="$RUN_DIR/review/integrated" bash tests/qualify.sh` passed end to end on 20 Dec at 04:55 UTC. 72 Vitest, 27 Playwright, 32 Python. Both private widths, scripted Juno (visible tool events 1074.0 and 1077.8ms before EOF), static offline installation and scoped upgrade passed. Twelve screenshots captured, final pawn position verified. Compose removed. All providers simulated.

- 2026-12-20 05:08 UTC · Stage 15 first live game, 05:07 UTC. Production browser command exited 0 and game advanced 1.e4 c5 2.Nf3 Nc6. Tool pairs completed in each turn, visible 1593.8 and 1813.9 ms before stream end. Primary, accept15 and review15 independently replayed legal moves and confirmed positional error in second observation. Black's own c5 pawn hits b4/d4, White's c2 pawn only b3/d3. Technical pass, commentary accuracy failed. Both approved replies consumed. Removed production stack. New paid verification pending separate permission.

- 2026-12-20 05:12 UTC · After correction the primary retested the updated production API plus the separate scripted fixture. 33 backend tests and both widths of the private browser suite passed. Scripted two-reply playback passed, including progressive tool evidence 1081.5/1076.3 ms before EOF. See `docs/release-acceptance.md`. The live game that exercised the previous prompt remains distinct. New live approval pending.

- 2026-12-20 05:15 UTC · User authorized one additional bounded game. Primary verified nine pending changes, both local preflights and original reviewed API image 4e98f24bbc49. Reinstalled web dependencies and rebuilt, service worker SHA-256 unchanged. Ran `node web/tests/deployment/two-turns.mjs --authorized-live-two-juno-replies` once at 05:14:02 UTC with separate `release/recheck` output. On the first White move e2e4, the API returned category `move_in_observation`. Browser script stopped at line 61, interrupted=true, exit 1. Zero accepted replies. No retry, no second turn, no raw rejected content captured. The stack was removed and the authorization for one game is spent.

- 2026-12-20 05:18 UTC · Both widths of `node web/tests/deployment/private.mjs` and `node web/tests/deployment/two-turns.mjs --scripted` passed for coordinate-free instructions on image d228c1971632. Visible tool events preceded EOF by 1069.8 / 1078.1 ms (release/notation-scripted). With the subsequent tone-example filter for Mica, Sable and Cipher, all 12 one-turn exercises in final scripted image ca5444ff0f00 passed under --network none, including tier checks and legal responses. Recheck remains pending fresh authorization.

- 2026-12-20 05:22 UTC · Stage 15 accepted. Maintainer authorized a further bounded game and five more if needed. Primary used one on the reviewed production image a7fbe75b4332 at 05:21 UTC. Two legal Juno turns, correct FENs, progressive tools visible 1,654.8 / 2,418.0 ms before completion, factual in-character commentary, no planned continuation. Primary, accept15 and review15 verified the evidence under release/notation-live. Five additional games unused. Independent qualification and recovery commands, both earlier failures, corrections and remaining coverage limits are recorded in docs/release-acceptance.md. See docs/self-hosting.md for real-provider operation. Production stack removed.

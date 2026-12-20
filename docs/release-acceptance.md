# Chesscape release acceptance

Run 01 · 20 December 2026 UTC · **Accepted**

All four modes passed the scripted checks. The [final production game](#final-production-game)
on API `a7fbe75b4332` passed two consecutive Juno turns with legal
moves, accurate observations and visible streamed tool activity.
Earlier games exposed an inaccurate comment and an interrupted turn.
Both are recorded below with the corrections and rechecks.

## Reproduce the provider-free checks

From the repository root use Bash, Node 24, npm, a prepared Python
`.venv`, Docker with Compose and Chromium. See [host setup](self-hosting.md#prepare-the-host).
Reserve `chesscape-run-01` and loopback ports 18101 and 15101 exclusively.
Development browser tests also need 15109. Stop on conflicts and allow
closing connections from a previous teardown to expire. Builds fetch
dependencies. These tests use no real model service.

```bash
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  export CHESSCAPE_SCREENSHOTS="$PWD/.scratch/runs/run-01/release"
  mkdir -p "$CHESSCAPE_SCREENSHOTS"
  bash tests/qualify.sh > "$CHESSCAPE_SCREENSHOTS/qualification.log" 2>&1
  (cd web && npm audit)
)
```

The [suite](../tests/qualify.sh) runs local preflight, `npm ci`,
`npm run build`, `npm test` and `npm run test:browser -- --workers=2` in
the client workflow. It builds both production images without cache,
runs Python unittest in the production runtime with networking disabled,
builds a separate scripted API and repeats preflight before startup.
It verifies the precache manifest against the local distribution and runs
[private deployment tests](../web/tests/deployment/private.mjs) and a
[scripted game](../web/tests/deployment/two-turns.mjs) before removing
the project and testing static hosting.

The release host used Node 24.16.0 on PATH, npm 11.13.0, Python
3.14.10 for local preflight, Python 3.13 in Docker, Compose 5.8.1 and
Chrome for Testing 151.0.7922.34 via `CHROMIUM_EXECUTABLE_PATH`. Leave
that variable unset for the default Playwright installation. For a
run-local npm cache, export `npm_config_cache="$PWD/.scratch/runs/run-01/.npm"`
before the checks.

## Build and test results

The initial npm install reported four development advisories,
including two critical ones. The production-only audit reported none.
After review, the team updated Vite to 7.3.8 and Vitest to 4.1.12,
including transitive esbuild 0.28.2. A comparison of both manifests
with the previous milestone found only development dependency changes.
The clean repeat used this revised lockfile. `npm audit` reported zero
advisories on the release date.

| Check | Result on the revised build |
| --- | --- |
| Local preflight | Passed before build and again before startup, including rendered Compose and both loopback mappings |
| Client and images | TypeScript, Vite, precache and both no-cache production images passed. The validator replayed 24,198 plies across 5,000 puzzles. |
| Client tests | 72 Vitest and 27 Playwright development browser tests passed |
| Server tests | 32 passed initially, 33 after the first prompt revision and 36 after the second, all without network access. Deliberately incomplete usage fixtures produced expected extraction warnings. |
| Deployment parity | Every one of 61 nginx files matched its local build byte for byte, including 53 precached assets. All staged design assets matched the approved originals. |

### Execution record

The original build passed a full scripted run during implementation
review. The first independent attempt ended during mobile deployment
testing with SIGTERM (exit 143). The reviewer verified the test process had exited
and removed that scripted stack. After updating the tooling and waiting
for closing sockets to expire, the fresh run passed both builds and
all three automated suites above. Its shell also received SIGTERM, about
180 seconds after launch, during the mobile portion of `private.mjs`.
No assertion failure preceded either termination. The cause is unconfirmed.

The remaining checks passed in separate shell sessions on the same
images. The reviewer restored the initial scripted settings and repeated
the complete private browser suite. The commands below document that
recovery on the **existing scripted project only**. The standard command
above includes these checks automatically.

```bash
set -euo pipefail
unset OPENAI_API_KEY ANTHROPIC_API_KEY
export COMPOSE_PROJECT_NAME=chesscape-run-01 API_PORT=18101 FRONTEND_PORT=15101
export COMPOSE_FILE=compose.yaml:tests/compose.scripted.yaml COMPOSE_DISABLE_ENV_FILE=1
export SCRIPTED_DELAY=1 SCRIPTED_ERROR= SCRIPTED_EFFORT=low
export CHESSCAPE_SCREENSHOTS="$PWD/.scratch/runs/run-01/release"
docker compose up -d --no-build --force-recreate api
docker compose exec -T frontend cat /usr/share/nginx/html/sw.js | cmp web/dist/sw.js -
node web/tests/deployment/private.mjs
node web/tests/deployment/two-turns.mjs --scripted
docker compose down --remove-orphans
node web/tests/deployment/static.mjs
(cd web && npm audit)
```

After the scripted checks, teardown left no project containers or network.
The static checks and final npm audit also exited successfully.

## Static deployment and offline verification

To build and test just the Pages artifact with Chromium installed and
15101 free, run the following from the root.

```bash
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  (cd web && npm ci && npm run build)
  node web/tests/deployment/static.mjs
)
```

Use the contents of `web/dist/` as the GitHub Pages artifact with
`index.html` at the artifact root. Publish the entire directory unchanged,
including `sw.js`, fonts, puzzle data, engine, network and
`licenses/NOTICE.md`. See the [distribution notices](../web/notices.md).
Use HTTPS, a trailing slash on the project URL and `application/wasm`
for WASM. Relative URLs and hash navigation allow a project subdirectory.
A 404 for the static site's relative `api/agents` is expected.

After publishing, load the project URL in a fresh profile and wait for
`document.documentElement.dataset.offlineReady === 'true'` and a service
worker controller. Disconnect, reload, play a3, try Vision and a puzzle,
and browse all twelve Agents. Expect an evaluation, local practice and
a roster without game controls. Close old tabs to activate an update.
A first offline visit cannot install the app. Site data eviction can
remove the offline cache or saved activity.

## Production design and behavior

The review compared the [identity](design/identity.html), [layouts](design/wireframes.html),
[state mockups](design/mockups.html) and [character gallery](design/agents.html)
with twelve full-page PNGs in `CHESSCAPE_SCREENSHOTS`. At 1280 px,
the panels sit beside the board. At 390 px they stack below it and the
selected Agent appears above the cards. The graphite squares, gold
focus, corner markers, piece silhouettes, pixel art and upper-right
evaluation badges follow the approved designs. The production Agent
panel adds move history. Mobile users scroll to see the lower controls.
The final Vision and unavailable captures come from the static pass,
which reuses the same filenames as the private checks.

An additional pass through the nginx client found no horizontal overflow
in any mode at 320, 390, 800, 801 and 1280 CSS pixels. Tabbing past the
four mode links reached a8 with a visible gold outline at each width.
The development tests checked badge placement against all twelve piece
silhouettes at 320, 390 and 801 px.

- **Open Board** passed legal play, edit isolation and restoration, promotion,
  castling, en passant, mate and draw checks. Book took precedence on the
  Italian line. Real Stockfish.js WASM scored a move outside those lines.
  Controlled scores covered the five loss bands, cancellation and failures.
- **Vision** passed keyboard and touch attempts, light and dark targets,
  fixed session orientation including Random, scoring, reload and Clear.
- **Puzzles** passed rating selection, setup before play, automatic replies,
  wrong attempts, reload, reset and final evaluation. Both b8e8 and e1e8
  solved the immediate mate in 5VimD.
- **Agents** passed split and invalid stream cases, stale results, navigation,
  orphaned requests, two-tab ownership, replacement and Clear. A failed
  roster probe hid the game while a valid in-flight response finished.

### Static and private browser results

**Static, 1280 and 390 px.** On a cold load at `/chesscape/`, the browser
installed the worker, disconnected and reloaded before visiting another
mode. It scored a3 locally, restored Vision, finished YETyn with Nxc2
and displayed all twelve profiles with both kinds of artwork. No game
controls appeared. A failed WASM download prevented readiness in a
separate installation. An update waited for the old client to close,
removed this deployment's old cache and preserved another deployment's
cache. API requests were absent from the cache.

**Private Compose, 1280 and 390 px.** Each width passed all twelve
opponent starts and endpoint checks with a scripted model and real chess
tools. Commentary and tool activity toggled independently. The thirteenth
POST sent e2e4 to Juno. Killing the API after both tools completed left
the board and history at 1.e4, with matching FEN. Only the illustrated
roster remained. Vision scoring, changing puzzles and playing d4 in
Open Board still worked. Restarting the API without rebuilding offered
Resume with e4 intact. Only explicit Retry sent POST 14, with identical
history, and appended one reply. A simulated rate limit on POST 15
preserved the next player move. Invalid effort hid play. Restoring valid
settings, clearing and reloading made no additional POST.

**Scripted two-turn rehearsal.** The line was 1.e4 a5 2.Nf3 a4.
Legal moves and Stockfish each emitted started and complete on both
turns. Tool activity first appeared 1,076.6 and 1,077.6 ms before the
respective HTTP response ends. Commentary was fixture text. Offline
backend tests separately verified both adapters, invalid histories,
allowance reduction, missing usage, disconnect cleanup, timeouts, tool
failures, validation and redacted quota diagnostics.

## Agent integration

The [prototype](../prototypes/agent-play/README.md) verified one Juno
reply, 3...Nf6, in a separate HTTP experiment. The earlier live preflight
verified the typed legal move and private tool receipt. Both passed
before implementation with OpenAI `gpt-6-luna`, OpenAIResponsesModel and
low effort. Neither ran again during acceptance.

The review checked [production turn selection](../chesscape/turn.py) and
[stream handling](../chesscape/api.py) against the experiment and
[contract](../CONTRACT.md). The model receives the position, recent
play, profile and voice examples. Each Agent must call `legal_moves`.
Pip through Mica have no native engine tool. Rivet through Nyx must call
Stockfish at depth 6 and Sable through Axiom at depth 10. The model sees
up to three first moves and scores privately and may choose any legal
move. Tool preparation removes used tools and gates typed output until
completion. The API validates move and observation and emits only public
events. The client checks legal UCI, matching game, attempt, position and
history before a single append after clean stream termination.

The authorization at stop 2 covered one production browser game with up to
two Juno replies via OpenAI `gpt-6-luna`, OpenAIResponsesModel, low effort.
Each reply allows 300 seconds, eight requests and 16,384 output tokens.
The combined limits are 16 requests and 32,768 output tokens. Reported
usage reduces the next allowance. Missing usage stops a turn. Input
charges and provider accounting still apply. No automatic repeats.

## Production live check before the commentary correction

The release operator followed [production startup](self-hosting.md#start-and-verify-readiness)
and the [one-shot procedure](self-hosting.md#authorized-production-game)
on the reviewed images with the production Compose file and an API-only
key. Private local preflight and the same-origin readiness check passed.
The browser command ran once and exited 0. No retries occurred. The
operator verified teardown. That game used both authorized turns.

The two public records and browser captures are in the run's release
evidence (`public-turns.jsonl` and `live-juno-turn-*-1280.png`). Independent
python-chess replay verified every UCI ply and both exact FENs. The
screenshots match the resulting positions, move histories, observations
and completed tool rows. The browser checked that the same game continued
with one permitted POST per White move and exactly one legal reply added
after each stream.

| Turn | History from the start | Tool activity | First visible row before HTTP completion |
| --- | --- | --- | --- |
| 1 | `e2e4 c7c5` | legal_moves and stockfish, each started and completed once | 1,593.8 ms |
| 2 | `e2e4 c7c5 g1f3 b8c6` | legal_moves and stockfish, each started and completed once | 1,813.9 ms |

**Observation 1** after 1.e4 c5

> You claimed the center at once with e4; that’s a threat worth respecting. I’m meeting it directly and welcoming the fight.

White did occupy the center with e4. Black challenges central control
through d4. The challenge fits Juno's competitive voice. The wording
is loose if read as a direct attack on e4.

**Observation 2** after 2.Nf3 Nc6

> Your knight is active, but the c-pawn still presses on my center. I respect the threat you’ve kept alive; this position is already asking for precision.

White's knight on f3 does contest d4 and e5. The c-pawn claim gets the
pressure wrong. Black is Juno. Her c5 pawn attacks b4 and d4. White's
c2 pawn attacks b3 and d3. Neither supports the claim that a c-pawn
is pressuring Juno's center. The tone fits her profile, but the second
observation falls short on accuracy.

**Judgment.** Legal play, continuation, genuine streamed activity and
brief in-character commentary passed. Neither observation revealed
candidates, variations, engine output or private reasoning. Positional
accuracy was partial. The browser's zero exit code covers its automated
assertions. Independent review identified the inaccurate claim and prompted the
first correction.

## First commentary correction

The revised prompt identifies the Agent's side and the player's side,
lists each side's pieces and labels the last six plies by color and
piece. For occupied recent destinations it includes squares controlled
by the current occupant. It asks for one verifiable fact about the board
before the reply and cautions against interpreting control as a threat.
The model still chooses the move. The stream, tool requirements, timeout,
request and output limits are unchanged.

Independent review verified this change against the failed observation.
A new scripted test checks both perspectives, including the c5 pawn's
color and attacks, the c2 pawn and the f3 knight. All 33 server tests
passed with current source in the network-disabled production runtime.

```bash
(
  set -eo pipefail
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  tar -cf - chesscape/*.py tests/*.py tests/fixtures docs/design/assets/agents/profiles.json |
    docker run --rm -i --network none -w /tmp chesscape-run-01-api \
      sh -c 'tar xf - && chmod -R u+rX chesscape tests docs && python -B -m unittest discover -s tests -v'
)
```

A supplementary offline check sampled 1,600 positions from 20 games
with random legal moves (Python seed 120, 80 positions per game).
The facts matched the piece inventories, recent move sequence and
controlled squares checked via reverse attacker lookup. FEN and history
were unchanged. These checks establish the facts supplied to the model.

The release operator rebuilt the production API (`4e98f24bbc49`) and
scripted fixture (`338b4641f556`). All 33 server tests passed again
without network access. The 1280 and 390 px private deployment checks
and the scripted game passed with the revised prompt. Tool activity
appeared 1,081.5 and 1,076.3 ms before the respective response ends.
The captures are in `release/grounding-scripted/` in the run evidence.
The scripted provider supplies fixed prose.

## Production recheck

The maintainer authorized one more game under the same model, effort
and per-turn limits. At 05:14 UTC the operator verified local preflight,
credential isolation and roster readiness with API `4e98f24bbc49`, then
ran the [production procedure](self-hosting.md#authorized-production-game)
once. After 1.e4 the browser saw an interrupted turn and exited 1 at
the interruption assertion. No Agent reply was accepted. The second turn
never started. The stack was removed without a retry.

The only diagnostic was `move_in_observation`. The completion log
`release/recheck/public-turns.jsonl` is empty. The start marker is in
`release/recheck/live-started.txt`. No rejected text was retained, so
the exact trigger, commentary quality and streaming lead time are unknown.

Offline reproduction on that image confirmed an ambiguity. White's e4
pawn controls d5 and f5. Each square name is also legal notation for a
Black pawn move, d7d5 or f7f5. The guard rejected both factual descriptions
of those squares and statements proposing the moves. A plain description
of occupying the center passed. This demonstrates a possible explanation
for the rejection.

## Second commentary correction

The prompt and typed output description now request plain language
without coordinates or chess notation. The API supplies a description
of the latest move, including relevant captures, castling, promotion,
central occupation, development and check. Tone examples with square
names are omitted. Each of the twelve profiles retains an approved example.
The candidate guard remains in place. Accepted prose is returned unchanged.

All 36 server tests passed without networking, including checks for
the notation ambiguity, latest move descriptions and all twelve prompts.
A second offline sample of 1,600 positions confirmed the descriptions
matched the moves, omitted square names and left the board unchanged.

Before filtering the three non-Juno examples, API `d228c1971632`
passed both private browser widths and scripted Juno playback. Tool rows
preceded response completion by 1,069.8 and 1,078.1 ms
(`release/notation-scripted/`). The final API `a7fbe75b4332` matched
the reviewed source and passed all 36 tests. Its scripted fixture
`ca5444ff0f00` returned a legal reply to 1.e4 with the expected tools
for each of the twelve Agents.

## Final production game

**Passed at 05:21 UTC.** The maintainer authorized one new game and up
to five further games only if needed, under the same OpenAI
`gpt-6-luna`, OpenAIResponsesModel, low-effort configuration and limits.
The operator ran the [one-shot production check](self-hosting.md#authorized-production-game)
once on API `a7fbe75b4332`. It exited 0. The operator removed the stack
and left all five conditional games unused.

Independent python-chess replay matched every ply and both FENs in
`release/notation-live/public-turns.jsonl`. The two screenshots in that
directory matched the positions, move lists, commentary and completed
tool rows. The browser continued the same game, with one POST per White
move and one reply appended each time. Both `legal_moves` and `stockfish`
started and completed exactly once on each turn.

| Cumulative history | First visible tool row before HTTP completion |
| --- | --- |
| `e2e4 c7c5` | 1,654.8 ms |
| `e2e4 c7c5 g1f3 d7d5` | 2,418.0 ms |

**After 1.e4 c5**

> You’ve planted a pawn in the center; I’m meeting that challenge directly.

White occupied the center with a pawn. Black's c5 pawn contests d4.

**After 2.Nf3 d5**

> You brought your kingside knight off its starting rank; I respect the sharp development and will contest the center.

White's kingside knight moved from g1 to f3. Both comments fit Juno's
competitive voice. The phrase “will contest the center” uses future
tense, but players saw it only alongside the committed 2...d5. That
move already occupied a central square and attacked e4. The phrase
revealed no follow-up maneuver, candidate move or planned variation.
Neither observation exposed engine analysis or private reasoning.

## Limits

- The Pages test uses a local project subpath. No public site was
  published. Browser coverage is Chromium with desktop and mobile
  viewport and touch emulation. Physical devices and other engines remain
  untested here.
- Target Elo is uncalibrated. Two turns cannot establish consistent
  strength, personality or commentary accuracy across all twelve Agents.
  Pattern checks cannot exclude every disclosure in prose. Anthropic
  transport was simulated.
- Activity is local to the browser. Without Web Locks, an unclean exit
  of the tab making a request can delay Retry up to 330 seconds.
- The opening list is small. Evaluations use depth 10 and may be omitted
  if the local worker fails or times out. Native Agent assistance and
  browser evaluation are independent.

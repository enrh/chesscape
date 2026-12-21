# 07: Browse Agents and track availability

Status: ready-for-agent

Outcome: integrated

**What to build:** Browse the complete roster under any hosting condition and expose availability changes to the game.

**Blocked by:** [01 Play and resume a standard game](01-standard-game.md)

**Ownership** · Agents worker owns roster, availability client and tests. Integrator registers the mode and assets.

[Stories 10–11, 14](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#availability-and-game-lifecycle) · [Characters](../../../docs/design/agents.html) · [ADR 0001](../../../docs/adr/0001-agent-availability.md) · [Mockups](../../../docs/design/mockups.html) · [Verified prototype](../../../prototypes/agent-play/README.md)

## Acceptance and validation

- [x] Bundle the 12 profiles, portraits and full figures. Verify order, IDs, Elo, text and artwork. Render final portraits in place of initials and full selected art. Require no profile request.
- [x] Probe uncached relative GET ./ready only while visible in Agents on entry, focus, reconnect and every 15 seconds. Reject redirects, time out after three seconds, ignore obsolete responses and accept only 204.
- [x] Test with controlled time and HTTP plus desktop and mobile browser selection. Unknown, offline, 404, HTML 200 and failed readiness show only the illustrated roster with zero game controls. Preserve saved games and selection. Recovery stays in the roster and signals play availability to 09.

## Comments

2026-12-20 22:13:04 UTC · 07 · Started build07 in parallel with 06 and 08.

2026-12-20 22:15:36 UTC · 07 · build07 delivered. Primary rerun of build, 9 readiness cases and two browser journeys passed. audit07 now reviewing.

2026-12-20 22:16:12 UTC · 07 · Integrated after independent audit07 and primary verification. No implementation defect. Primary also inspected production desktop/mobile portraits and all 12 choices. audit07 requested explicit absence of controls while pending and after HTML 200 once 09 adds them. Shared hook watchReadiness handles stale responses.

2026-12-20 22:58:24 UTC · Stage 15 verification · All 12 illustrations and roster-only behavior passed with missing API, HTML fallback, offline and real outage. [Evidence](../../runs/run261220-01/verification/07-final/run.log)

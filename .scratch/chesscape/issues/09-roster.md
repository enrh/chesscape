# 09: Browse and rediscover Agent play

Status: complete

**Blocked by:** [01 Remember mode and activity](01-shell.md)

**What to build:** Browse every opponent without an API and discover when play becomes available.

**Ownership:** Agents owner owns roster, selection, availability and probe tests.

**References:** [Stories 10, 14](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [agents](../../../docs/design/agents.html), [mockups](../../../docs/design/mockups.html), [discovery](../../../docs/adr/0002-same-origin-agent-play.md), [contract](../../../CONTRACT.md).

## Acceptance and validation

- [x] Always render twelve bundled profiles with names, target Elo, descriptions, portraits and full bodies. Keep selection separate from saved opponent and show selected profile above mobile cards.
- [x] Start unavailable. Probe relative ./api/agents without caching on entry, focus, reconnect, transport failure and every 15 seconds while visible. Time out at three seconds and ignore superseded responses.
- [x] Require HTTP 200 JSON matching all projections by ID without the unavailable flag. Otherwise hide board and all game actions including Clear and preserve saved data. On recovery stay browsing and offer Start and applicable Resume game for the saved opponent through callbacks.
- [x] Use controlled clocks and HTTP fixtures for missing, HTML, incompatible, stale, flagged and restored services. Assert zero POSTs. Verify all selections and artwork at both layouts.

## Comments

- 2026-12-20 04:12 UTC · Fresh implementer `implement09` assigned after approval. Roster and API availability detection.

- 2026-12-20 04:16 UTC · `check09` identified missing online Clear and requested a five-field HTTP fixture. Worker added both plus mobile focus and scrolling on selection. Primary verified source, reran the 3 availability tests and confirmed the new browser assertions. Worker passed both widths with zero POSTs. Await integrated rerun with 04.

- 2026-12-20 04:19 UTC · Integrated rerun with 04 passed. Both browser widths verified the full gallery including the last mobile card. Game callbacks integrate in 10.

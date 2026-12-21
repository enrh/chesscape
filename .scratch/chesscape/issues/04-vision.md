# 04: Practice Vision

Status: ready-for-agent

**What to build:** Practice coordinates continuously on an empty board with an accurate first-try score.

**Blocked by:** [01 Play and restore standard Open Board](01-standard-board.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Vision mode and its tests.

See [stories 2–3, 6–8](../spec.md#user-stories), [architecture](../../../docs/architecture.md#activity-records) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Show a large contrasting target on its true square color and all feedback in the panel. Sample Random once on selection or choose White or Black. Never time or auto-flip the session.
- [x] Keep the target after misses. On a hit count one solve and a first-try solve only if unmissed, then choose a different target. Preserve orientation, score, target and missed flag across navigation and reload until clear.
- [x] Test deterministic draws, repeated misses, hits and manual flips with Vitest. Exercise both target colors, reload after miss, scoring and clear in the browser.

## Execution record

- Resolved by build04. The panel displays the resolved side for Random with or without coordinates. Repeated misses update the live region.
- Audit04 identified both feedback gaps. Worker fixed them and added regression coverage.
- Three focused Vitest checks, production build and both desktop and touch browser tests passed on the revision. No assistive hardware was tested.

## Comments

- 2026-12-21 14:58 UTC · Assigned build04 with 03–05 running in parallel.

# Serve one static client and discover the Agent API at runtime

Ship the complete client, roster and local chess tools in every frontend artifact. The operator can serve that artifact alone or proxy its relative `./api/` path to the stateless Agent service. Checking the uncached public roster works on a project subpath, needs no provider access and lets an already open page discover recovery.

This makes a same-origin proxy part of self-hosting. It eliminates a second build, client-side provider configuration and cross-origin setup. The service worker must exclude the API, even when a previous roster check succeeded. A compatible roster proves reachability only. A failed provider turn still needs the recovery behavior in [ADR 0001](0001-resume-agent-games.md).

# 0001. Discover Agent play at the application origin

Proposed for build approval.

The static demo and a self-hosted game share the same frontend. The roster is
always local. A server may be reachable but lack an engine or provider key.
Probing with a model turn could spend money on page load or after an outage.

Use a relative, uncached `GET ./ready` while Agents is visible. Only 204 enables
play. The self-hosted frontend proxies the Agent paths to the API on its private
Compose network. A static host needs no API configuration. It can return a
404 or even an HTML fallback without enabling play.

This rules out a separate demo build and a browser setting for arbitrary model
servers. Self-hosting requires a streaming proxy. Readiness tests local setup
only. A provider can still reject the next turn. Preserve the current Agent
game across failures, offer named resume on recovery and require explicit
retry for an interrupted turn. Automatic retries could duplicate cost even if
the browser discarded every late result.

See [the deployment and turn contracts](../architecture.md#agent-play).

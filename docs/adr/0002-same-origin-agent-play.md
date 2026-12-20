# Discover Agent play through a same-origin roster request

GitHub Pages and a private installation share a static build. A browser can
lose access to the API mid-game and regain it while browsing the roster.

Resolve `./api/agents` relative to the application directory. The private
host proxies `./api/` to the stateless service. Require a fresh, compatible
roster response before showing game controls. The service can flag missing
local configuration on that response. Exclude all API traffic from offline
caches. Never send a move to test availability.

This keeps credentials and provider configuration on the server. Static
hosting can return a harmless 404. Private hosts must provide the proxy,
including unbuffered streaming. Discovery cannot guarantee provider access,
so a failed turn still needs [explicit recovery](0001-pending-agent-turns.md).

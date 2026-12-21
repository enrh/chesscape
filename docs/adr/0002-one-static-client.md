# Serve one static client and discover Agent play at runtime

The same files must support a GitHub Pages project path, offline practice and self-hosted games. Bundle the full roster, rules, browser engine, puzzle data and artwork. Use a service worker scoped to the application directory. Keep activities in browser storage, separate from the download cache.

The self-hosted web server proxies relative API routes to the stateless service. A fresh, matching roster response enables game controls. A failed probe leaves the bundled profiles browsable and the saved game intact. Connectivity can change during a session, so the client repeats this inexpensive check. Only an explicit play action may initiate a model request.

This keeps public hosting independent of backend configuration. An operator enabling play must serve the client and API at the same origin. A working roster establishes compatibility and reachability. Provider readiness is known only when playing.

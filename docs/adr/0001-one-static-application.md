# Keep one static application for both deployments

Players need the same saved activities, roster and analysis when the API disappears. Ship the complete application, including a single-threaded Stockfish worker, under a relative base path and probe for a same-origin API at runtime. This increases the initial offline download and requires a proxy for self-hosted play, but keeps GitHub Pages independent of server settings and allows recovery without a rebuild.

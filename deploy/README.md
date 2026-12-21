# Local Compose deployment

From the repository root, select an unused project name beginning with `chesscape-`, two unused loopback ports, and a supported model and effort. Export COMPOSE_PROJECT_NAME, FRONTEND_PORT, API_PORT, CHESSCAPE_MODEL and CHESSCAPE_EFFORT. Export only the selected provider's key for real turns. A dummy key suffices for local preflight. Avoid shell tracing. The API reads its key from the container runtime environment. People who can reach the API or frontend can submit paid turns.

```sh
.venv/bin/python preflight.py --project "$COMPOSE_PROJECT_NAME" \
  --frontend-port "$FRONTEND_PORT" --api-port "$API_PORT" \
  --model "$CHESSCAPE_MODEL" --effort "$CHESSCAPE_EFFORT"
docker compose config -q
DOCKER_BUILDKIT=0 docker build -t "$COMPOSE_PROJECT_NAME-api" -f deploy/api.Dockerfile .
DOCKER_BUILDKIT=0 docker build -t "$COMPOSE_PROJECT_NAME-frontend" -f deploy/frontend.Dockerfile .
docker compose up -d --no-build
```

Open http://127.0.0.1 at FRONTEND_PORT. The API serves /agents and /agent/{id}/move at API_PORT. Both routes also work under /api on the site. For development, run `npm ci && npm run dev` inside frontend with API_PORT exported.

If Docker has exhausted automatic address pools, inspect host routes and Docker network IPAM settings and choose a free, disjoint subnet. Set networks.default.ipam.config in a local compose.override.yaml before preflight. Keep the same file and project environment for every command. After starting the services, verify DNS and TLS from the API container to the selected provider without transmitting credentials. Use `docker compose down` to release the project's ports and network.

## Keyless verification

With both provider keys unset, use the test override to mount the scripted FunctionModel and delayed stream. Include `-f compose.override.yaml` following the base file if using a subnet override. The stream check polls GET /agents for up to 30 seconds before submitting its first scripted move. Run Vite with API_PORT exported and include its /api URL as another argument to stream.py.

```sh
docker compose -f compose.yaml -f tests/deployment/compose.scripted.yaml up -d --no-build api
python tests/deployment/stream.py "http://127.0.0.1:$API_PORT" "http://127.0.0.1:$FRONTEND_PORT/api"
docker compose stop api
(cd frontend && TEST_BASE_URL="http://127.0.0.1:$FRONTEND_PORT/" npx --no-install playwright test open.spec.ts)
docker compose up -d --no-build --force-recreate api
curl --fail --retry 10 --retry-all-errors --retry-delay 1 "http://127.0.0.1:$FRONTEND_PORT/api/agents"
```

Run `DEV_PORT=26133 python tests/deployment/dev_proxy.py` with an unused development port to verify the query-bearing API root and outage diagnostics against a temporary loopback fixture.

For the image boundary check, use a unique dummy key for the API at startup. Verify the frontend environment, static files, logs and diagnostics exclude that value. Scan both saved images including compressed layers.

```sh
docker image save -o /tmp/chesscape-images.tar "$COMPOSE_PROJECT_NAME-api" "$COMPOSE_PROJECT_NAME-frontend"
python tests/deployment/scan.py /tmp/chesscape-images.tar "$SENTINEL"
```

## Distribution inventory

With both production containers running, `python deploy/inventory.py --output /tmp/chesscape-notices` reads the running images and prints their IDs. Compare the generated directory with deploy/notices using `diff -qr`. On intentional package or platform changes, review the diff and replace the checked-in inventory. Save built IDs with release evidence separately from the static site. Images are built locally for the host platform. The checked-in inventory describes linux/amd64. Its package-level entries identify Debian source revisions, Alpine upstreams and package checksums, installed Python versions, and the native Stockfish executable hash. The two archives preserve license and copyright files shipped in the images. See backend/notices for the Python dependency and Stockfish notices. Review corresponding source and any additional upstream notices before redistributing server images.

## Integrated scripted qualification

From the repository root, export the five deployment settings above and two additional unused loopback ports, DEV_PORT and STATIC_PORT. Run the following with Node 24, Python, Chromium, Docker Compose and the local preflight environment installed.

```sh
tests/deployment/qualify
```

The command unsets both provider keys and disables Compose's implicit environment file. Local preflight receives a placeholder for its selected provider and omits the live flag. The test server uses a FunctionModel throughout. The run checks production builds, identical static and container files, shared TypeScript/Python fixtures, native Stockfish, direct and proxied streaming, and production browsers. The browser suite includes a real service worker, a project-path static site and an API stop/restart during play. Each step has a marker and the final line reports its exit status. Teardown releases the run's project and temporary servers. Use a fresh project name without existing containers, volumes or networks.

Set CHROMIUM_PATH to select the browser executable and PREFLIGHT_PYTHON to select an existing preflight interpreter. PYTEST_WHEELHOUSE can point to a directory of locked Python test distributions for installation without an index. Set QUALIFICATION_VIEWS to an absolute output directory to retain full-page PNGs at 1280 and 320 pixels for comparison with the design references.

Run the offline API suite from the repository root using the production image and no credentials.

```sh
tar -cf - tests/agent tests/fixtures | docker run --rm -i --network none chesscape-run-261221-01b-api:latest sh -c 'cd /tmp && tar xf - && PYTHONPATH=/app:/tmp/tests/agent python -m unittest discover -v -s tests/agent'
```

For isolated browser integration, mount `tests/agent/controlled.py` read-only at
`/app/controlled.py` and override the API command with
`python -m uvicorn controlled:app --host 0.0.0.0 --port 8000 --no-access-log`.
Ensure the mounted file is readable by the container user. Omit all provider
keys. Each move uses the profile's real tools. The offline model picks from
the full legal list, preferring a move outside engine suggestions.

The optional control file inside the API container is `/tmp/agent-control`.
Set it atomically, for example with
`docker compose exec -T api sh -c 'echo hold > /tmp/mode && mv /tmp/mode /tmp/agent-control'`.
Use `hold` before a POST to pause after tool activity. Change to `fail` to
finish with a model-unavailable error while keeping the roster healthy.
Change to `success` for subsequent retries or to release a held success.
A missing file defaults to success.

For a 0660 checkout, make a temporary readable copy with
`install -m 0444 tests/agent/controlled.py /tmp/chesscape-controlled.py`
and mount that copy. A remote daemon can build a test-only derivative
without bind mounts. In a temporary directory, copy controlled.py and
write the following Dockerfile. Use the derivative only for isolated tests.

```dockerfile
FROM chesscape-run-261221-01b-api:latest
USER root
COPY controlled.py /app/controlled.py
RUN chmod 0444 /app/controlled.py
USER nobody
CMD ["python", "-m", "uvicorn", "controlled:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
```

Shared cases live in `tests/fixtures/agent-turns.json`. Replay `pending` for
every stream. Split the UTF-8 encoded body at `splitByte` where supplied.
The `disconnect` case raises a transport error after the last byte. For
`stale`, reset or replace the game before resolving the stream. Both leave
the active game's saved record unchanged.

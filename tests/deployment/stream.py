"""Run against each direct, Nginx or Vite base URL supplied on the command line."""
import json
import sys
import time
from urllib.error import URLError
from urllib.request import Request, urlopen


def check(base):
    deadline = time.monotonic() + 30
    while True:
        try:
            with urlopen(base + "/agents", timeout=5) as response:
                assert len(json.load(response)) == 12
            break
        except (URLError, ConnectionError, TimeoutError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.25)
    request = Request(base + "/agent/pip/move", data=b'{"moves":[]}',
                      headers={"Content-Type": "application/json", "Accept-Encoding": "gzip"})
    with urlopen(request, timeout=10) as response:
        assert response.headers.get("Content-Encoding") is None
        events = [(json.loads(line), time.monotonic()) for line in response]
        closed = time.monotonic()
        assert events[0][0]["event"] == "tool"
        assert events[-1][0]["event"] == "result"
        assert events[-1][1] - events[0][1] >= 0.25
        assert closed - events[-1][1] >= 0.25
    with urlopen(request, timeout=10) as interrupted:
        assert json.loads(interrupted.readline())["event"] == "tool"
    with urlopen(base + "/agents/pip", timeout=5) as recovered:
        assert json.load(recovered)["id"] == "pip"


if __name__ == "__main__":
    for url in sys.argv[1:]:
        check(url.rstrip("/"))
        print("Passed", url)

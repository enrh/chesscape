"""Check Vite routing and outage diagnostics against a loopback HTTP fixture."""
import json
import os
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


class EchoPath(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(self.path).encode())

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ["DEV_PORT"])
    sentinel = "outage-query-marker"
    with HTTPServer(("127.0.0.1", 0), EchoPath) as api:
        threading.Thread(target=api.serve_forever, daemon=True).start()
        with tempfile.TemporaryFile(mode="w+") as log:
            vite = subprocess.Popen(
                ["node_modules/.bin/vite", "--host", "127.0.0.1", "--port", str(port), "--strictPort"],
                cwd="frontend", stdout=log, stderr=log,
                env={**os.environ, "API_PORT": str(api.server_port)},
            )
            try:
                url = f"http://127.0.0.1:{port}/api?x={sentinel}"
                deadline = time.monotonic() + 10
                while True:
                    try:
                        with urlopen(url, timeout=2) as response:
                            assert json.load(response) == "/?x=" + sentinel
                        break
                    except URLError:
                        if time.monotonic() > deadline or vite.poll() is not None:
                            raise
                        time.sleep(0.1)
                api.shutdown()
                api.server_close()
                try:
                    urlopen(url, timeout=2)
                except HTTPError as error:
                    assert error.code == 500 and b"<html" not in error.read().lower()
                else:
                    raise AssertionError("API outage must fail the request")
            finally:
                vite.terminate()
                vite.wait(timeout=5)
            log.seek(0)
            output = log.read()
            assert "Chesscape API connection failed." in output
            assert all(value not in output for value in (sentinel, "ECONNREFUSED", "at TCPConnect"))
            print("Query rewrite and sanitized outage passed")

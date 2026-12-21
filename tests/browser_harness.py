"""Serve a production build under a project path and open cached Chromium."""
import functools
import os
import threading
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

class Handler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Browser navigation may cancel an in-flight asset download.

    def send_head(self):
        if not self.path.startswith("/chesscape/"):
            self.send_error(404)
            return None
        return super().send_head()

    def translate_path(self, path):
        return super().translate_path(path.removeprefix("/chesscape"))

    def log_message(self, *args):
        pass


@contextmanager
def browser_app(mobile=False, directory=None, service_workers="allow"):
    dist = Path(directory or os.environ.get("CHESSCAPE_DIST", ROOT / "dist")).resolve()
    if not (dist / "index.html").is_file():
        raise RuntimeError("Build the client before running browser checks")
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=dist))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(
                executable_path=os.environ.get("CHESSCAPE_CHROMIUM"),
                args=["--no-sandbox"],
                env={key: os.environ[key] for key in ("HOME", "PATH") if key in os.environ},
            )
            context = browser.new_context(service_workers=service_workers, viewport={"width": 390 if mobile else 1440,
                                                    "height": 844 if mobile else 980},
                                          has_touch=mobile, is_mobile=mobile)
            page = context.new_page()
            page.goto(f"http://127.0.0.1:{server.server_port}/chesscape/")
            page.wait_for_selector('[data-square="e2"]')
            yield page
            browser.close()
    finally:
        server.shutdown()
        thread.join()
        server.server_close()

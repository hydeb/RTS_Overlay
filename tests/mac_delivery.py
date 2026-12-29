"""CI-only delivery for Safari tests. No external hosts or shipped code changes."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
from pathlib import Path
import secrets
import subprocess
from threading import Event, Thread

ASSETS = ("index.html", "app.js", "orders.js", "guides.js", "session.js",
          "style.css", "crest.svg", "landscape.svg")
EXTRA = ("Mac-Check.html", "check.css", "check.js")
MIME = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}


@contextmanager
def fixture(entry, diagnostic):
    # Map exact test URLs to known bytes. Never serve a directory or translate
    # a request into a filesystem path. Only the CI observer knows the receipt URL.
    files = {}
    for prefix, folder, names in [("release", entry.parent, ASSETS),
                                  ("kit", diagnostic.parent, ASSETS + EXTRA)]:
        for name in names:
            source = folder / name
            files["/" + prefix + "/" + name] = (MIME[source.suffix], source.read_bytes())
    signal = Event()
    token = "/" + secrets.token_hex(24)
    result = []

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            if self.headers.get("Host") != host:
                self.send_error(400)
                return
            if not result and self.path in (token + "/pass", token + "/fail"):
                result.append(self.path.endswith("/pass"))
                self.send_response(204)
                self.end_headers()
                signal.set()
                return
            if self.path not in files:
                self.send_error(404)
                return
            mime, body = files[self.path]
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)

    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        host = "127.0.0.1:" + str(server.server_port)
        origin = "http://" + host
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield origin, origin + token, signal, result
        finally:
            server.shutdown()
            thread.join()


def finder_check(diagnostic, channel):
    # Only on fresh hosted workers. Opening a local page through Launch Services
    # exercises the same file access path as Finder, independent of WebDriver.
    if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
        raise RuntimeError("Finder smoke test requires a disposable hosted Mac")
    _, receipt, signal, result = channel
    # Keep the original diagnostic page, scripts and policy intact. The extra
    # test document reports only a fixed outcome by navigating to loopback.
    probe = diagnostic.with_name("local-probe.html")
    html = diagnostic.read_text(encoding="utf-8")
    if html.count("</head>") != 1:
        raise ValueError("Unexpected diagnostic markup")
    with probe.open("x", encoding="utf-8") as stream:
        stream.write(html.replace("</head>", '<script defer src="observer.js"></script></head>'))
    with probe.with_name("observer.js").open("x", encoding="utf-8") as stream:
        stream.write("const receipt = " + json.dumps(receipt) + ";\n" + """
(() => {
  const deadline = Date.now() + 20000;
  const timer = setInterval(() => {
    const text = document.getElementById('checkTitle')?.textContent;
    const passed = text === 'Core checks passed' && location.protocol === 'file:' &&
      document.querySelectorAll('#findings li').length === 5 &&
      !document.querySelector('#findings .fail');
    if (!passed && text !== 'Check incomplete' && Date.now() < deadline) return;
    clearInterval(timer);
    location.replace(receipt + (passed ? '/pass' : '/fail'));
  }, 250);
})();
""")
    subprocess.run(["/usr/bin/open", "-b", "com.apple.Safari", str(probe)], check=True, timeout=15)
    if not signal.wait(45):
        raise RuntimeError("No result from the local Safari file check")
    if result != [True]:
        raise RuntimeError("Safari opened the local test document but failed its core checks")

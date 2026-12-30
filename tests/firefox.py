"""Ubuntu CI smoke test of the same ZIP with preinstalled Firefox and geckodriver.

Only a temporary web-content session is used. No browser UI access, custom
certificate trust, external sites or third-party WebDriver client packages.
"""
import base64
from contextlib import contextmanager
import hashlib
from http.client import HTTPConnection
import json
from pathlib import Path
import re
from selectors import DefaultSelector, EVENT_READ
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import monotonic, sleep

from browser import check, extract
from safari import exercise_guide, exercise_recovery


@contextmanager
def driver():
    host = "127.0.0.1"
    with subprocess.Popen(["geckodriver", "--host", host, "--port", "0"],
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as process:
        try:
            with DefaultSelector() as selector:
                selector.register(process.stdout, EVENT_READ)
                check(selector.select(timeout=15), "Driver startup timed out")
                first = process.stdout.readline().decode("ascii", "replace")
                address = re.search(r"Listening on 127\.0\.0\.1:(\d+)", first)
                check(address, "Expected an ephemeral loopback listener")
                port = int(address[1])

            def request(method, path, payload=None):
                client = HTTPConnection(host, port, timeout=40)
                try:
                    client.request(method, path, None if payload is None else json.dumps(payload),
                                   {"Content-Type": "application/json"})
                    response = client.getresponse()
                    data = json.loads(response.read())["value"]
                    if response.status != 200:
                        raise RuntimeError("Firefox command failed: " + str(data.get("error")))
                    return data
                finally:
                    client.close()

            session = request("POST", "/session", {"capabilities": {"alwaysMatch": {
                "browserName": "firefox", "acceptInsecureCerts": False,
                "moz:firefoxOptions": {"args": ["-headless"]},
            }}})
            path = "/session/" + session["sessionId"]
            try:
                yield session["capabilities"], lambda cmd, data=None: request(
                    "GET" if data is None else "POST", path + "/" + cmd, data)
            finally:
                request("DELETE", path)
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()


def exercise(entry, output, report):
    with driver() as (caps, command):
        report["version"] = caps["browserVersion"]
        print("Testing Firefox", report["version"], flush=True)

        def script(code):
            return command("execute/sync", {"script": "const get = id => document.getElementById(id); " + code,
                                             "args": []})

        command("url", {"url": entry.as_uri()})
        check(script("return get('title').textContent === 'Scout Rush' && get('library').childElementCount === 8"),
              "Starter library failed")
        script("get('hud').click(); get('hudDemo').click()")
        check(script("""return Array.from(get('hudValues').querySelectorAll('b'), b=>b.textContent)
            .join(',') === '18,425,120,63,200,2'"""), "Incorrect simulated HUD readings")
        script("get('hudStop').click(); get('hudDone').click()")
        check(script("return get('hudBar').hidden && get('hudFrame').width === 0"), "HUD did not clear")
        report["hud_sample"] = True
        script("get('next').click(); get('play').click()")
        deadline = monotonic() + 8
        while script("return get('elapsed').textContent") == "00:00":
            check(monotonic() < deadline, "Firefox clock did not advance")
            sleep(.2)
        script("get('play').click(); get('compact').click()")
        check(script("""return get('stage').textContent.startsWith('Step 2 of') &&
            get('play').getAttribute('aria-label') === 'Start timer' &&
            get('restore').getBoundingClientRect().width > 0 &&
            get('panel').scrollWidth <= get('panel').clientWidth + 1"""), "Compact mode failed")
        (output / "firefox-compact.png").write_bytes(base64.b64decode(command("screenshot"), validate=True))
        script("""get('restore').click(); get('new').click();
            document.querySelector('.picker button').click();
            get('body').querySelector('button.primary').click()""")
        check(script("return get('title').textContent === 'New strategy' && !!get('notes').querySelector('svg')"),
              "Editor did not save a symbol")
        command("refresh", {})
        check(script("return get('library').textContent.includes('New strategy')"), "Saved guide failed to reload")
        # Resource Timing complements the Chromium request guard. It only sees
        # resources reported for this page, not browser services or all attempts.
        check(script("""return performance.getEntriesByType('resource').every(e =>
            e.name.startsWith('file:'))"""), "Non-file resource in Firefox")
    report["passed"] = True


def main(archive, kit=None):
    output = Path("browser-results")
    output.mkdir(exist_ok=True)
    report = {"sha256": hashlib.sha256(archive.read_bytes()).hexdigest(), "passed": False}
    with TemporaryDirectory() as temp:
        exercise(extract(archive, Path(temp).resolve()), output, report)
    if kit is not None:
        # Exercise the same W3C commands even when hosted Macs are unavailable.
        # Only Safari itself can produce a Safari result.
        report["browser"] = "firefox"
        with TemporaryDirectory() as temp, driver() as (caps, command):
            check(caps["browserName"].lower() == "firefox", "Expected Firefox")
            root = Path(temp).resolve()
            exercise_guide(command, extract(archive, root / "release"),
                           extract(kit, root / "kit").with_name("Mac-Check.html"), output, report)
            report["file_recovery"] = exercise_recovery(command, root / "release/index.html")
            check(report["file_recovery"] == "reloaded", "Missing Firefox recovery after reload")
        report["kit_sha256"] = hashlib.sha256(kit.read_bytes()).hexdigest()
    (output / "firefox.json").write_text(json.dumps(report, indent=2) + "\n")
    print("Firefox smoke", json.dumps(report))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None)

"""Run the packaged guide in installed Safari on a disposable Mac.

Use the preconfigured driver and Launch Services. No browser preference
changes or external sites. Only synthetic test data and the extracted ZIPs.
"""
import base64
from contextlib import contextmanager
import hashlib
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import monotonic, sleep
from urllib.parse import quote

from browser import check, extract
from mac_target import identify
from mac_delivery import fixture, finder_check, recovery_copy


@contextmanager
def safari():
    host = "127.0.0.1"
    with socket.socket() as sock:
        sock.bind((host, 0))
        port = sock.getsockname()[1]

    def request(method, path, payload=None):
        client = HTTPConnection(host, port, timeout=55)
        try:
            client.request(method, path, None if payload is None else json.dumps(payload),
                           {"Content-Type": "application/json"})
            response = client.getresponse()
            value = json.loads(response.read())["value"]
            if response.status != 200:
                # No message fragments, user paths, DOM source or driver logs.
                raise RuntimeError("Safari WebDriver: " + str(value.get("error")))
            return value
        finally:
            client.close()

    with subprocess.Popen(["/usr/bin/safaridriver", "-p", str(port)],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as process:
        try:
            deadline = monotonic() + 15
            while True:
                check(process.poll() is None, "Safari driver exited before startup")
                try:
                    if request("GET", "/status").get("ready"):
                        break
                except ConnectionRefusedError:
                    pass
                check(monotonic() < deadline, "Safari driver readiness timed out")
                sleep(.2)
            print("Requesting isolated Safari session", flush=True)
            session = request("POST", "/session", {"capabilities": {"alwaysMatch": {"browserName": "safari"}}})
            path = "/session/" + quote(session["sessionId"], safe="")
            try:
                yield session["capabilities"], lambda cmd, data=None: request(
                    "GET" if data is None else "POST", path + "/" + cmd, data)
            finally:
                request("DELETE", path)
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()


def exercise_recovery(command, entry):
    command("url", {"url": recovery_copy(entry).as_uri()})
    deadline = monotonic() + 20
    while monotonic() < deadline:
        state = command("execute/sync", {"script": "return document.body?.dataset.recovery || null", "args": []})
        if state:
            check(state in ("session", "reloaded"), "Local library recovery failed")
            return state
        sleep(.2)
    raise RuntimeError("Local recovery check timed out")


def exercise_guide(command, entry, diagnostic, output, report, origin=None):
    def script(code):
        return command("execute/sync", {"script": "const el = id => document.getElementById(id); " + code,
                                         "args": []})

    def click(selector):
        ref = command("element", {"using": "css selector", "value": selector})
        element = quote(ref["element-6066-11e4-a52e-4f735466cecf"], safe="")
        command("element/" + element + "/click", {})

    def wait_for(code, detail):
        deadline = monotonic() + 12
        while not script("return " + code):
            check(monotonic() < deadline, detail)
            sleep(.2)

    def local_resources():
        prefix = 'file:' if report["transport"] == "file" else origin + "/"
        check(script("const prefix = " + json.dumps(prefix) + ";" + """
            return location.href.startsWith(prefix) &&
            performance.getEntriesByType('resource').every(r => r.name.startsWith(prefix))"""),
              "Unexpected page or resource origin")

    print("Opening the extracted file and checking startup", flush=True)
    command("url", {"url": entry.as_uri()})
    report["transport"] = "file"
    kit_url = diagnostic.as_uri()
    # Some driver sessions stay on a placeholder page after file navigation.
    # Only fall back if the static entry markup itself never reached the DOM.
    # Once present, a failed script, layout or interaction must fail the job.
    if origin:
        deadline = monotonic() + 5
        while True:
            source = command("source")
            if 'id="title"' in source or 'src="app.js"' in source:
                break
            if monotonic() >= deadline:
                report["file_navigation"] = {
                    "fileScheme": command("url").startswith("file:"),
                    "empty": not source,
                }
                print("Driver did not reach guide markup", report["file_navigation"], flush=True)
                report["transport"] = "loopback"
                command("url", {"url": origin + "/release/index.html"})
                kit_url = origin + "/kit/Mac-Check.html"
                break
            sleep(.2)
    wait_for("!!el('title') && document.readyState === 'complete'", "Missing guide document")
    print("Guide document loaded via", report["transport"], flush=True)
    check(script("""return el('title').textContent === 'Scout Rush' &&
        el('library').childElementCount === 8 && el('resources').childElementCount === 6 &&
        getComputedStyle(el('resources')).display === 'grid'"""), "Guide scripts or CSS failed to load")
    local_resources()
    print("Checking generated HUD sample without browser capture permissions", flush=True)
    click("#hud")
    click("#hudDemo")
    check(script("""return Array.from(el('hudValues').querySelectorAll('b'), b=>b.textContent).join(',')
        === '18,425,120,63,200,2'"""), "Incorrect simulated HUD readings")
    click("#hudStop")
    click("#hudDone")
    check(script("return el('hudBar').hidden && el('hudFrame').width === 0"), "HUD did not clear")
    report["hud_sample"] = True
    click("#next")
    check(script("return el('stage').textContent.startsWith('Step 2 of')"), "Step did not advance")
    click("#play")
    wait_for("el('elapsed').textContent !== '00:00'", "Clock did not advance")
    click("#play")
    paused = script("return el('elapsed').textContent")
    sleep(1.3)
    check(script("return el('elapsed').textContent") == paused, "Timer did not pause")

    print("Checking the overlay and return to the main view", flush=True)
    click("#overlay")
    wait_for("!el('detached').hidden || el('restore')?.offsetWidth > 0", "No usable overlay")
    if script("return !el('detached').hidden"):
        report["overlay"] = "Document PiP"
        check(script("""const doc = window.documentPictureInPicture.window.document;
            return doc.getElementById('stage').textContent.startsWith('Step 2 of')"""), "PiP lost step")
        script("window.documentPictureInPicture.window.close()")
        wait_for("!!el('panel')", "Panel did not return")
    else:
        report["overlay"] = "compact fallback"
        check(script("""return el('panel').clientWidth > 0 &&
            el('panel').scrollWidth <= el('panel').clientWidth + 1"""), "Compact overflow")
        click("#restore")
    check(script("return el('title').offsetWidth > 0 && el('stage').textContent.startsWith('Step 2 of')"),
          "Guide state lost on return")
    (output / (report["browser"] + "-guide.png")).write_bytes(base64.b64decode(command("screenshot")))

    print("Checking a paused edit in Compact mode", flush=True)
    click("#compact")
    click("#panelEdit")
    check(script("""return el('dialog').open && el('body').textContent.includes('Step 2 /')"""),
          "Editor did not open at current step")
    script("""const notes = el('body').querySelector('textarea');
        notes.value = 'Changed during practice';
        notes.dispatchEvent(new Event('input'));""")
    click("#body button.primary")
    check(script("""return el('stage').textContent.startsWith('Step 2 of') &&
        el('play').title === 'Start timer' && el('notes').textContent === 'Changed during practice' &&
        el('restore').offsetWidth > 0""") and script("return el('elapsed').textContent") == paused,
          "Compact edit lost time, position or instructions")
    report["live_compact_edit"] = True
    click("#panelCommands")
    script("""const search = el('body').querySelector('input[type=search]');
        search.value = '73';
        search.dispatchEvent(new Event('input'))""")
    click(".commandRow button")
    check(script("""return el('pinText').textContent.includes('73') &&
        el('stage').textContent.startsWith('Step 2 of')""") and script("return el('elapsed').textContent") == paused,
          "Manual command reminder lost progress")
    click("#unpin")
    click("#panelTeam")
    click("#body button.primary")
    check(script("return !el('rallyRow').hidden && !el('dialog').open"), "Team plan did not save")
    report["compact_team_and_command"] = True
    click("#restore")
    print("Checking editor and local reload", flush=True)
    click("#new")
    script("document.querySelector('.picker button').click(); el('body').querySelector('button.primary').click()")
    check(script("return el('title').textContent === 'New strategy' && !!el('notes').querySelector('svg')"),
          "Cannot edit a custom guide")
    temporary = script("return el('message').textContent.includes('session only')")
    command("refresh", {})
    restored = script("return el('library').textContent.includes('New strategy')")
    check(restored or temporary, "Saved guide disappeared without a storage warning")
    report["storage"] = "reloaded" if restored else "session only with warning"

    print("Testing synthetic file input, inert markup and duplicate handling", flush=True)
    importer = """const picker = el('file'), data = new DataTransfer();
        const guide = {name:'Synthetic', build_order:[{age:1, villager_count:3, time:'0:00',
          notes:['Keep <em>text</em>'], resources:{wood:1,food:2,gold:0,stone:0}}]};
        data.items.add(new File([JSON.stringify(guide)],'guide.json',{type:'application/json'}));
        picker.files = data.files;
        picker.dispatchEvent(new Event('change', {bubbles:true}));"""
    script(importer)
    wait_for("el('title').textContent === 'Synthetic'", "File import failed")
    check(script("""return el('notes').textContent.includes('Keep <em>text</em>') &&
        !el('notes').querySelector('em')"""), "Notes interpreted as markup")
    script(importer)
    wait_for("el('dialog').open", "Duplicate import was not intercepted")
    local_resources()

    print("Checking the on-device Mac diagnostic", flush=True)
    command("url", {"url": kit_url})
    wait_for("el('checkTitle').textContent === 'Core checks passed'", "Mac diagnostic failed")
    click("#tryPanel")
    wait_for("""el('outcome').textContent.startsWith('Window opened.') ||
        el('outcome').textContent.startsWith('Floating mode was unavailable')""", "Diagnostic overlay failed")
    if script("return !!window.documentPictureInPicture?.window"):
        script("window.documentPictureInPicture.window.close()")
        wait_for("el('outcome').textContent.includes('controls returned')", "Diagnostic did not recover")
    local_resources()
    click("#go a")
    wait_for("el('title')?.textContent === 'Scout Rush' && !el('diagnostic')", "Cannot open guide from check")


def main(archive, kit):
    output = Path("browser-results")
    output.mkdir(exist_ok=True)
    report = {"browser": "safari", "passed": False, **identify(os.environ.get("IMAGE_LABEL")),
              "sha256": hashlib.sha256(archive.read_bytes()).hexdigest(),
              "kit_sha256": hashlib.sha256(kit.read_bytes()).hexdigest()}
    try:
        with TemporaryDirectory(dir=output.resolve()) as temp:
            root = Path(temp).resolve()
            entry = extract(archive, root / "release")
            diagnostic = extract(kit, root / "kit").with_name("Mac-Check.html")
            with fixture(entry, diagnostic) as channel:
                with safari() as (caps, command):
                    check(caps["browserName"].lower() == "safari", "Expected Safari")
                    report["version"] = caps["browserVersion"]
                    print("Testing installed Safari", report["version"], report["macos"], report["architecture"],
                          flush=True)
                    exercise_guide(command, entry, diagnostic, output, report, channel[0])
                    if report["transport"] == "file":
                        report["file_recovery"] = exercise_recovery(command, entry)
                if report["transport"] == "loopback":
                    print("Checking real file access through macOS Launch Services", flush=True)
                    report["file_recovery"] = finder_check(diagnostic, channel)
                    report["local_file"] = "Launch Services diagnostic"
                else:
                    report["local_file"] = "WebDriver release and diagnostic"
        report["passed"] = True
    finally:
        (output / "safari.json").write_text(json.dumps(report, indent=2) + "\n")
        print("Safari result", json.dumps(report), flush=True)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))

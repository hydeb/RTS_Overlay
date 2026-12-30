"""Exercise the extracted release ZIP in a fresh, offline Chromium profile.

Usage: python tests/browser.py dist/*.zip [--output browser-results]
Set CHROMIUM_PATH for a system browser, or install Playwright's Chromium.
Screenshots are review evidence. This test does not compare against a pixel baseline.
"""

import argparse
import faulthandler
import hashlib
import json
import os
from pathlib import Path
import re
import platform
import stat
import traceback
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright

from connected import exercise_connected
from mac_target import identify


def check(condition, detail):
    if not condition:
        raise AssertionError(detail)


def extract(archive, root):
    """Reject unexpected paths and large archives before opening any document."""
    with ZipFile(archive) as package:
        members = package.infolist()
        check(len(members) <= 100 and sum(m.file_size for m in members) <= 8 * 1024**2,
              "Unexpected ZIP contents or size")
        for item in members:
            target = (root / item.filename).resolve()
            check(target.is_relative_to(root) and not stat.S_ISLNK(item.external_attr >> 16),
                  "Unsupported ZIP member")
            if item.is_dir():
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as handle:
                handle.write(package.read(item))
    entries = list(root.rglob("index.html"))
    check(len(entries) == 1, "Expected one packaged index.html")
    return entries[0]


def monitor(context, report, root):
    # Record attempts as well as successful requests. Never log query strings,
    # fragments or userinfo. Inline content blocked by CSP may have no request.
    def record(request):
        url = urlsplit(request.url)
        if url.scheme == "file" and not url.netloc and request.url.startswith(root.as_uri() + "/"):
            report["local_requests"].append(url.path.rsplit("/", 1)[-1])
        elif (report.get("channel") == "msedge" and report.get("export_requested")
              and url.scheme == "edge" and url.netloc in {"downloads-hub", "fileicon", "resources"}):
            # Edge opens a browser-owned downloads panel after a Blob export.
            # Retain local browser UI counts. Never filter HTTP(S) by hostname.
            counts = report.setdefault("edge_internal_ui", {})
            counts[url.netloc] = counts.get(url.netloc, 0) + 1
        elif url.scheme not in {"blob", "data", "about"}:
            report["unexpected_requests"].append({
                "scheme": url.scheme, "host": url.hostname, "type": request.resource_type,
            })

    def console(message):
        if message.type == "error":
            report["errors"].append(message.text[:300])

    context.on("request", record)
    context.on("console", console)
    context.on("weberror", lambda event: report["errors"].append(str(event.error)[:300]))
    context.on("page", lambda page: page.on(
        "websocket", lambda ws: report["unexpected_requests"].append({"type": "websocket"})
    ))
    context.add_init_script("""
        addEventListener('securitypolicyviolation', event => {
            console.error('Blocked by CSP: ' + event.effectiveDirective);
        });
    """)


def capture(page, output, report, width, height):
    page.set_viewport_size({"width": width, "height": height})
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    size = page.evaluate("""() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth
    })""")
    report["layouts"].append(size)
    page.screenshot(path=output / f"guide-{width}.png", full_page=True, animations="disabled")
    check(size["content"] <= size["viewport"] + 1, f"Horizontal overflow at {width}px")


def check_hud(page, output, report):
    """Exercise only synthetic pixels. Never request desktop permissions on CI."""
    print("Testing opt-in HUD reader with synthetic counters", flush=True)
    page.locator("#next").click()
    page.locator("#plus").click()
    before = page.locator("#elapsed").inner_text()
    page.locator("#hud").click()
    page.locator("#hudDemo").click()
    expect(page.locator("#hudValues b")).to_have_text(["18", "425", "120", "63", "200", "2"])
    expect(page.locator("#hudAdvice")).to_contain_text("idle villagers")
    page.locator("#reader").screenshot(path=output / "hud-sample.png", animations="disabled")
    page.locator("#hudField").select_option("food")
    page.locator("#hudFreeze").click()
    page.locator("#hudDigits").fill("42")
    page.locator("#hudTeach").click()
    expect(page.locator("#hudHelp")).to_contain_text("Check the digits")
    page.locator("#hudDigits").fill("425")
    page.locator("#hudTeach").click()
    expect(page.locator("#hudHelp")).to_contain_text("Learned")
    page.locator("#hudStop").click()
    expect(page.locator("#hudBar")).to_be_hidden()
    check(page.evaluate("localStorage.length === 0"), "Reader persisted calibration")
    page.locator("#hudFile").set_input_files(
        {"name": "wrong.png", "mimeType": "image/png", "buffer": b"not an image"})
    expect(page.locator("#hudNotice")).to_contain_text("valid PNG")

    # A real canvas/video stream in a disposable profile, with a stub chooser.
    page.evaluate("""() => {
        const c = document.createElement('canvas');
        c.width = 960; c.height = 480;
        const ctx = c.getContext('2d');
        window.paint = n => {
            ctx.fillStyle = '#111'; ctx.fillRect(0,0,960,480);
            ctx.fillStyle = '#fff'; ctx.font = '700 28px Arial';
            ctx.fillText('1',24,84); ctx.fillText(n,44,84);
        };
        paint('8');
        window.demoCanvas = c;
        window.kind = 'monitor';
        Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {configurable:true, value:async opts=>{
            window.options = opts;
            const s = c.captureStream(5);
            window.fakeTrack = s.getVideoTracks()[0];
            fakeTrack.getSettings = () => ({displaySurface:kind});
            return s;
        }});
    }""")

    def select_region():
        frame = page.locator("#hudFrame")
        frame.scroll_into_view_if_needed()
        rect = frame.bounding_box()
        page.mouse.move(rect["x"] + rect["width"] * .017, rect["y"] + rect["height"] * .38)
        page.mouse.down()
        page.mouse.move(rect["x"] + rect["width"] * .12, rect["y"] + rect["height"] * .83)
        page.mouse.up()

    page.evaluate("""async () => {
        const file = new File([await new Promise(r=>demoCanvas.toBlob(r))],'demo.png',{type:'image/png'});
        const dt=new DataTransfer(); dt.items.add(file);
        const field=document.querySelector('#hudFile'); field.files=dt.files;
        field.dispatchEvent(new Event('change'));
    }""")
    expect(page.locator("#hudNotice")).to_contain_text("snapshot")
    select_region()
    expect(page.locator("#hudValues b")).to_have_text("18")
    page.locator("#hudStart").click()
    expect(page.locator("#hudNotice")).to_contain_text("Could not confirm")
    check(page.evaluate("fakeTrack.readyState==='ended' && options.audio===false"), "Monitor was not rejected")
    page.evaluate("window.kind='window'; window.pulse=setInterval(()=>paint(window.lastDigit || '8'), 160)")
    page.locator("#hudStart").click()
    expect(page.locator("#hudNotice")).to_contain_text("Window · estimated")
    select_region()
    expect(page.locator("#hudValues b")).to_have_text("18", timeout=10000)
    page.locator("#hudDone").click()
    page.evaluate("window.lastDigit='2'")
    expect(page.locator("#hudValues b")).to_have_text("12", timeout=10000)
    page.locator("#hudOff").click()
    check(page.evaluate("""() => {
        clearInterval(pulse);
        return fakeTrack.readyState==='ended' && document.querySelector('#hudFrame').width===0;
    }"""), "Capture was not cleared")
    expect(page.locator("#stage")).to_contain_text("Step 2")
    expect(page.locator("#elapsed")).to_have_text(before)
    report["synthetic_hud"] = True
    page.reload()


def exercise(page, entry, output, report):
    # Legacy deep-link parameters must never start an API lookup.
    print("Opening extracted entry", flush=True)
    page.goto(entry.as_uri() + "?gameId=aoe2&buildOrderId=rtsbuilds%7Cexample", wait_until="load")
    check(page.evaluate("navigator.onLine === false"), "Browser must report offline")
    if "macos" in report:
        check(page.evaluate("window.devicePixelRatio") == report["pixel_ratio"], "Unexpected scaling")
    title = page.locator("#title")
    stage = page.locator("#stage")
    expect(title).to_have_text(re.compile(r"\S"))
    expect(stage).to_contain_text(re.compile(r"step\s+1\b", re.I))
    report["performance"] = page.evaluate("""() => ({
        navigation_ms: performance.getEntriesByType('navigation')[0]?.duration,
        ready_observed_ms: performance.now(),
        js_heap_bytes: performance.memory?.usedJSHeapSize ?? null
    })""")
    print("Checking layouts", flush=True)
    for width, height in [(1440, 900), (390, 844)]:
        capture(page, output, report, width, height)
    page.set_viewport_size({"width": 1280, "height": 800})

    check_hud(page, output, report)
    page.locator("#compact").click()
    expect(page.locator("#restore")).to_be_visible()
    report["compact_width"] = page.locator("#panel").evaluate("e => e.clientWidth")
    check(page.locator("#panel").evaluate("e => e.scrollWidth <= e.clientWidth + 1"),
          "Compact panel horizontal overflow")
    page.screenshot(path=output / "compact.png", animations="disabled")
    page.locator("#panel").screenshot(path=output / "compact-panel.png", animations="disabled")
    page.keyboard.press("Escape")
    expect(page.locator("#title")).to_be_visible()
    print("Checking step navigation", flush=True)
    page.locator("#next").click()
    expect(stage).to_contain_text(re.compile(r"step\s+2\b", re.I))
    page.locator("#previous").click()
    expect(stage).to_contain_text(re.compile(r"step\s+1\b", re.I))
    elapsed = page.locator("#elapsed")
    initial = elapsed.inner_text()
    page.bring_to_front()
    page.locator("#play").click()
    expect(page.locator("#play")).to_have_accessible_name("Pause timer")
    print("Timer started", page.evaluate("() => [document.visibilityState, document.hasFocus()]"), flush=True)
    expect(elapsed).not_to_have_text(initial)
    page.locator("#play").click()
    expect(page.locator("#play")).to_have_accessible_name("Start timer")
    paused = elapsed.inner_text()
    # Sample over a full displayed second rather than just checking the icon.
    page.wait_for_timeout(1200)
    expect(elapsed).to_have_text(paused)

    # Capture a built-in guide only, before any imports or personal settings.
    print("Checking compact edit cancellation without losing paused progress", flush=True)
    page.locator("#compact").click()
    page.locator("#panelEdit").click()
    expect(page.locator("#editClock")).to_have_text("Paused " + paused)
    expect(page.locator("#body .card strong")).to_have_text(re.compile(r"Step 1 /"))
    page.locator("#dialog").screenshot(path=output / "step-editor.png", animations="disabled")
    before = page.locator("#notes").text_content()
    page.locator("#body .card textarea").fill("Discard this draft")
    page.keyboard.press("Escape")
    expect(page.locator("#dialog")).not_to_be_visible()
    expect(page.locator("#panelEdit")).to_be_visible()
    expect(page.locator("#notes")).to_have_text(before)
    expect(elapsed).to_have_text(paused)
    expect(page.locator("#play")).to_have_accessible_name("Start timer")
    page.locator("#restore").click()
    report["cancelled_edit_preserved_run"] = True
    page.locator("#reset").click()
    expect(elapsed).to_have_text(initial)
    expect(stage).to_contain_text(re.compile(r"step\s+1\b", re.I))

    library = page.locator("#library button")
    expect(library.first).to_be_visible()
    count = library.count()
    search = page.get_by_role("searchbox", name="Search builds or civilizations")
    search.fill("NoMatchingGuide729431")
    expect(library).to_have_count(0)
    search.fill("")
    expect(library).to_have_count(count)

    def upload(raw):
        page.locator("#file").set_input_files({
            "name": "guide.json", "mimeType": "application/json", "buffer": raw,
        })

    print("Checking team notes and resource picker", flush=True)
    page.locator("#team").click()
    page.get_by_label("Players on your team").select_option("4")
    page.get_by_label("Player 4 civilization").fill("Lithuanians")
    page.get_by_role("button", name="Suggest plan").click()
    expect(page.get_by_label("Team notes")).to_have_value(re.compile("Lithuanians"))
    page.get_by_label("Team notes").fill("Meet <em>here</em>")
    page.get_by_role("button", name="Save plan").click()
    page.reload()
    page.locator("#team").click()
    expect(page.get_by_label("Team notes")).to_have_value("Meet <em>here</em>")
    expect(page.get_by_label("Player 4 civilization")).to_have_value("Lithuanians")
    page.get_by_label("Players on your team").select_option("2")
    page.get_by_label("Player 2 slot").select_option("3")
    page.get_by_label("Player 2 type").select_option("AI")
    page.get_by_label("Player 2 AI request").select_option("73")
    page.get_by_label("Player 1 assignment").fill("Cover the ford with archers")
    page.get_by_label("Player 2 assignment").fill("Screen with scouts")
    page.get_by_label("Enemy target").select_option("6")
    page.get_by_label("Rally point").fill("North crossing")
    page.get_by_label("Rally time").fill("18:30")
    page.get_by_label("Fallback").fill("West tower")
    page.locator("#dialog").evaluate("e => { e.scrollTop = 0 }")
    page.locator("#dialog").screenshot(path=output / "team-planner.png", animations="disabled")
    with page.expect_download(timeout=30000) as pending:
        report["export_requested"] = True
        page.get_by_role("button", name="Export team JSON").click()
    shared = pending.value.path().read_bytes()
    check(set(json.loads(shared)) == {"format", "slots", "time", "rally", "target", "fallback", "notes"},
          "Unexpected exported team data")
    page.locator("#close").click()
    page.locator("#next").click()
    page.locator("#plus").click()
    before_team = elapsed.inner_text()
    page.locator("#team").click()
    choose = page.get_by_label("Import team JSON")

    def team_upload(data):
        choose.set_input_files({"name": "plan.json", "mimeType": "application/json", "buffer": data})

    team_upload(b'{"format":1,"format":2}')
    expect(page.locator("#error")).to_contain_text("Duplicate")
    team_upload(shared)
    expect(page.locator(".review")).to_contain_text("Meet <em>here</em>")
    expect(page.locator(".review em")).to_have_count(0)
    expect(page.get_by_label("Players on your team")).to_have_value("4")
    page.get_by_role("button", name="Use imported plan").click()
    expect(page.locator("#rallyText")).to_contain_text("North crossing")
    expect(elapsed).to_have_text(before_team)
    expect(stage).to_contain_text(re.compile(r"step\s+2\b", re.I))
    page.locator("#compact").click()
    page.locator("#panelCommands").click()
    page.get_by_label("Category").select_option("Army")
    page.locator("#dialog").screenshot(path=output / "ai-commands.png", animations="disabled")
    page.get_by_role("button", name="Team · 66 Target player 6").click()
    page.get_by_role("button", name="Pin command 66").click()
    expect(page.locator("#pinText")).to_contain_text("66")
    page.set_viewport_size({"width": 320, "height": 568})
    page.locator("#panelTeam").click()
    expect(page.get_by_label("Team call")).to_have_value(re.compile("P3.*73"))
    page.get_by_role("button", name="Edit plan").click()
    check(page.locator("#dialog").evaluate("e => e.scrollWidth <= e.clientWidth + 1"), "Team plan overflow")
    page.locator("#close").click()
    page.locator("#unpin").click()
    page.set_viewport_size({"width": 1280, "height": 800})
    page.locator("#restore").click()
    expect(elapsed).to_have_text(before_team)
    page.locator("#reset").click()
    report["team_interchange_and_pin"] = True


    # Check editing, persistence, duplicate protection and timing controls.
    print("Editing and saving a local build", flush=True)
    page.locator("#new").click()
    page.locator(".picker").get_by_role("button", name="Wood").click()
    expect(page.locator("#body textarea")).to_have_value("@resource/Aoe2de_wood.webp@")
    page.get_by_role("button", name="Add step").click()
    page.get_by_role("button", name="Estimate times").click()
    page.get_by_role("button", name="Save build").click()
    expect(title).to_have_text("New strategy")
    expect(page.locator("#notes svg")).to_have_count(1)
    expect(page.locator("#notes")).to_contain_text("[wood]")
    page.locator("#auto").check()
    page.locator("#plus").click()
    expect(stage).to_contain_text("Step 2")
    page.locator("#next").click()
    page.locator("#history").click()
    expect(page.locator("#body")).to_contain_text("New strategy")
    page.locator("#close").click()
    page.locator("#settings").click()
    page.get_by_label("Theme").select_option("Midnight")
    page.get_by_role("button", name="Apply").click()
    page.reload()
    expect(page.locator("body")).to_have_attribute("data-theme","Midnight")
    page.get_by_role("button", name="Custom", exact=True).click()
    expect(library.first).to_contain_text("New strategy")
    library.first.click()
    print("Checking imports", flush=True)
    original = title.inner_text()
    message = page.locator("#message")
    for raw in [b'{"name":', b" " * (256 * 1024 + 1)]:
        previous = message.inner_text()
        upload(raw)
        expect(message).not_to_have_text(previous)
        expect(message).to_have_text(re.compile(r"\S"))
        expect(title).to_have_text(original)

    note = "Build <em>two</em> houses & gather sheep"
    guide = {"name": "Practice <em>guide</em>", "civilization": "Generic", "build_order": [
        {"age": 1, "villager_count": 3, "resources": {"wood": 0, "food": 3, "gold": 0, "stone": 0},
         "notes": [note], "time": "0:00"},
        {"age": 1, "villager_count": 4, "resources": {"wood": 1, "food": 3, "gold": 0, "stone": 0},
         "notes": ["One to wood"], "time": "0:25"},
    ]}
    upload(json.dumps(guide).encode())
    expect(title).to_have_text(guide["name"])
    expect(page.locator("#notes")).to_contain_text(note)
    expect(page.locator("#title em, #notes em")).to_have_count(0)
    print("Checking Blob export", flush=True)
    with page.expect_download(timeout=30000) as pending:
        report["export_requested"] = True
        page.locator("#export").click()
    print("Reading the download", flush=True)
    exported = json.loads(pending.value.path().read_bytes())
    check(exported["name"] == guide["name"] and exported["build_order"][0]["notes"] == [note],
          "Export changed guide text")
    check(len(exported["build_order"]) == 2, "Export lost a step")
    upload(json.dumps(guide).encode())
    expect(page.locator("#dialog")).to_be_visible()
    page.locator("#close").click()
    expect(title).to_have_text(guide["name"])
    page.locator("#compact").click()
    expect(page.locator("#miniTitle")).to_have_text(guide["name"])
    expect(page.locator("#miniTitle em")).to_have_count(0)
    page.locator("#restore").click()
    page.locator("#next").click()
    expect(stage).to_contain_text("Step 2")
    expect(page.locator("#notes")).to_contain_text("One to wood")

    print("Checking full backup, partial merge and recovery", flush=True)
    with page.expect_download(timeout=30000) as backup:
        page.locator("#backup").click()
    saved = backup.value.path().read_bytes()
    check(json.loads(saved)[1] == exported, "Backup did not preserve the custom guide")
    page.once("dialog", lambda dialog: dialog.accept())
    page.locator("#remove").click()
    page.locator("#backupFile").set_input_files({
        "name": "backup.json", "mimeType": "application/json", "buffer": saved,
    })
    expect(page.locator("#body")).to_contain_text("1 new. 1 matching names skipped")
    page.get_by_role("button", name="Add to library").click()
    page.reload()
    page.locator("#library").get_by_text(guide["name"], exact=True).click()
    expect(page.locator("#notes")).to_contain_text(note)
    page.locator("#plus").click()
    page.locator("#next").click()
    expect(page.locator("#comparison")).to_contain_text("00:24 early")
    expect(page.locator("#notes")).to_contain_text("One to wood")

    # Document PiP requires transient user activation and may be denied by policy.
    print("Opening the overlay", flush=True)
    page.locator("#overlay").click()
    page.locator("#detached:visible, #restore:visible").first.wait_for(state="visible")
    if page.locator("#detached").is_visible():
        report["overlay"] = "Document PiP"
        check(page.evaluate("""() => {
            const pip = window.documentPictureInPicture.window.document;
            return pip.querySelector('#notes').textContent.includes('One to wood')
                && pip.querySelector('#miniTitle em') === null;
        }"""), "Detached guide content mismatch")
        print("Editing the running build inside Document PiP", flush=True)
        check(page.evaluate("""() => {
            const pip = window.documentPictureInPicture.window.document;
            const get = id => pip.getElementById(id);
            get('play').click();
            get('panelEdit').click();
            const notes = get('body').querySelector('textarea');
            notes.value = 'PiP live change';
            notes.dispatchEvent(new Event('input'));
            return get('dialog').open && get('editClock').textContent.startsWith('Running ');
        }"""), "Missing live PiP editor")
        page.wait_for_function("""() => {
            const pip = window.documentPictureInPicture.window.document;
            return pip.getElementById('elapsed').textContent !== '00:01';
        }""")
        check(page.evaluate("""() => {
            const pip = window.documentPictureInPicture.window.document;
            const get = id => pip.getElementById(id);
            const before = get('elapsed').textContent;
            get('body').querySelector('button.primary').click();
            return get('stage').textContent.startsWith('Step 2 of') && get('notes').textContent === 'PiP live change'
                && get('play').title === 'Pause timer' && get('elapsed').textContent >= before;
        }"""), "PiP edit reset a running guide")
        page.wait_for_function("() => !document.body.inert && !!document.getElementById('dialog')")
        report["live_pip_edit"] = True
        print("Checking the briefing and AI pin inside Document PiP", flush=True)
        check(page.evaluate("""() => {
            const pip = window.documentPictureInPicture.window.document;
            const get = id => pip.getElementById(id);
            get('panelTeam').click();
            const call = get('body').querySelector('textarea').value;
            get('body').querySelector('button.primary').click();
            get('body').querySelector('.calls button').click();
            get('body').querySelector('.commandRow button').click();
            return call.includes('North crossing') && get('pinText').textContent.includes('73')
                && get('play').title === 'Pause timer' && get('stage').textContent.startsWith('Step 2 of');
        }"""), "Floating team briefing or pin changed the running guide")
        page.wait_for_function("() => !document.body.inert && !!document.getElementById('dialog')")
        report["live_pip_team"] = True
        print("Closing Document PiP", flush=True)
        page.evaluate("() => window.documentPictureInPicture.window.close()")
        expect(page.locator("#notes")).to_be_visible()
    else:
        report["overlay"] = "compact fallback"
        page.locator("#restore").click()
    expect(page.locator("#play")).to_be_visible()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--output", type=Path, default=Path("browser-results"))
    args = parser.parse_args()
    # Browser/OS operations outside locator timeouts can block indefinitely.
    # Capture Python stacks and fail the job, never silently skip a check.
    faulthandler.dump_traceback_later(150, exit=True)
    print(platform.system(), platform.release(), platform.machine())
    args.output.mkdir(parents=True, exist_ok=True)
    report = {"passed": False, "local_requests": [], "unexpected_requests": [],
              "errors": [], "layouts": [], "sha256": hashlib.sha256(args.archive.read_bytes()).hexdigest()}
    if platform.system() == "Darwin" or os.environ.get("IMAGE_LABEL", "").startswith(("macos-", "xcode-")):
        report.update(identify(os.environ.get("IMAGE_LABEL")))
        print("macOS", report["macos"], report["architecture"], flush=True)
    try:
        with TemporaryDirectory() as directory, sync_playwright() as playwright:
            root = Path(directory).resolve()
            entry = extract(args.archive, root)
            print("Launching sandboxed browser", flush=True)
            # Keep accepted files inside the disposable workspace.
            downloads = root / "test-downloads"
            downloads.mkdir()
            report["headless"] = os.environ.get("HEADED") != "1"
            browser = playwright.chromium.launch(
                channel=os.environ.get("BROWSER_CHANNEL"),
                executable_path=os.environ.get("CHROMIUM_PATH") or None,
                chromium_sandbox=True, headless=report["headless"], downloads_path=downloads,
            )
            report["channel"] = os.environ.get("BROWSER_CHANNEL","chromium")
            report["chromium"] = browser.version
            print("Opening offline profile", flush=True)
            report["pixel_ratio"] = 1 if report["headless"] else 2
            context = browser.new_context(offline=True, accept_downloads=True, service_workers="block",
                                          device_scale_factor=report["pixel_ratio"])
            context.set_default_timeout(10000)
            monitor(context, report, root)
            try:
                exercise(context.new_page(), entry, args.output, report)
                if platform.system() == "Linux":
                    exercise_connected(browser, entry, root, monitor, report)
            except Exception:
                # Surface the original failure even if a platform blocks teardown.
                traceback.print_exc()
                print(json.dumps(report), flush=True)
                raise
            finally:
                print("Closing context", flush=True)
                context.close()
                print("Closing browser", flush=True)
                browser.close()
            check(not report["unexpected_requests"], "Unexpected network or file access")
            check(not report["errors"], "Browser or content security policy errors")
            report["passed"] = True
    finally:
        evidence = json.dumps(report, indent=2)
        (args.output / "result.json").write_text(evidence + "\n", encoding="utf-8")
        print(evidence)
        faulthandler.cancel_dump_traceback_later()


if __name__ == "__main__":
    main()

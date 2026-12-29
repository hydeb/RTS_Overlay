"""Additional Chromium QA for the extracted archive, with no network destination."""

import json
import re
from time import monotonic

from playwright.sync_api import expect


def _require(condition, reason):
    if not condition:
        raise AssertionError(reason)


def _guard(context, entry, result):
    # Install before creating any pages. Even when navigator.onLine is true,
    # only local package files can proceed. Never report the requested URL.
    allowed = {path.as_uri() for path in entry.parent.iterdir()
               if path.suffix in {".html", ".js", ".css", ".svg"} and path.is_file()}

    def route(request_route):
        if request_route.request.url.partition("?")[0] in allowed:
            request_route.continue_()
        else:
            result["blocked"] += 1
            request_route.abort("blockedbyclient")

    def socket(ws):
        result["blocked"] += 1
        ws.close(code=1008, reason="No network in tests")

    context.route("**/*", route)
    context.route_web_socket("**/*", socket)


def _measure_clock(page, result):
    # CDP CPU counters are renderer samples, not machine-wide utilization.
    session = page.context.new_cdp_session(page)
    session.send("Performance.enable")

    def metrics():
        return {m["name"]: m["value"] for m in session.send("Performance.getMetrics")["metrics"]}

    def sample():
        before = metrics()
        started = monotonic()
        page.wait_for_timeout(2000)
        after = metrics()
        values = {"wall_ms": round((monotonic() - started) * 1000),
                  "js_heap_bytes": after.get("JSHeapUsedSize")}
        for counter, key in [("ThreadTime", "main_thread_cpu_ms"),
                             ("ProcessTime", "renderer_cpu_ms"),
                             ("TaskDuration", "task_wall_ms")]:
            values[key] = (round((after[counter] - before[counter]) * 1000, 3)
                           if counter in before and counter in after else None)
        return values

    try:
        play = page.locator("#play")
        elapsed = page.locator("#elapsed")
        initial = elapsed.inner_text()
        play.click()
        expect(play).to_have_accessible_name("Pause timer")
        result["running"] = sample()
        expect(elapsed).not_to_have_text(initial)
        play.click()
        expect(play).to_have_accessible_name("Start timer")
        paused = elapsed.inner_text()
        result["paused"] = sample()
        expect(elapsed).to_have_text(paused)
        page.locator("#reset").click()
    finally:
        session.detach()


def _keyboard(page):
    stage = page.locator("#stage")
    search = page.locator("#query")
    search.press("t")
    search.press("ArrowRight")
    expect(search).to_have_value("t")
    expect(page.locator("#play")).to_have_accessible_name("Start timer")
    search.fill("")
    # Send keys only to a blank test tab, then return to the guide.
    other = page.context.new_page()
    other.bring_to_front()
    other.keyboard.press("ArrowRight")
    other.keyboard.press("t")
    other.close()
    page.bring_to_front()
    expect(stage).to_contain_text("Step 1 of")
    expect(page.locator("#play")).to_have_accessible_name("Start timer")
    page.locator("#next").press("ArrowRight")
    expect(stage).to_contain_text("Step 2 of")
    page.keyboard.press("ArrowLeft")
    expect(stage).to_contain_text("Step 1 of")


def _compact(page, result):
    page.locator("#settings").click()
    page.get_by_label("Theme").select_option("Contrast")
    page.get_by_label("Width (px)").fill("300")
    page.get_by_label("Height (px)").fill("230")
    page.get_by_role("button", name="Apply").click()
    expect(page.locator("body")).to_have_attribute("data-theme", "Contrast")
    page.locator("#compact").click()
    page.set_viewport_size({"width": 300, "height": 230})
    panel = page.locator("#panel")
    size = panel.evaluate("""p => ({
        width: p.offsetWidth, height: p.offsetHeight, scale: devicePixelRatio,
        overflow: p.scrollWidth - p.clientWidth,
        maxWidth: getComputedStyle(p).maxWidth, maxHeight: getComputedStyle(p).maxHeight
    })""")
    result["compact"] = size
    _require(size["scale"] == 2 and size["maxWidth"] == "300px" and size["maxHeight"] == "230px",
             "Compact settings or emulated pixel ratio did not apply")
    _require(size["width"] <= 300 and size["height"] <= 230 and size["overflow"] <= 1,
             "Small compact panel exceeds its bounds")
    expect(page.locator("#notes")).to_have_attribute("aria-live", "polite")
    expect(page.locator("#progress")).to_have_accessible_name("Guide completion")
    page.locator("#restore").focus()
    page.keyboard.press("Tab")
    play = page.locator("#play")
    expect(play).to_be_focused()
    expect(play).to_have_css("transition-duration", "0s")
    _require(play.evaluate("""e => e.matches(':focus-visible') &&
        parseFloat(getComputedStyle(e).outlineWidth) >= 2"""), "Missing keyboard focus outline")
    page.locator("#resources").scroll_into_view_if_needed()
    expect(page.locator("#resources")).to_be_in_viewport()
    page.keyboard.press("Escape")
    page.set_viewport_size({"width": 1200, "height": 800})
    expect(page.locator("#title")).to_be_visible()


def _imports(page):
    raw = json.dumps({"name": "Session guide", "build_order": [{
        "age": 1, "villager_count": 3, "notes": ["Gather food"],
        "resources": {"wood": 0, "food": 3, "gold": 0, "stone": 0},
    }]}).encode()

    def upload(data):
        page.locator("#file").set_input_files({
            "name": "session.json", "mimeType": "application/json", "buffer": data,
        })

    title = page.locator("#title")
    original = title.inner_text()
    message = page.locator("#message")
    # Otherwise valid JSON would be accepted by a replacement-character decoder.
    upload(raw.replace(b"food", b"fo\xffod", 1))
    expect(message).to_contain_text(re.compile(r"decode|encoding|utf-8", re.I))
    expect(title).to_have_text(original)
    upload(raw)
    expect(title).to_have_text("Session guide")
    expect(message).to_contain_text("session only")
    expect(page.locator("#notes")).to_contain_text("Gather food")


def exercise_connected(browser, entry, root, monitor, report):
    print("Testing guarded online state, denied storage and offline recovery", flush=True)
    result = report["connected"] = {"blocked": 0, "passed": False}
    context = browser.new_context(offline=False, accept_downloads=False, service_workers="block",
                                  device_scale_factor=2, reduced_motion="reduce",
                                  viewport={"width": 1200, "height": 800})
    try:
        context.set_default_timeout(10000)
        monitor(context, report, root)
        _guard(context, entry, result)
        context.add_init_script("""
            Object.defineProperty(window, 'localStorage', {
                get() { throw new DOMException('Test storage denial', 'SecurityError'); }
            });
        """)
        page = context.new_page()
        page.goto(entry.as_uri() + "?gameId=aoe2&buildOrderId=rtsbuilds%7Cexample")
        _require(page.evaluate("navigator.onLine"), "Missing online state")
        expect(page.locator("#message")).to_contain_text("could not be loaded")
        _keyboard(page)
        _measure_clock(page, result)
        _compact(page, result)
        _imports(page)
        context.set_offline(True)
        page.reload()
        _require(not page.evaluate("navigator.onLine"), "Missing offline state")
        expect(page.locator("#library")).not_to_contain_text("Session guide")
        page.locator("#next").click()
        expect(page.locator("#stage")).to_contain_text("Step 2 of")
    finally:
        context.close()
    _require(not result["blocked"] and not report["unexpected_requests"], "Unexpected request")
    _require(not report["errors"], "Browser or content security policy errors")
    result["passed"] = True

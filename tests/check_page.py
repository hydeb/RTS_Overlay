"""Verify the optional Mac diagnostic in an offline disposable Chromium profile."""
import hashlib
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright

from browser import check, extract, monitor
from mac_delivery import recovery_copy


def check_page(archive, original, output):
    with ZipFile(archive) as kit, ZipFile(original) as release:
        check(set(kit.namelist()) == set(release.namelist()) | {"Mac-Check.html", "check.css", "check.js"},
              "Unexpected diagnostic payload")
        for name in release.namelist():
            if name not in ("SHA256SUMS", "SBOM.spdx.json"):
                check(kit.read(name) == release.read(name), "Changed release file")
    report = {"local_requests": [], "unexpected_requests": [], "errors": [],
              "sha256": hashlib.sha256(archive.read_bytes()).hexdigest()}
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        root = Path(temp).resolve()
        entry = extract(archive, root)
        recovery = recovery_copy(entry)
        browser = pw.chromium.launch(channel=os.environ.get("BROWSER_CHANNEL", "chrome"),
                                     chromium_sandbox=True)
        try:
            for fallback in (False, True):
                context = browser.new_context(offline=True, service_workers="block",
                                              viewport={"width": 1280, "height": 900})
                monitor(context, report, root)
                if fallback:
                    context.add_init_script("""
                        Object.defineProperty(window, 'documentPictureInPicture', {value: undefined});
                        Object.defineProperty(window, 'localStorage', {get() { throw new Error('denied') }});
                    """)
                page = context.new_page()
                page.goto(entry.with_name("Mac-Check.html").as_uri())
                expect(page.locator("#checkTitle")).to_have_text("Core checks passed", timeout=12000)
                expect(page.locator("#findings li")).to_have_count(5)
                expect(page.locator("#findings")).to_contain_text("Keep file backups" if fallback else "Writable")
                if not fallback:
                    check(page.evaluate("localStorage.length") == 0, "Unexpected saved data")
                page.screenshot(path=output / ("restricted.png" if fallback else "mac-check.png"))
                page.locator("#tryPanel").click()
                outcome = page.locator("#outcome")
                if fallback:
                    expect(outcome).to_contain_text("Floating mode was unavailable")
                else:
                    expect(outcome).to_contain_text("Window opened.")
                    check(page.evaluate("""() => {
                        const doc = window.documentPictureInPicture.window.document;
                        return doc.querySelector('#panel').offsetWidth > 0 &&
                            doc.querySelector('#notes').textContent.length > 0
                    }"""), "Expected a visible guide in Picture-in-Picture")
                    page.evaluate("window.documentPictureInPicture.window.close()")
                    expect(outcome).to_contain_text("controls returned")
                page.locator("#go a").click()
                expect(page.locator("#title")).to_have_text("Scout Rush")
                expect(page.locator("#diagnostic")).to_have_count(0)
                page.goto(recovery.as_uri())
                expect(page.locator("body")).to_have_attribute(
                    "data-recovery", "session" if fallback else "reloaded", timeout=15000)
                context.close()
        finally:
            browser.close()
    check(not report["unexpected_requests"] and not report["errors"], "Unexpected requests or browser errors")
    report["passed"] = True
    (output / "check-page.json").write_text(json.dumps(report, indent=2) + "\n")
    print("Mac check ZIP passed", report["sha256"])


if __name__ == "__main__":
    check_page(Path("dist/RTS-Overlay-Mac-Check.zip"), Path("dist/RTS-Overlay-Offline.zip"),
               Path("browser-results"))

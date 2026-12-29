import unittest
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import urlsplit

from mac_delivery import ASSETS, EXTRA, fixture, finder_check, recovery_copy


class FixtureTests(unittest.TestCase):
    def test_static_allowlist_and_private_result(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for name in ASSETS + EXTRA + ("private.txt",):
                (folder / name).write_text(name)
            with fixture(folder/"index.html", folder/"Mac-Check.html") as channel:
                origin, receipt, signal, result = channel
                def request(path, headers=None):
                    conn = HTTPConnection(urlsplit(origin).netloc, timeout=3)
                    try:
                        conn.request("GET", path, headers=headers or {})
                        response = conn.getresponse()
                        return response.status, response.read()
                    finally:
                        conn.close()
                self.assertEqual(request("/release/app.js"), (200, b"app.js"))
                for path in ["/", "/release/private.txt", "/release/../private.txt",
                             "/release/Mac-Check.html", "/pass", "/kit/observer.js"]:
                    self.assertEqual(request(path)[0], 404)
                self.assertEqual(request("/kit/app.js", {"Host": "other"})[0], 400)
                self.assertFalse(signal.is_set())
                self.assertEqual(request(urlsplit(receipt).path + "/reloaded")[0], 204)
                self.assertTrue(signal.wait(2))
                self.assertEqual(request(urlsplit(receipt).path + "/fail")[0], 404)
                self.assertEqual(result, ["reloaded"])

    def test_instrumentation_keeps_original_files_and_policy(self):
        with TemporaryDirectory() as tmp:
            entry = Path(tmp) / "index.html"
            original = (Path(__file__).resolve().parents[1] / "offline/index.html").read_bytes()
            entry.write_bytes(original)
            probe = recovery_copy(entry)
            self.assertEqual(entry.read_bytes(), original)
            self.assertEqual(probe.read_bytes().replace(b'<script defer src="recovery.js"></script>', b""), original)
            self.assertNotIn("location.replace", (Path(tmp) / "recovery.js").read_text())
            with self.assertRaises(FileExistsError):
                recovery_copy(entry)

    def test_no_local_launch_on_personal_machines(self):
        with patch.dict("os.environ", {}, clear=True), patch("mac_delivery.subprocess.run") as launch:
            with self.assertRaises(RuntimeError):
                finder_check(None, None)
            launch.assert_not_called()

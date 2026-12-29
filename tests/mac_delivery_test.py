import unittest
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import urlsplit

from mac_delivery import ASSETS, EXTRA, fixture, finder_check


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
                self.assertEqual(request(urlsplit(receipt).path + "/pass")[0], 204)
                self.assertTrue(signal.wait(2))
                self.assertEqual(request(urlsplit(receipt).path + "/fail")[0], 404)
                self.assertEqual(result, [True])

    def test_no_local_launch_on_personal_machines(self):
        with patch.dict("os.environ", {}, clear=True), patch("mac_delivery.subprocess.run") as launch:
            with self.assertRaises(RuntimeError):
                finder_check(None, None)
            launch.assert_not_called()

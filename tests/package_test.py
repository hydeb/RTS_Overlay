"""Exercise the packager on isolated fixtures, without running application code."""

import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location(
    "packager", Path(__file__).resolve().parents[1] / "tools" / "package.py")
packager = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packager)

WEB = {"app.js", "crest.svg", "guides.js", "team.js", "digits.js", "reader.js", "index.html", "landscape.svg",
       "orders.js", "session.js", "style.css"}
DOCS = {"FORMAT.md", "INSTALL.md", "LICENSE"}


class PackageTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.web = self.root / "offline"
        self.web.mkdir()
        self.path = self.root / "dist" / "RTS-Overlay-Offline.zip"
        for name in WEB | DOCS:
            source = self.web if name in WEB else self.root
            (source / name).write_bytes((name + "\r\n").encode())
        (self.web / "unreviewed.js").write_text("excluded")
        (self.root / ".env").write_text("also excluded")

    def test_exact_archive_and_hashes(self):
        packager.build(self.root)
        digest = hashlib.sha256(self.path.read_bytes()).hexdigest()
        self.assertEqual(Path(str(self.path) + ".sha256").read_bytes(),
                         f"{digest}  {self.path.name}\n".encode())
        with zipfile.ZipFile(self.path) as bundle:
            names = WEB | DOCS | {"SHA256SUMS", "SBOM.spdx.json"}
            self.assertEqual(bundle.namelist(), sorted(names))
            self.assertIsNone(bundle.testzip())
            for entry in bundle.infolist():
                self.assertEqual(entry.compress_type, zipfile.ZIP_STORED)
                self.assertEqual(entry.external_attr >> 16, 0o100644)
            manifest = "".join(
                f"{hashlib.sha256(bundle.read(name)).hexdigest()}  {name}\n"
                for name in sorted(names - {"SHA256SUMS"}))
            self.assertEqual(bundle.read("SHA256SUMS"), manifest.encode())
            sbom = json.loads(bundle.read("SBOM.spdx.json"))
            self.assertEqual(sbom["spdxVersion"], "SPDX-2.3")
            self.assertEqual({f["fileName"] for f in sbom["files"]},
                             {"./" + name for name in WEB | DOCS})
            sha1s = []
            for entry in sbom["files"]:
                name = entry["fileName"][2:]
                self.assertEqual(bundle.read(name), (name + "\n").encode())
                hashes = {h["algorithm"]: h["checksumValue"] for h in entry["checksums"]}
                sha1s.append(hashlib.sha1(bundle.read(name), usedforsecurity=False).hexdigest())
                self.assertEqual(hashes["SHA1"], sha1s[-1])
                self.assertEqual(hashes["SHA256"], hashlib.sha256(bundle.read(name)).hexdigest())
            code = hashlib.sha1("".join(sorted(sha1s)).encode(), usedforsecurity=False).hexdigest()
            self.assertEqual(sbom["packages"][0]["packageVerificationCode"]
                             ["packageVerificationCodeValue"], code)

    def test_repeatable_across_mtime_and_line_endings(self):
        packager.build(self.root)
        before = self.path.read_bytes()
        script = self.web / "app.js"
        script.write_bytes(b"app.js\n")
        os.utime(script, (1, 1))
        packager.build(self.root)
        self.assertEqual(before, self.path.read_bytes())
        script.write_bytes(b"changed\n")
        packager.build(self.root)
        self.assertNotEqual(before, self.path.read_bytes())

    def test_missing_or_invalid_input_blocks_package(self):
        source = self.web / "orders.js"
        source.unlink()
        with self.assertRaises(ValueError):
            packager.build(self.root)
        for bad in (b"", b"\0", b"\xff"):
            source.write_bytes(bad)
            with self.assertRaises(ValueError):
                packager.build(self.root)
            self.assertFalse(self.path.exists())

    def test_linked_source_or_output_rejected(self):
        target = self.web / "index.html"
        target.unlink()
        try:
            target.symlink_to(self.root / ".env")
        except OSError as error:
            self.skipTest(f"Symlinks unavailable on this host: {error}")
        with self.assertRaises(ValueError):
            packager.build(self.root)
        target.unlink()
        target.write_text("index.html")
        self.path.parent.symlink_to(self.web, target_is_directory=True)
        with self.assertRaises(ValueError):
            packager.build(self.root)
        self.assertFalse(self.path.exists())


if __name__ == "__main__":
    unittest.main()


class CandidateTests(unittest.TestCase):
    def test_documented_candidate_matches_current_payload_and_captured_evidence(self):
        root = Path(__file__).resolve().parents[1]
        payload = packager.archive(packager.sources(root))
        sha = hashlib.sha256(payload).hexdigest()
        status = (root / "DEVELOPMENT_STATUS.md").read_text(encoding="utf-8")
        self.assertIn("SHA-256 `" + sha + "`", status,
                      "Rebuild and update the review digest after a payload change")
        reports = json.loads((root / "verification/browser-results.json").read_text(encoding="utf-8"))
        for report in reports:
            self.assertEqual(report["sha256"], sha, "Remove obsolete browser evidence before recapture")
            self.assertTrue(report["passed"])
            self.assertEqual(report.get("unexpected_requests", []), [])
            self.assertEqual(report.get("errors", []), [])

import unittest
from pathlib import Path

from mac_target import TARGETS, validate


class MacTargetTests(unittest.TestCase):
    def test_os_and_architecture_are_both_required(self):
        for label, version in [("macos-15", "15.8.3"), ("macos-26", "26.7.3"), ("xcode-27", "27.0.1")]:
            validate(label, version, "arm64")
            with self.assertRaises(RuntimeError):
                validate(label, version, "x86_64")
        validate("macos-15", "15.8", "arm64")
        for label, version in [("macos-15", "15.7.9"), ("macos-15", "15.80"), ("xcode-27", "26.7.3")]:
            with self.assertRaises(RuntimeError):
                validate(label, version, "arm64")

    def test_hosted_matrix_keeps_all_mac_targets(self):
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/offline.yml").read_text()
        for label in TARGETS:
            self.assertIn("{os: " + label + ", channel: chrome}", workflow)

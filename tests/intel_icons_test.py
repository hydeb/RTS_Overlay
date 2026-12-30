"""Use synthetic files only. No agent changes or process launches in unit tests."""
from pathlib import Path
import plistlib
import tempfile
import unittest
from unittest.mock import patch

import intel_icons as probe


class IntelChecks(unittest.TestCase):
    def test_environment_is_local_to_copy(self):
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "source.plist"
            output = Path(folder) / "copy.plist"
            original = {"Label": probe.LABEL, "Program": "/test",
                        "EnvironmentVariables": {"Example": "kept"}}
            data = plistlib.dumps(original, fmt=plistlib.FMT_BINARY)
            source.write_bytes(data)
            probe.temporary_agent(source, output)
            self.assertEqual(source.read_bytes(), data)
            original["EnvironmentVariables"]["MTL_ERROR_MODE"] = "nslog"
            self.assertEqual(plistlib.loads(output.read_bytes()), original)
            with self.assertRaises(FileExistsError):
                probe.temporary_agent(source, output)
            source.write_bytes(plistlib.dumps({"Label": "wrong"}))
            with self.assertRaises(ValueError):
                probe.temporary_agent(source, output)

    def test_no_effect_on_local_or_self_hosted_machine(self):
        with patch.object(probe.subprocess, "run") as run:
            for env in [{}, {"GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "self-hosted"}]:
                with patch.dict(probe.os.environ, env, clear=True), self.assertRaises(SystemExit):
                    probe.check_icons()
            run.assert_not_called()

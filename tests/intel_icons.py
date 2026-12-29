"""Check AppKit file icons on disposable GitHub Intel runners (runner-images #14751).

Chrome can block on a synchronous file icon request in the downloads UI.
Do not run this diagnostic on a user's desktop or change any on-disk service.
"""
import os
import platform
from pathlib import Path
import subprocess
import tempfile

SERVICE = "gui/{}/com.apple.iconservices.iconservicesagent".format(os.getuid()) if hasattr(os, "getuid") else ""
VAR = "MTL_ERROR_MODE"


def control(*args):
    return subprocess.run(["/bin/launchctl", *args], check=True, capture_output=True,
                          text=True, timeout=15).stdout


def check_icons():
    if (os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted"
            or platform.system() != "Darwin" or platform.machine() != "x86_64"
            or platform.mac_ver()[0].split(".")[0] != "26" or os.getuid() == 0):
        raise SystemExit("This check is scoped to disposable hosted macOS 26 Intel workers.")

    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "icon.swift"
        binary = Path(folder) / "icon"
        src.write_text("""
import AppKit
import UniformTypeIdentifiers
let image = NSWorkspace.shared.icon(for: UTType.json)
guard let bytes = image.tiffRepresentation, !bytes.isEmpty else { exit(1) }
print("Rendered JSON icon", bytes.count)
""")
        subprocess.run(["/usr/bin/swiftc", str(src), "-o", str(binary)], check=True, timeout=90)
        try:
            subprocess.run([str(binary)], check=True, timeout=10)
            return
        except subprocess.TimeoutExpired:
            print("Intel hosted image failed the AppKit JSON icon preflight.", flush=True)
        state = control("print", SERVICE)
        for line in state.splitlines():
            if line.strip().startswith(("state =", "successive crashes =", "last terminating signal =")):
                print(line.strip())
        # Ask Metal to log diagnostics while starting only the existing user icon
        # service. Restore the session environment before starting the browser.
        existing = subprocess.run(["/bin/launchctl", "getenv", VAR], timeout=10, capture_output=True)
        if existing.stdout.strip() or existing.returncode not in (0, 1, 113):
            raise SystemExit("Refusing to override an existing Metal diagnostic preference")
        control("setenv", VAR, "nslog")
        try:
            control("kickstart", "-k", SERVICE)
            subprocess.run([str(binary)], check=True, timeout=20)
        finally:
            control("unsetenv", VAR)
        subprocess.run([str(binary)], check=True, timeout=10)


if __name__ == "__main__":
    check_icons()

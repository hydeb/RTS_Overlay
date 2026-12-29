"""Check AppKit file icons on disposable GitHub Intel runners (runner-images #14751).

Chrome can block on a synchronous file icon request in the downloads UI.
Never run this diagnostic on a user's desktop. No persistent service changes.
"""
import os
import platform
from pathlib import Path
import plistlib
import subprocess
import tempfile

LABEL = "com.apple.iconservices.iconservicesagent"
SYSTEM = Path("/System/Library/LaunchAgents") / (LABEL + ".plist")


def control(*args):
    return subprocess.run(["/bin/launchctl", *args], check=True, capture_output=True,
                          text=True, timeout=40).stdout


def temporary_agent(source, target):
    # Use only the OS definition. Preserve its program, arguments and environment.
    config = plistlib.loads(source.read_bytes())
    if config.get("Label") != LABEL:
        raise ValueError("Unexpected icon service")
    config.setdefault("EnvironmentVariables", {})["MTL_ERROR_MODE"] = "nslog"
    with target.open("xb") as stream:
        plistlib.dump(config, stream)


def check_icons():
    if (os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted"
            or platform.system() != "Darwin" or platform.machine() != "x86_64"
            or platform.mac_ver()[0].split(".")[0] != "26" or os.getuid() == 0):
        raise SystemExit("This check is scoped to disposable hosted macOS 26 Intel workers.")

    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "icon.m"
        binary = Path(folder) / "icon"
        src.write_text("""
#import <AppKit/AppKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
int main(void) {
    @autoreleasepool {
        NSImage *image = [[NSWorkspace sharedWorkspace] iconForContentType:UTTypeJSON];
        return image.TIFFRepresentation.length ? 0 : 1;
    }
}
""")
        subprocess.run(["/usr/bin/clang", str(src), "-framework", "AppKit", "-framework",
                        "UniformTypeIdentifiers", "-o", str(binary)], check=True, timeout=90)
        try:
            subprocess.run([str(binary)], check=True, timeout=10)
            print("AppKit rendered a JSON icon without intervention.")
            return
        except subprocess.TimeoutExpired:
            print("Intel hosted image failed the AppKit JSON icon preflight.", flush=True)
        domain = "gui/" + str(os.getuid())
        service = domain + "/" + LABEL
        state = control("print", service)
        crashes = 0
        for line in state.splitlines():
            if line.strip().startswith(("state =", "successive crashes =", "last terminating signal =")):
                print(line.strip())
            if line.strip().startswith("successive crashes ="):
                crashes = int(line.split("=")[1])
        if not crashes:
            raise SystemExit("No icon service crash loop detected. Investigate the timeout.")
        # The VM lacks a Metal shader slice. Apply the diagnostic mode only
        # to the existing per-user service in this disposable login session.
        # Do not change the system plist, login environment or browser flags.
        temp = Path(folder) / SYSTEM.name
        temporary_agent(SYSTEM, temp)
        control("bootout", service)
        try:
            control("bootstrap", domain, str(temp))
        except Exception:
            control("bootstrap", domain, str(SYSTEM))
            raise
        for _ in range(2):
            subprocess.run([str(binary)], check=True, timeout=30)
        print("AppKit rendered two JSON icons after per-service recovery.")


if __name__ == "__main__":
    check_icons()

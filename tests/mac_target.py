"""Require actual OS/CPU evidence, independent of the hosted image label."""
import platform
import subprocess

TARGETS = {
    "macos-15": ("15.8", "arm64"),
    "macos-26": ("26", "arm64"),
    "xcode-27": ("27", "arm64"),
    "macos-15-intel": ("15", "x86_64"),
    "macos-26-intel": ("26", "x86_64"),
}


def validate(label, version, machine):
    expected, arch = TARGETS[label]
    if (version != expected and not version.startswith(expected + ".")) or machine != arch:
        raise RuntimeError(f"{label} requires macOS {expected} {arch}, got {version} {machine}")


def identify(label):
    if platform.system() != "Darwin":
        raise RuntimeError("Expected a Mac")
    version = subprocess.check_output(["/usr/bin/sw_vers", "-productVersion"], text=True).strip()
    machine = platform.machine()
    if label:
        validate(label, version, machine)
    return {"macos": version, "architecture": machine, "label": label or "local"}

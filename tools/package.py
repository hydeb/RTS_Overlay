"""Build the offline ZIP from reviewed text sources. Run with python3 tools/package.py."""

import hashlib
import io
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_STORED, ZipFile, ZipInfo

DOCUMENTS = ("LICENSE", "FORMAT.md", "INSTALL.md")
WEB = ("index.html", "style.css", "orders.js", "guides.js", "team.js", "digits.js", "reader.js", "app.js", "session.js",
       "crest.svg", "landscape.svg")
ARCHIVE = "RTS-Overlay-Offline.zip"
REPO = "https://github.com/hydeb/RTS_Overlay"


def sources(root):
    """No recursive collection, symlinks, native tools, generated code or inherited assets."""
    if (root / "offline").is_symlink():
        raise ValueError("Refusing linked offline directory")
    files = {}
    for name in DOCUMENTS + WEB:
        path = root / name if name in DOCUMENTS else root / "offline" / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Expected a regular file at {path}")
        data = path.read_bytes().replace(b"\r\n", b"\n")
        if not data.strip() or b"\x00" in data:
            raise ValueError(f"Expected nonempty text at {path}")
        data.decode("utf-8", errors="strict")
        files[name] = data
    return files


def checksum(name, data):
    return f"{hashlib.sha256(data).hexdigest()}  {name}\n".encode("ascii")


def encode(document):
    return (json.dumps(document, indent=2, sort_keys=True) + "\n").encode("utf-8")


def spdx(files):
    """Describe the payload before adding the SBOM and its checksum manifest."""
    entries = []
    sha1s = []
    for name, data in sorted(files.items()):
        # SPDX 2.3 requires SHA-1 for verification codes. Distribute SHA-256 for integrity.
        sha1 = hashlib.sha1(data, usedforsecurity=False).hexdigest()
        sha1s.append(sha1)
        entries.append({
            "SPDXID": "SPDXRef-File-" + name,
            "fileName": "./" + name,
            "checksums": [
                {"algorithm": "SHA1", "checksumValue": sha1},
                {"algorithm": "SHA256", "checksumValue": hashlib.sha256(data).hexdigest()},
            ],
            "licenseConcluded": "NOASSERTION",
            "licenseInfoInFiles": ["GPL-3.0-only" if name == "orders.js" else "NOASSERTION"],
            "copyrightText": "NOASSERTION",
        })
    verification = hashlib.sha1("".join(sorted(sha1s)).encode("ascii"),
                                usedforsecurity=False).hexdigest()
    package_id = "SPDXRef-Offline"
    document = {
        "spdxVersion": "SPDX-2.3",
        "SPDXID": "SPDXRef-DOCUMENT",
        "dataLicense": "CC0-1.0",
        "name": "RTS Overlay Offline",
        "creationInfo": {
            "creators": ["Tool: RTS-Overlay-package.py"],
            "created": "2026-12-28T00:00:00Z",
            "comment": "Fixed source epoch for reproducibility. Covers payload before packaging metadata.",
        },
        "documentDescribes": [package_id],
        "packages": [{
            "name": "RTS Overlay Offline",
            "SPDXID": package_id,
            "downloadLocation": "NOASSERTION",
            "homepage": REPO,
            "filesAnalyzed": True,
            "packageVerificationCode": {"packageVerificationCodeValue": verification},
            "licenseDeclared": "GPL-3.0-only",
            "licenseConcluded": "NOASSERTION",
            "licenseInfoFromFiles": ["GPL-3.0-only"],
            "copyrightText": "NOASSERTION",
        }],
        "files": entries,
        "relationships": [
            {"spdxElementId": package_id, "relationshipType": "CONTAINS",
             "relatedSpdxElement": entry["SPDXID"]}
            for entry in entries
        ],
    }
    document["documentNamespace"] = REPO + "/spdx/" + hashlib.sha256(encode(document)).hexdigest()
    return encode(document)


def archive(files):
    payload = dict(files)
    payload["SBOM.spdx.json"] = spdx(files)
    payload["SHA256SUMS"] = b"".join(checksum(k, v) for k, v in sorted(payload.items()))
    output = io.BytesIO()
    with ZipFile(output, "w", compression=ZIP_STORED) as bundle:
        for name, data in sorted(payload.items()):
            info = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3  # Fixed Unix regular-file mode on every build host.
            info.external_attr = 0o100644 << 16
            bundle.writestr(info, data)
    return output.getvalue()


def write_file(path, data):
    # Replace outputs instead of following existing links or truncating a prior build.
    with NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        tmp = Path(stream.name)
        try:
            stream.write(data)
            stream.close()
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)


def build(root):
    data = archive(sources(root))
    dest = root / "dist"
    if dest.is_symlink():
        raise ValueError("Refusing linked output directory")
    dest.mkdir(exist_ok=True)
    write_file(dest / ARCHIVE, data)
    receipt = checksum(ARCHIVE, data)
    write_file(dest / (ARCHIVE + ".sha256"), receipt)
    return receipt.decode("ascii").strip()


if __name__ == "__main__":
    print(build(Path(__file__).resolve().parents[1]))

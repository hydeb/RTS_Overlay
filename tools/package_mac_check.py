"""Build an optional diagnostic ZIP. Keep the reviewed offline package unchanged."""
from pathlib import Path

import package

NAME = "RTS-Overlay-Mac-Check.zip"


def diagnostic(root):
    files = package.sources(root)
    assets = root / "tests" / "mac"
    if assets.is_symlink() or assets.parent.is_symlink():
        raise ValueError("Linked test directory")

    def read(name):
        source = assets / name
        if source.is_symlink() or not source.is_file():
            raise ValueError("Unexpected check file")
        return source.read_text(encoding="utf-8")

    page = files["index.html"].decode("utf-8")
    for marker in ["</head>", "<body>", "</body>"]:
        if page.count(marker) != 1:
            raise ValueError("Review the current guide markup before packaging the check")
    page = page.replace("<title>RTS Overlay", "<title>Mac check · RTS Overlay")
    page = page.replace("</head>", '<link rel="stylesheet" href="check.css">\n'
                                  '<script defer src="check.js"></script>\n</head>')
    page = page.replace("<body>", "<body>\n" + read("panel.html") + '<div id="fixture" inert>')
    page = page.replace("</body>", "</div>\n</body>")
    files["Mac-Check.html"] = page.encode()
    for name in ["check.js", "check.css"]:
        files[name] = read(name).encode()
    return package.archive(files)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    dest = root / "dist"
    if dest.is_symlink():
        raise ValueError("Linked output directory")
    dest.mkdir(exist_ok=True)
    data = diagnostic(root)
    package.write_file(dest / NAME, data)
    checksum = package.checksum(NAME, data)
    package.write_file(dest / (NAME + ".sha256"), checksum)
    print(checksum.decode().strip())

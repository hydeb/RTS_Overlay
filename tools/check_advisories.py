"""CI only. Send two public test-tool names and versions to OSV. Fail closed."""
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

pins = {}
for line in (Path(__file__).resolve().parents[1] / "tests/requirements.txt").read_text().splitlines():
    if not line or line.startswith("#"):
        continue
    match = re.fullmatch(r"(playwright|greenlet)==(\d+\.\d+\.\d+)(?: --hash=sha256:[a-f0-9]{64})+", line)
    if not match or match[1] in pins:
        raise SystemExit("Unexpected test requirement. Review pins and scanner together.")
    pins[match[1]] = match[2]
if set(pins) != {"playwright", "greenlet"}:
    raise SystemExit("Missing dependency pin")
for package, version in pins.items():
    query = {"package": {"name": package, "ecosystem": "PyPI"}, "version": version}
    request = Request("https://api.osv.dev/v1/query", data=json.dumps(query).encode(),
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=30) as response:
        result = json.load(response)
    if not isinstance(result, dict) or result.get("next_page_token") or result.get("error"):
        raise SystemExit("Unexpected OSV response")
    hits = result.get("vulns", [])
    if hits:
        raise SystemExit(package + " requires review of " + ", ".join(item["id"] for item in hits))
    print(package, version, "no matches returned by OSV")

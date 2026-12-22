"""Build the XPI and its Zotero update feed without external dependencies."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
REPO = "GEOgelmetti/zotero-paper-map"
BASE = f"https://github.com/{REPO}/releases"
FILES = ["manifest.json", "bootstrap.js", "content/map.html", "content/map.js",
         "content/style.css", "content/model.js", "content/graph.js", "content/icon.svg",
         "LICENSE"]


def build(out):
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    settings = manifest["applications"]["zotero"]
    version = manifest["version"]
    if settings["update_url"] != f"{BASE}/latest/download/updates.json":
        raise ValueError("Check the release repository and update URL")
    package = out / "Paper-Map.xpi"
    with ZipFile(package, "w") as archive:
        for name in FILES:
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, (ROOT / name).read_bytes(), compress_type=ZIP_DEFLATED)
    with ZipFile(package) as archive:
        if archive.testzip() or archive.namelist() != FILES:
            raise ValueError("Package integrity check failed")
    digest = hashlib.sha256(package.read_bytes()).hexdigest()
    update = {
        "version": version,
        "update_link": f"{BASE}/download/v{version}/{package.name}",
        "update_hash": f"sha256:{digest}",
        "applications": {"zotero": {key: settings[key] for key in
                                    ("strict_min_version", "strict_max_version")}},
    }
    feed = {"addons": {settings["id"]: {"updates": [update]}}}
    (out / "updates.json").write_text(json.dumps(feed, indent=2) + "\n", encoding="utf-8")
    print(f"Paper Map {version}  SHA-256 {digest}")


if __name__ == "__main__":
    build(ROOT)

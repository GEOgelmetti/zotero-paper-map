import hashlib
import json
from pathlib import Path
import sys
import tempfile
from zipfile import ZipFile
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from build import build, FILES, BASE

with tempfile.TemporaryDirectory(dir=root) as tmp:
    out = Path(tmp)
    build(out)
    xpi = out / "Paper-Map.xpi"
    with ZipFile(xpi) as z:
        assert set(z.namelist()) == set(FILES)
        for file in FILES:
            assert z.read(file) == (root / file).read_bytes()
        manifest = json.loads(z.read("manifest.json"))
        for path in manifest["icons"].values():
            assert ElementTree.fromstring(z.read(path)).tag.endswith("svg")
    app = manifest["applications"]["zotero"]
    assert app["id"] == "{727539ec-daeb-4304-a64d-fab17a80073e}"
    assert app["update_url"] == BASE + "/latest/download/updates.json"
    feed = json.loads((out / "updates.json").read_bytes())
    entry, = feed["addons"][app["id"]]["updates"]
    assert entry["version"] == manifest["version"]
    assert entry["update_link"] == BASE + "/download/v" + manifest["version"] + "/Paper-Map.xpi"
    assert entry["update_hash"] == "sha256:" + hashlib.sha256(xpi.read_bytes()).hexdigest()
    for key in ["strict_min_version","strict_max_version"]:
        assert entry["applications"]["zotero"][key] == app[key]
    print("Release package and update feed verified")

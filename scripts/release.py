"""Run regression tests and package only extension runtime files."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def release():
    manifest = json.loads((ROOT / "manifest.json").read_text())
    sources = sorted(ROOT.glob("*.js"))
    for path in sources:
        subprocess.run(["node", "--check", path.name], cwd=ROOT, check=True)
    tests = sorted((ROOT / "tests").glob("*.test.mjs"))
    if not tests:
        raise RuntimeError("No tests found")
    subprocess.run(["node", "--test", *tests], cwd=ROOT, check=True)

    files = {"manifest.json", *manifest["icons"].values(), *manifest["action"]["default_icon"].values()}
    files.add(manifest["background"]["service_worker"])
    files.add(manifest["action"]["default_popup"])
    for path in ROOT.glob("_locales/*/messages.json"):
        json.loads(path.read_text())
        files.add(path.relative_to(ROOT).as_posix())
    files.add(f'_locales/{manifest["default_locale"]}/messages.json')
    for path in [*sources, *ROOT.glob("*.html"), *ROOT.glob("*.css")]:
        files.add(path.name)
        for ref in re.findall(r"""["'](?:\./)?((?:icons/[\w.-]+\.(?:svg|png)|[\w.-]+\.(?:css|html|js)))["']""", path.read_text()):
            files.add(ref)

    out = ROOT / "dist"
    out.mkdir(exist_ok=True)
    target = out / f'KiriTori-{manifest["version"]}.zip'
    temp = target.with_suffix(".tmp")
    with zipfile.ZipFile(temp, "w") as archive:
        for name in sorted(files):
            path = ROOT / name
            if not path.is_file() or not path.resolve().is_relative_to(ROOT):
                raise ValueError(name)
            entry = zipfile.ZipInfo(name)
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(temp) as archive:
        if "manifest.json" not in archive.namelist() or json.loads(archive.read("manifest.json")) != manifest:
            raise ValueError("Missing or invalid root manifest.json")
        if archive.testzip() is not None:
            raise ValueError("Corrupt archive")
    temp.replace(target)
    print(target, hashlib.sha256(target.read_bytes()).hexdigest())


if __name__ == "__main__":
    release()

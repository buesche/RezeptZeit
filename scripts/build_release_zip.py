"""Build a clean Chrome Web Store release ZIP containing only runtime extension files."""

import json
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INCLUDE_FILES = ("manifest.json", "service-worker.js")
INCLUDE_DIRS = ("icons", "src")


def main():
    manifest_path = os.path.join(ROOT, "manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    version = manifest.get("version", "0.0.0")
    dist_dir = os.path.join(ROOT, "dist")
    os.makedirs(dist_dir, exist_ok=True)
    zip_path = os.path.join(dist_dir, f"rezeptzeit-v{version}.zip")

    added = []
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel in INCLUDE_FILES:
            full = os.path.join(ROOT, rel)
            if not os.path.isfile(full):
                raise FileNotFoundError(f"Missing required file: {rel}")
            zf.write(full, rel)
            added.append(rel)

        for folder in INCLUDE_DIRS:
            base = os.path.join(ROOT, folder)
            for dirpath, _dirnames, filenames in os.walk(base):
                for name in sorted(filenames):
                    full = os.path.join(dirpath, name)
                    rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
                    zf.write(full, rel)
                    added.append(rel)

    # Verify required icon files exist inside the archive
    for size, icon_rel in (manifest.get("icons") or {}).items():
        if icon_rel not in added:
            raise ValueError(f"Icon {size} ({icon_rel}) missing from archive")

    size_kb = os.path.getsize(zip_path) / 1024
    print(f"Created {zip_path} ({len(added)} files, {size_kb:.1f} KB)")
    for rel in added:
        print(f"  + {rel}")


if __name__ == "__main__":
    main()

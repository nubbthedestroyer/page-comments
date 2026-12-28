#!/bin/bash
# Makes the zip to upload to the Chrome Web Store.
set -euo pipefail
cd "$(dirname "$0")/.."
version="$(python3 -c 'import json; print(json.load(open("extension/manifest.json"))["version"])')"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp -R extension "$work/"
# The key fixes the id of local installs. The store gives its own.
python3 - "$work/extension/manifest.json" <<'PY'
import json, sys
with open(sys.argv[1]) as f:
    manifest = json.load(f)
manifest.pop("key", None)
with open(sys.argv[1], "w") as f:
    json.dump(manifest, f, indent=2)
PY
mkdir -p dist
out="$PWD/dist/page-comments-$version.zip"
rm -f "$out"
(cd "$work/extension" && zip -qr -X "$out" . -x '.*')
echo "$out"

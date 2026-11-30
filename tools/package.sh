#!/usr/bin/env bash
# Builds dist/game.zip for itch.io (index.html must be at the zip root).
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist
if command -v zip >/dev/null 2>&1; then
  zip -rq dist/game.zip index.html style.css src assets -x "*.DS_Store" "*/.gitkeep"
else
  python3 - <<'PY'
import zipfile, os
with zipfile.ZipFile('dist/game.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for root in ['index.html', 'style.css']:
        z.write(root)
    for folder in ['src', 'assets']:
        for dp, _, files in os.walk(folder):
            for f in files:
                if f in ('.DS_Store', '.gitkeep'): continue
                z.write(os.path.join(dp, f))
PY
fi
echo "Built dist/game.zip — upload it to itch.io as an HTML project."

#!/bin/bash
set -e
cd "$(dirname "$0")"
pip install pyinstaller
pyinstaller ohmyproduct-engine.spec --distpath ../src-tauri/binaries --clean
echo "Sidecar built at ../src-tauri/binaries/ohmyproduct-engine"

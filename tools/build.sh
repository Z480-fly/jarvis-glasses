#!/bin/bash
# Package the behavior + resource packs into dist/jarvis-glasses.mcaddon.
# Open the .mcaddon on a device with Minecraft to import both packs.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/stage
cp -r packs/BP "dist/stage/Jarvis Glasses BP"
cp -r packs/RP "dist/stage/Jarvis Glasses RP"
(cd dist/stage && zip -qr ../jarvis-glasses.mcaddon .)
rm -rf dist/stage
echo "Built dist/jarvis-glasses.mcaddon"

#!/usr/bin/env bash
# Start Cold Open from the desktop icon.
# Fast path: the installed AppImage (built by `make tauri-build`), no compile, no Vite.
# Fallback: the dev build, only if the AppImage is not installed yet.
set -u
cd "$(dirname "$0")/.." || exit 1
EXTRACTED="$HOME/Applications/cold-open/AppRun"      # fastest: no mount step
INSTALLED="$HOME/Applications/Cold-Open.AppImage"
mkdir -p logs
if [ -x "$EXTRACTED" ]; then
  exec "$EXTRACTED" >> logs/launcher.log 2>&1
fi
if [ -x "$INSTALLED" ]; then
  exec "$INSTALLED" >> logs/launcher.log 2>&1
fi
exec make tauri-dev >> logs/launcher.log 2>&1

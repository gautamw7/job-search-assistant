# Releasing an update

The app looks for a newer release at start and every 4 hours (`frontend/src/lib/updateStore.ts`),
and Settings has a "Check for updates" button. It reads this file from the latest GitHub release:
`https://github.com/gautamw7/job-search-assistant/releases/latest/download/latest.json`
(set in `src-tauri/tauri.conf.json`, `plugins.updater.endpoints`).

Until a release with that file exists, the app finds nothing: this is the current state.

## Steps (by hand)

1. Raise the version in **both** `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`
   (the app only offers a version higher than the one installed).
2. Build with the signing key set (the key is secret; never commit or print it):
   `TAURI_SIGNING_PRIVATE_KEY_PATH=<path to your private key> make tauri-build`
   The `pubkey` in `tauri.conf.json` must be the pair of that private key.
3. In `src-tauri/target/release/bundle/appimage/` take the `.AppImage` and its `.AppImage.sig`.
4. Write `latest.json`:
   ```json
   {
     "version": "0.2.0",
     "notes": "What changed, in one line.",
     "pub_date": "2026-12-22T12:00:00Z",
     "platforms": {
       "linux-x86_64": {
         "signature": "<contents of the .sig file>",
         "url": "https://github.com/gautamw7/job-search-assistant/releases/download/v0.2.0/<AppImage file name>"
       }
     }
   }
   ```
5. Create the GitHub release `v0.2.0` and upload the AppImage, the `.sig` and `latest.json`.

Reference: https://v2.tauri.app/plugin/updater/

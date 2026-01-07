# Tabby — Minimal Chrome Extension

This folder contains a bare-minimum Chrome extension for the `tabby` project.

Install / load locally (Chrome / Edge):

1. Open the browser and go to `chrome://extensions` (or `edge://extensions`).
2. Enable "Developer mode" (top-right).
3. Click "Load unpacked" and select this repository's `tabby` folder.
4. The extension named `Tabby` should appear. Click its icon to open the popup.

Files:

- `manifest.json`: Manifest V3 with an action popup.
- `popup.html`: Minimal popup UI.
- `popup.js`: Small script to show a greeting and extension version.

Next steps (ideas): add icons, background worker, or options page.

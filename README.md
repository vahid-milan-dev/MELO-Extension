# ＭΞｌO — Cyber New Tab

A fast, compact, local-first Chrome New Tab replacement and bookmark manager built with Manifest V3, vanilla JavaScript, CSS, `chrome.storage.local`, and the Chrome Bookmarks API.

## Installation
1. Unzip the project.
2. Open `chrome://extensions`.
3. Enable Developer mode.
4. Select **Load unpacked** and choose the `extension` folder containing `manifest.json`.
5. Open a new tab.

No build step or dependencies are required.

## Features
- Compact vertical category columns with responsive reflow.
- Add, edit, delete, favorite, reorder, collapse, and move bookmarks between categories.
- Search bookmark names, URLs, categories, and Chrome bookmark folders.
- No-match search opens a properly encoded web search.
- Read-only Chrome bookmark tree display with folder hierarchy preserved.
- Individual bookmark-card privacy blur.
- Circular Add Bookmark and privacy controls.
- Grid, particles, and plain backgrounds in both themes.
- Eight accent colors plus a custom color picker.
- Card density, transparency, border, and radius controls.
- Command Palette with `Ctrl/Cmd + Shift + P`.
- Optional `:add`, `:settings`, `:blur`, and `:export` search commands.
- Clock with 12/24-hour display and subtle system status bar.
- Local JSON import/export with validation and confirmation.
- Reset restores seed data without touching actual Chrome bookmarks.
- No analytics, accounts, tracking, remote database, or unnecessary host permissions.

## Data
User-created data is stored locally in `chrome.storage.local`. Chrome bookmarks are read through `chrome.bookmarks` and are never modified or deleted.
<h2 align="center">MELO Preview</h2>

<p align="center">
  <img src="screenshots/melo-preview.png" alt="MELO Extension Preview" width="900">
</p>
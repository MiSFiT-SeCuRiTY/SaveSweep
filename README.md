<div align="center">

<img src="assets/logo.svg" alt="SaveSweep" width="320">

# 🧹 SaveSweep

**Bulk-remove your saved Instagram posts, straight from the normal Instagram interface.**

![Manifest V3](https://img.shields.io/badge/Manifest-V3-FF7A30?style=for-the-badge)
![Chrome](https://img.shields.io/badge/Chrome-supported-36D399?style=for-the-badge&logo=googlechrome&logoColor=white)
![Edge](https://img.shields.io/badge/Edge-supported-36D399?style=for-the-badge&logo=microsoftedge&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-929AA8?style=for-the-badge)
![Version](https://img.shields.io/badge/version-1.0.3-FF4D4D?style=for-the-badge)

*Built by [MiSFiT-SeCuRiTY](https://github.com/MiSFiT-SeCuRiTY) · sibling of [LikeSweep](https://github.com/MiSFiT-SeCuRiTY/LikeSweep)*

</div>

---

## 📖 About

**SaveSweep** is a Chrome / Edge extension that unsaves posts from **your own** Instagram saved list in bulk. It uses your existing logged-in session and clicks the same buttons you would, with no private API calls and no data leaving your browser.

> ⚠️ **Status:** the engine is verified against a local mock page (20 automated tests). Instagram changes its markup often, so treat your first real run as an experiment: start with a **small batch (3–5)** and watch it work.

## ✨ Features

- 🔍 **Smart detection**: finds your saved-posts grid, handles lazy loading, ignores duplicates
- ☑️ **Selection control**: checkbox on every tile, Select all / Deselect all, auto or manual mode
- ▶️ **Full controls**: START · PAUSE / RESUME · STOP · RETRY failed + skipped · RESET
- ⏱️ **Delay presets**: Slow (5–8 s) · Normal (3–5 s) · Fast (2–3 s) · Custom range
- 📦 **Batch size**: process as many posts per run as you choose
- ✅ **Verified counting**: a post counts as *Unsaved* only after its bookmark is seen to flip. Otherwise it is marked *Failed* or *Uncertain*
- 📊 **Live progress**: counters, progress bar, percentage and ETA
- 🕘 **Session history**: date, detected, unsaved, failed, duration (stored locally)
- 🔔 **Notifications**: started, paused, resumed, completed, stopped, restriction detected, interrupted
- 🛑 **Safety stops**: halts on restrictions, CAPTCHA or verification screens, when offline, or if the grid can't be restored
- 🎨 **Dark & light themes**: orange-accented, cybersecurity-inspired UI with fully local SVG icons

## 📽️ Tutorial (Tap to play on YouTube)
<p align="center">
  <a href="https://www.youtube.com/watch?v=IFxzim8L-kE">
    <img src="https://img.youtube.com/vi/IFxzim8L-kE/maxresdefault.jpg" width="800" alt="SaveSweep Tutorial">
  </a>
</p>  


## 🚀 Installation (unpacked)

### 🟢 Google Chrome
1. Download or clone this repo and unzip it.
2. Open `chrome://extensions`
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and select the `SaveSweep` folder (the one containing `manifest.json`)
5. Pin the extension from the puzzle-piece menu

### 🔵 Microsoft Edge
1. Open `edge://extensions`
2. Turn on **Developer mode** (left sidebar)
3. Click **Load unpacked** and select the `SaveSweep` folder

## 🕹️ Usage

1. 🔐 Log in at [instagram.com](https://www.instagram.com) and **reload the tab** after installing the extension
2. 📌 Open your saved posts: `instagram.com/<your-username>/saved/` (or use **Open saved posts** in the popup)
3. 🖱️ Open the SaveSweep popup and check the **Detected** and **Selected** counts
4. ☑️ Untick posts you want to keep (checkbox in the tile corner), or switch to manual selection mode
5. ⚙️ Pick a delay and a batch size. **For a first run: Slow delay, batch size 5**
6. ▶️ Press **START** and confirm
7. 🔁 Use **Load more** to scroll and detect more posts, then run another batch

**Tile colours:** 🟢 verified unsaved · 🟡 was already unsaved (skipped) · 🔴 failed

## ⚙️ Configuration

| Setting | What it does |
|---|---|
| ⏱️ Delay | Pause between posts: Slow / Normal / Fast / Custom range |
| 📦 Batch size | Maximum posts processed per run |
| 🎯 Selection mode | Auto-select every detected post, or select manually |
| ✅ Confirmation | Ask before starting a bulk unsave |
| 🔔 Notifications | Desktop notifications on/off |
| 🌗 Theme | Dark (default) or light |
| 🗑️ Data | Clear history, reset settings |

## 🔒 Privacy & Security

- 🚫 No credentials, cookies, session tokens or passwords are read or stored
- 🚫 No analytics, telemetry, remote code or network requests of its own
- 🖱️ Only the normal page UI is clicked, with no private API calls
- 💾 Settings, session state and history live in `chrome.storage.local`
- 🛡️ Minimal permissions: `storage`, `notifications`, and `https://www.instagram.com/*`
- 🧱 No login automation, no CAPTCHA bypass, no rate-limit circumvention. On any restriction or verification screen, SaveSweep **stops** and notifies you

> ⏱️ Delays are pacing preferences, **not** a guarantee against Instagram restrictions. Automating actions may go against Instagram's terms. Use at your own risk, on your own account.

## ⚠️ Known Limitations

- 🌐 English and Turkish Instagram UI only (bookmark labels `Remove` / `Save`, `Kaldır` / `Kaydet`). Edit `SS.selectors` in `modules/instagram-detector.js` for other languages
- 🐢 Instagram's grid has no unsave button, so each post is opened, unsaved and closed. This is slower by design
- 🧩 Instagram removes off-screen tiles from the page, so SaveSweep only works on tiles currently rendered and auto-scrolls to find more
- 👁️ Keep the Instagram tab **visible**. Background tabs are throttled by the browser
- 🔄 One run at a time; a reload or tab closure interrupts a run (recorded as *interrupted*)
- 📁 Unsaving a post that is in a collection also removes it from that collection. Running from a collection page other than "All posts" is untested

## 🛠️ Troubleshooting

| Problem | Fix |
|---|---|
| "SaveSweep is not active on this tab" | Reload the Instagram tab after installing / updating |
| Detected = 0 | Be on `/<username>/saved/`, scroll a bit, press **Load more** |
| "Unsave control not found" | Instagram changed its markup. The popup shows the icon labels it saw; update `SS.selectors` |
| Halted with restriction | Press STOP, wait, and resolve the check in Instagram manually |
| Extension changes not applying | Click the reload icon on the extension card, then reload Instagram |

## 🧑‍💻 Development

```bash
npm install
npm test        # runs the suite against test/mock-saved.html in jsdom
```

You can also open `test/mock-saved.html` in a browser (no extension needed) and click **Run tests**. The page has buttons to load more posts and simulate a restriction screen.

```
SaveSweep/
├── manifest.json · background.js · content.js · content.css · shared.js
├── modules/    detector · saved-posts · unsave-engine · batch · progress · session · errors · storage
├── popup/ · settings/ · history/
├── assets/     logos · icons · extension PNGs
└── test/       mock-saved.html · tests.js · run-tests.js
```

## 📝 Changelog

See [CHANGELOG.md](CHANGELOG.md).

## 📄 License

Released under the **MIT License**. See [LICENSE](LICENSE).

---

<div align="center">

Developed with 🧡 by **[MiSFiT-SeCuRiTY](https://github.com/MiSFiT-SeCuRiTY)**

*Not affiliated with or endorsed by Instagram or Meta.*

</div>

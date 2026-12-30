# Changelog

## 1.0.3
- Fix: some saved posts open with a "Save" label that turns into "Remove" about half a second later, so they were skipped as already unsaved. The engine now waits up to 4 s before believing a post is not saved.
- Fix: posts that are in a collection show a "Remove from saved and collections?" dialog. It is now recognised and confirmed once; STOP cancels it.
- New: Turkish Instagram UI (`Kaydet` / `Kaldır`, `Kapat`, the collection dialog and restriction messages).
- RETRY also re-checks skipped posts.
- 5 new tests (20 in total).

## 1.0.2
- Fix: Instagram removes off-screen grid tiles; the engine now only works on tiles currently on the page, scrolls each into view, and auto-scrolls to find remaining selected posts instead of failing them.

## 1.0.1
- More tolerant bookmark detection (aria-label or SVG title, case-insensitive), realistic click sequence, and on-screen failure diagnostics.

## 1.0.0
- Initial release.
- Manifest V3 extension for Chrome and Edge; permissions limited to `storage`, `notifications` and `https://www.instagram.com/*`.
- Bulk unsave engine with START / PAUSE / RESUME / STOP / RETRY / RESET, batch size, delay presets and custom delay.
- Success is counted only after the bookmark control is observed flipping to the unsaved state; otherwise the post is marked failed or uncertain.
- Per-post selection overlays, select all / deselect all, manual or automatic selection mode.
- Halts on restriction, CAPTCHA or verification screens, when offline, or when the grid cannot be restored.
- Popup, settings page, history page, local SVG logo and icon set, PNG extension icons.
- Local mock saved-posts page and a 14-test suite (`npm test`).

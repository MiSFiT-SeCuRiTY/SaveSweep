# Changelog

## 1.0.3
- Fix: some saved posts briefly show "Save" before settling to "Remove" (observed 510-650 ms). The engine now waits up to 4 s before treating a post as already unsaved.
- Fix: posts in collections trigger a "Remove from saved and collections?" confirmation. The dialog is now detected and confirmed once (English UI). STOP cancels it. Removing also removes the post from its collection(s).
- Fix: RETRY now also re-checks posts marked as skipped.
- Tests: 5 new cases (20 total, `npm test`).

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

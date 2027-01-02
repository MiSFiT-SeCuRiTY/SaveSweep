/* SaveSweep shared constants and helpers. Loaded first in every context. */
(function (G) {
  'use strict';
  const SS = (G.SaveSweep = G.SaveSweep || {});

  SS.NAME = 'SaveSweep';
  SS.VERSION = '1.0.3';
  SS.DEVELOPER = 'MiSFiT-SeCuRiTY';
  SS.GITHUB_URL = 'https://github.com/MiSFiT-SeCuRiTY';

  SS.DEFAULT_SETTINGS = {
    delayPreset: 'normal', // slow | normal | fast | custom
    customMin: 3,
    customMax: 5,
    batchSize: 25,
    selectionMode: 'all', // all: new posts start selected; manual: start unselected
    confirmBulk: true,
    notifications: true,
    theme: 'dark',
    maxHistory: 100
  };

  SS.DELAY_PRESETS = { slow: [5, 8], normal: [3, 5], fast: [2, 3] };

  SS.STATUS = {
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
    STOPPED: 'stopped',
    COMPLETED: 'completed',
    HALTED: 'halted',
    INTERRUPTED: 'interrupted'
  };
  SS.isActive = (s) => s === 'running' || s === 'paused';

  /* Timeouts (ms). Tests shorten these. */
  SS.timeouts = { open: 8000, verify: 5000, close: 3000, settleSave: 4000 };

  SS.getDelayRange = function (settings) {
    const s = Object.assign({}, SS.DEFAULT_SETTINGS, settings || {});
    let range = s.delayPreset === 'custom' ? [Number(s.customMin), Number(s.customMax)] : SS.DELAY_PRESETS[s.delayPreset];
    if (!range) range = SS.DELAY_PRESETS.normal;
    let [a, b] = range;
    if (!isFinite(a) || a < 0) a = 0;
    if (!isFinite(b) || b < a) b = a;
    return [a, b];
  };
  SS.randomDelayMs = function (settings) {
    const [a, b] = SS.getDelayRange(settings);
    return Math.round((a + Math.random() * (b - a)) * 1000);
  };

  /** One realistic click (pointer/mouse down, up, click). Dispatches exactly one 'click' event. */
  SS.clickElement = function (el) {
    const opts = { bubbles: true, cancelable: true, composed: true, view: G, button: 0 };
    try { if (typeof PointerEvent === 'function') el.dispatchEvent(new PointerEvent('pointerdown', opts)); } catch (e) { /* ignore */ }
    el.dispatchEvent(new MouseEvent('mousedown', opts));
    try { if (typeof PointerEvent === 'function') el.dispatchEvent(new PointerEvent('pointerup', opts)); } catch (e) { /* ignore */ }
    el.dispatchEvent(new MouseEvent('mouseup', opts));
    el.dispatchEvent(new MouseEvent('click', opts));
  };

  SS.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  SS.waitFor = async function (fn, timeout, interval) {
    const step = interval || 100;
    const end = Date.now() + timeout;
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() >= end) return null;
      await SS.sleep(step);
    }
  };

  SS.formatDuration = function (ms) {
    if (ms === null || ms === undefined || !isFinite(ms)) return '—';
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${String(s).padStart(2, '0')}s`;
    return `${s}s`;
  };

  /* UI helpers (extension pages only). Icons are local SVG files used as CSS masks. */
  SS.applyTheme = function (theme) {
    if (G.document) document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
  };
  SS.hydrateIcons = function (root) {
    (root || document).querySelectorAll('[data-i]').forEach((el) => {
      const url = `url("../assets/icons/${el.dataset.i}.svg")`;
      el.style.setProperty('-webkit-mask-image', url);
      el.style.setProperty('mask-image', url);
    });
  };
})(globalThis);

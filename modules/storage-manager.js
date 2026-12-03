/* chrome.storage.local wrapper: settings, session, history. No credentials are ever stored. */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  const area = () => chrome.storage.local;
  const clamp = (n, lo, hi, d) => (isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d);

  SS.storage = {
    async get(key, fallback) {
      const r = await area().get(key);
      return r && r[key] !== undefined ? r[key] : fallback;
    },
    async set(key, value) {
      await area().set({ [key]: value });
    },
    async getSettings() {
      return Object.assign({}, SS.DEFAULT_SETTINGS, await SS.storage.get('settings', {}));
    },
    async saveSettings(patch) {
      const s = Object.assign(await SS.storage.getSettings(), patch);
      s.batchSize = clamp(Number(s.batchSize), 1, 500, SS.DEFAULT_SETTINGS.batchSize);
      s.customMin = Math.max(0, Number(s.customMin) || 0);
      s.customMax = Math.max(s.customMin, Number(s.customMax) || s.customMin);
      await SS.storage.set('settings', s);
      return s;
    },
    async resetSettings() {
      await SS.storage.set('settings', Object.assign({}, SS.DEFAULT_SETTINGS));
    },
    getSession: () => SS.storage.get('session', null),
    setSession: (s) => SS.storage.set('session', s),
    async getHistory() {
      return SS.storage.get('history', []);
    },
    async addHistory(entry) {
      const history = await SS.storage.getHistory();
      history.unshift(entry);
      const { maxHistory } = await SS.storage.getSettings();
      await SS.storage.set('history', history.slice(0, maxHistory));
    },
    clearHistory: () => SS.storage.set('history', [])
  };
})(globalThis);

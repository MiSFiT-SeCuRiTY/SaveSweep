/* Minimal in-memory stand-in for the chrome.* APIs so the extension modules run on the mock page. */
(function (G) {
  'use strict';
  const store = {};
  const sent = [];
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  G.chrome = {
    storage: { local: {
      async get(keys) {
        const out = {};
        [].concat(keys).forEach((k) => { if (k in store) out[k] = clone(store[k]); });
        return out;
      },
      async set(obj) { Object.keys(obj).forEach((k) => { store[k] = clone(obj[k]); }); }
    } },
    runtime: {
      sendMessage(m) { sent.push(m); return Promise.resolve({ ok: true }); },
      onMessage: { addListener() {} }
    }
  };
  G.__chromeShim = { store, sent };
})(window);

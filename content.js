/* SaveSweep content script: wires detection, engine and the popup message API. */
(async function (G) {
  'use strict';
  const SS = G.SaveSweep;
  if (SS.contentLoaded) return;
  SS.contentLoaded = true;

  const send = (msg) => { try { Promise.resolve(chrome.runtime.sendMessage(msg)).catch(() => {}); } catch (e) { /* ignore */ } };
  const withText = (r) => (r && r.error ? Object.assign({ errorText: SS.describe(r.error) }, r) : r);

  SS.content = {
    /** A previous run left in running/paused state with a stale heartbeat means the page was reloaded or closed. */
    async recover() {
      const s = SS.session.get();
      if (SS.isActive(s.status) && s.owner !== SS.session.instanceId && Date.now() - s.heartbeat > 6000) {
        const entry = SS.session.finish('interrupted', SS.describe('INTERRUPTED'));
        send({ type: 'SESSION_ENDED', entry });
        send({ type: 'NOTIFY', kind: 'interrupted', text: SS.describe('INTERRUPTED') });
        return true;
      }
      return false;
    },
    status() {
      const session = SS.session.get();
      let loggedIn = SS.detector.isLoggedIn();
      if (loggedIn === null && SS.savedPosts.detectedCount() > 0) loggedIn = true;
      return {
        ok: true, version: SS.VERSION,
        page: {
          loggedIn, username: SS.detector.getUsername(),
          onSaved: SS.detector.isSavedPage() || SS.isActive(session.status),
          detected: SS.savedPosts.detectedCount(), selected: SS.savedPosts.selectedCount()
        },
        progress: SS.progress.snapshot()
      };
    },
    async handle(msg) {
      switch (msg && msg.type) {
        case 'GET_STATUS': SS.savedPosts.scan(); return SS.content.status();
        case 'START': return withText(await SS.engine.start());
        case 'RETRY': return withText(await SS.engine.retry());
        case 'PAUSE': return { ok: SS.engine.pause() };
        case 'RESUME': return { ok: SS.engine.resume() };
        case 'STOP': return { ok: SS.engine.stop() };
        case 'RESET': return { ok: SS.session.reset() };
        case 'SELECT_ALL': SS.savedPosts.selectAll(); return { ok: true };
        case 'DESELECT_ALL': SS.savedPosts.deselectAll(); return { ok: true };
        case 'LOAD_MORE':
          window.scrollTo(0, document.body.scrollHeight);
          await SS.sleep(1500);
          return { ok: true, added: SS.savedPosts.scan() };
        case 'NAVIGATE_SAVED': return { ok: SS.detector.navigateToSaved() };
        case 'SETTINGS_CHANGED': {
          const s = await SS.storage.getSettings();
          SS.savedPosts.setSelectionMode(s.selectionMode);
          return { ok: true };
        }
        default: return { ok: false, error: 'UNKNOWN_MESSAGE' };
      }
    }
  };

  const settings = await SS.storage.getSettings();
  SS.savedPosts.setSelectionMode(settings.selectionMode);
  await SS.session.load();
  await SS.content.recover();
  SS.savedPosts.start();

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.target === 'background') return false;
    SS.content.handle(msg).then(sendResponse, (e) => sendResponse({ ok: false, errorText: String(e && e.message || e) }));
    return true;
  });

  window.addEventListener('pagehide', () => {
    const s = SS.session.get();
    if (SS.isActive(s.status) && s.owner === SS.session.instanceId) {
      SS.engine.stop();
      const entry = SS.session.finish('interrupted', SS.describe('INTERRUPTED'));
      send({ type: 'SESSION_ENDED', entry });
    }
  });
})(globalThis);

/*
 * Unsave engine. Principles:
 *  - act only when the correct post AND its bookmark control are positively identified
 *  - count "success" only after the control is observed to flip to the unsaved state
 *  - once STOP is requested, no further unsave click is started
 *  - halt on restriction / verification screens, offline, or when the grid cannot be restored
 */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  let ctl = null;
  let runPromise = Promise.resolve();
  let heartbeatTimer = null;

  function send(msg) {
    try { Promise.resolve(chrome.runtime.sendMessage(msg)).catch(() => {}); } catch (e) { /* background unavailable */ }
  }
  const notify = (kind, text) => send({ type: 'NOTIFY', kind, text });

  async function gate() {
    while (ctl.paused && !ctl.stopped) await new Promise((r) => { ctl.resumeWake = r; });
    return !ctl.stopped;
  }
  function sleepAbortable(ms) {
    return new Promise((resolve) => {
      const t = setTimeout(done, ms);
      function done() { clearTimeout(t); ctl.wake = null; resolve(); }
      ctl.wake = done;
    });
  }

  function findCloseButton() {
    const scope = document.querySelector('[role="dialog"]') || document;
    for (const label of SS.selectors.closeLabels) {
      const svg = scope.querySelector(`svg[aria-label="${label}"]`) || document.querySelector(`svg[aria-label="${label}"]`);
      const btn = svg && svg.closest('button, [role="button"]');
      if (btn) return btn;
    }
    return null;
  }

  /** The "also removes it from your collections" dialog: { yes, no } buttons, or null. Both the text and the exact button label must match. */
  function findCollectionConfirm() {
    const S = SS.selectors, txt = (e) => (e.textContent || '').trim();
    for (const yes of document.querySelectorAll('button, [role="button"]')) {
      if (!S.confirmLabels.includes(txt(yes))) continue;
      let box = yes.parentElement;
      for (let i = 0; box && box !== document.body && i < 8; i++, box = box.parentElement) {
        const t = txt(box);
        if (t.length > 400) break;
        if (!S.confirmText.test(t)) continue;
        return { yes, no: [...box.querySelectorAll('button, [role="button"]')].find((b) => S.cancelLabels.includes(txt(b))) || null };
      }
    }
    return null;
  }

  async function closePost(id) {
    const isOpen = () => SS.detector.currentPostId() === id;
    if (!isOpen()) return true;
    const btn = findCloseButton();
    if (btn) { btn.click(); if (await SS.waitFor(() => !isOpen(), SS.timeouts.close, 60)) return true; }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    if (await SS.waitFor(() => !isOpen(), SS.timeouts.close, 60)) return true;
    history.back();
    return !!(await SS.waitFor(() => !isOpen(), SS.timeouts.close, 60));
  }

  /** Processes one post. Returns { result, note, halt?, aborted? } */
  async function processOne(entry) {
    const id = entry.id;
    const anchor = SS.savedPosts.resolveAnchor(entry);
    if (!anchor) return { result: 'failed', note: 'POST_GONE', diag: SS.detector.diagnose() };

    SS.session.setOperation(`Opening post ${id}`);
    try { anchor.scrollIntoView({ block: 'center' }); await SS.sleep(150); } catch (e) { /* not available */ }
    SS.clickElement(anchor);
    const opened = await SS.waitFor(() => {
      if (SS.detector.detectRestriction()) return { restricted: true };
      if (SS.detector.currentPostId() !== id) return null;
      const state = SS.savedPosts.readSaveState();
      return state ? { state } : null;
    }, SS.timeouts.open, 60);

    if (opened && opened.restricted) {
      await closePost(SS.detector.currentPostId() || id);
      return { result: 'failed', note: 'RESTRICTED', halt: SS.detector.detectRestriction() || SS.describe('RESTRICTED') };
    }
    if (!opened) {
      const diag = SS.detector.diagnose();
      const restriction = SS.detector.detectRestriction();
      const current = SS.detector.currentPostId();
      const closed = current ? await closePost(current) : true;
      const note = current && current !== id ? 'WRONG_POST' : 'CONTROL_NOT_FOUND';
      if (restriction) return { result: 'failed', note: 'RESTRICTED', halt: restriction };
      return { result: 'failed', note, diag, halt: closed ? null : SS.describe('CLOSE_FAILED') };
    }

    let state = opened.state;
    if (!state.saved) {
      // Instagram first draws some saved posts with the "Save" label and corrects it to "Remove" about half a second later.
      // Believe "not saved" only if it stays that way.
      SS.session.setOperation(`Checking post ${id}`);
      state = (await SS.waitFor(() => {
        if (SS.detector.currentPostId() !== id) return null;
        const s = SS.savedPosts.readSaveState();
        return s && s.saved ? s : null;
      }, SS.timeouts.settle, 60)) || state;
    }
    let result, note = '', halt = null, diag = '';
    if (!state.saved) {
      // Control already shows the unsaved state. Only count as success if this extension clicked it earlier.
      result = entry.clicked ? 'success' : 'skipped';
      note = entry.clicked ? '' : 'ALREADY_UNSAVED';
    } else {
      if (!(await gate())) { await closePost(id); return { aborted: true }; }
      SS.session.setOperation(`Unsaving post ${id}`);
      entry.clicked = true;
      SS.clickElement(state.button);
      const isUnsaved = () => { const s = SS.savedPosts.readSaveState(); return s && !s.saved ? s : null; };
      let verified = await SS.waitFor(() => isUnsaved() || findCollectionConfirm(), SS.timeouts.verify, 60);
      if (verified && verified.yes) {
        // The post is in a collection: confirm once, unless STOP was pressed meanwhile.
        if (!(await gate())) {
          const c = findCollectionConfirm();
          if (c && c.no) { SS.clickElement(c.no); await SS.sleep(200); }
          entry.clicked = false;
          await closePost(id);
          return { aborted: true };
        }
        const c = findCollectionConfirm();
        if (c) SS.clickElement(c.yes);
        verified = await SS.waitFor(isUnsaved, SS.timeouts.verify, 60);
      }
      if (verified) {
        result = 'success';
      } else {
        const s = SS.savedPosts.readSaveState();
        halt = SS.detector.detectRestriction();
        result = s && s.saved ? 'failed' : 'uncertain';
        note = s && s.saved ? 'NO_CHANGE' : 'UNVERIFIED';
        diag = SS.detector.diagnose();
      }
    }
    const closed = await closePost(id);
    if (!closed && !halt) halt = SS.describe('CLOSE_FAILED');
    return { result, note, halt, diag };
  }

  async function run(target, settings, retry) {
    const S = SS.session;
    const tried = new Set();
    S.begin(target, settings.batchSize);
    S.get().lastFailure = '';
    S.get().avgDelayMs = Math.round(SS.getDelayRange(settings).reduce((a, b) => a + b, 0) / 2 * 1000);
    heartbeatTimer = setInterval(() => S.heartbeat(), 2000);
    notify('started', `Processing up to ${target} saved post(s).`);
    let status = 'completed', note = '', done = 0, stalls = 0;
    try {
      while (done < target) {
        if (!(await gate())) { status = 'stopped'; break; }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) { status = 'halted'; note = SS.describe('NETWORK'); break; }
        const restriction = SS.detector.detectRestriction();
        if (restriction) { status = 'halted'; note = restriction; break; }

        const entry = SS.batch.nextEntry(retry, tried);
        if (!entry) {
          // Remaining posts are not rendered (Instagram removes off-screen tiles). Scroll to find them.
          if (stalls >= 8) {
            status = done ? 'completed' : 'halted';
            note = 'Remaining selected posts are not on screen. Scroll to them (or press Load more) and press START again.';
            break;
          }
          stalls++;
          S.setOperation('Scrolling to find posts');
          try { stalls === 4 ? window.scrollTo(0, 0) : window.scrollBy(0, Math.round(window.innerHeight * 0.8)); } catch (e) { /* no layout */ }
          await sleepAbortable(700);
          SS.savedPosts.scan();
          if (ctl.stopped) { status = 'stopped'; break; }
          continue;
        }
        stalls = 0;
        tried.add(entry.id);
        const t0 = Date.now();
        const r = await processOne(entry);
        if (r.aborted) { status = 'stopped'; break; }
        S.record(entry.id, r.result, r.note || '', Date.now() - t0);
        if (r.diag) S.get().lastFailure = `${SS.describe(r.note)} Post ${entry.id}. ${r.diag}`;
        done++;
        SS.savedPosts.refreshMarks();
        if (r.halt) { status = 'halted'; note = r.halt; break; }
        if (ctl.stopped) { status = 'stopped'; break; }

        if (done < target) {
          S.setOperation('Waiting before next post');
          await sleepAbortable(SS.randomDelayMs(settings));
          if (ctl.stopped) { status = 'stopped'; break; }
        }
      }
    } catch (err) {
      status = 'halted';
      note = `Unexpected error: ${err && err.message ? err.message : err}`;
    }
    clearInterval(heartbeatTimer);
    ctl.running = false;
    const entry = S.finish(status, note);
    send({ type: 'SESSION_ENDED', entry });
    const kind = status === 'halted' ? (/restrict|verif|captcha/i.test(note) ? 'restricted' : 'error') : status;
    notify(kind, status === 'completed'
      ? `Done: ${entry.success} unsaved, ${entry.failed} failed, ${entry.skipped} already unsaved.`
      : note || `Processing ${status}. ${entry.success} unsaved so far.`);
    SS.savedPosts.refreshMarks();
  }

  SS.engine = {
    async start(opts) {
      opts = opts || {};
      const s = SS.session.get();
      if (ctl && ctl.running) return { ok: false, error: 'ALREADY_RUNNING' };
      if (SS.isActive(s.status) && s.owner !== SS.session.instanceId && Date.now() - s.heartbeat < 6000) return { ok: false, error: 'OTHER_TAB_ACTIVE' };
      if (SS.detector.isLoggedIn() === false) return { ok: false, error: 'NOT_LOGGED_IN' };
      if (!SS.detector.isSavedPage()) return { ok: false, error: 'NOT_SAVED_PAGE' };
      SS.savedPosts.scan();
      if (!SS.savedPosts.detectedCount()) return { ok: false, error: 'NO_POSTS' };
      const restriction = SS.detector.detectRestriction();
      if (restriction) return { ok: false, error: 'RESTRICTED' };
      const settings = Object.assign(await SS.storage.getSettings(), opts.settings || {});
      const pending = SS.batch.pendingCount(!!opts.retry);
      if (!pending) return { ok: false, error: 'NOTHING_SELECTED' };
      const target = Math.min(settings.batchSize, pending);
      ctl = { running: true, paused: false, stopped: false, wake: null, resumeWake: null };
      runPromise = run(target, settings, !!opts.retry);
      return { ok: true, queued: target };
    },
    retry(opts) { return SS.engine.start(Object.assign({}, opts, { retry: true })); },
    pause() {
      if (!ctl || !ctl.running || ctl.paused) return false;
      ctl.paused = true;
      SS.session.setStatus('paused');
      SS.session.setOperation('Paused');
      notify('paused', 'Processing paused.');
      return true;
    },
    resume() {
      if (!ctl || !ctl.running || !ctl.paused) return false;
      ctl.paused = false;
      SS.session.setStatus('running');
      SS.session.setOperation('Resuming');
      if (ctl.resumeWake) ctl.resumeWake();
      notify('resumed', 'Processing resumed.');
      return true;
    },
    /** Immediate stop: no new unsave action will start. An action already clicked is still verified. */
    stop() {
      if (!ctl || !ctl.running) return false;
      ctl.stopped = true;
      ctl.paused = false;
      SS.session.setOperation('Stopping');
      if (ctl.resumeWake) ctl.resumeWake();
      if (ctl.wake) ctl.wake();
      return true;
    },
    isRunning: () => !!(ctl && ctl.running),
    whenDone: () => runPromise
  };
})(globalThis);

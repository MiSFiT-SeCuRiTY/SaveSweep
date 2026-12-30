/* In-page test suite for SaveSweep against the mock saved page. Run via the "Run tests" button or `npm test`. */
(function (G) {
  'use strict';
  const SS = G.SaveSweep, M = G.MockSaved;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const eq = (a, b, msg) => { if (a !== b) throw new Error(`${msg || 'expected equal'}: got ${a}, expected ${b}`); };
  const ok = (v, msg) => { if (!v) throw new Error(msg || 'assertion failed'); };
  const fast = (extra) => ({ settings: Object.assign({ delayPreset: 'custom', customMin: 0.02, customMax: 0.04, batchSize: 10 }, extra || {}) });

  async function fresh(count) {
    if (SS.engine.isRunning()) { SS.engine.stop(); await SS.engine.whenDone(); }
    SS.timeouts.open = 500; SS.timeouts.settle = 350; SS.timeouts.verify = 400; SS.timeouts.close = 400;
    SS.savedPosts.setSelectionMode('all');
    M.config.autoLoad = false;
    M.reset(count);
    SS.savedPosts.clear();
    SS.session.get().status = 'idle';
    SS.session.reset();
    G.__chromeShim.sent.length = 0;
    SS.savedPosts.scan();
  }
  const until = async (fn, ms) => { const end = Date.now() + (ms || 5000); while (!fn()) { if (Date.now() > end) throw new Error('timeout waiting for condition'); await sleep(20); } };

  const tests = [
    ['detects posts, ignores duplicates and links without a post id', async () => {
      await fresh();
      eq(SS.savedPosts.detectedCount(), 30, 'detected');
      eq(SS.savedPosts.selectedCount(), 30, 'selected (all mode)');
      ok(document.querySelectorAll('.savesweep-check').length >= 30, 'checkbox overlays');
    }],
    ['select all / deselect all / manual toggle / manual mode', async () => {
      await fresh();
      SS.savedPosts.deselectAll(); eq(SS.savedPosts.selectedCount(), 0);
      SS.savedPosts.toggle('MOCK0001'); eq(SS.savedPosts.selectedCount(), 1);
      SS.savedPosts.toggle('MOCK0001'); eq(SS.savedPosts.selectedCount(), 0);
      SS.savedPosts.selectAll(); SS.savedPosts.selectAll(); eq(SS.savedPosts.selectedCount(), 30, 'no duplicate selections');
      SS.savedPosts.setSelectionMode('manual'); SS.savedPosts.clear(); SS.savedPosts.scan();
      eq(SS.savedPosts.selectedCount(), 0, 'manual mode starts unselected');
    }],
    ['individual unsave is verified', async () => {
      await fresh(); SS.savedPosts.deselectAll(); SS.savedPosts.toggle('MOCK0000');
      const r = await SS.engine.start(fast()); ok(r.ok, 'start'); await SS.engine.whenDone();
      eq(SS.session.counts().success, 1); eq(M.isSaved('MOCK0000'), false); eq(M.totalUnsaveClicks(), 1);
      eq(SS.session.get().status, 'completed');
    }],
    ['bulk unsave: only verified removals count as success', async () => {
      await fresh(); await SS.engine.start(fast()); await SS.engine.whenDone();
      const c = SS.session.counts();
      eq(c.success, 7, 'success'); eq(c.failed, 2, 'failed (no button + no change)'); eq(c.skipped, 1, 'already unsaved');
      const p = SS.session.get().processed;
      Object.keys(p).forEach((id) => {
        if (p[id] === 'success') eq(M.isSaved(id), false, `${id} should really be unsaved`);
        if (p[id] === 'failed') eq(M.isSaved(id), true, `${id} should still be saved`);
      });
      eq(p.MOCK0006, 'skipped', 'pre-unsaved post is never counted as success');
    }],
    ['no post processed twice across runs', async () => {
      await fresh(); await SS.engine.start(fast()); await SS.engine.whenDone();
      await SS.engine.start(fast()); await SS.engine.whenDone();
      eq(Object.keys(SS.session.get().processed).length, 20, 'processed unique posts');
      M.ids().forEach((id) => ok(M.unsaveClicks(id) <= 1, `${id} clicked more than once`));
    }],
    ['pause blocks new actions, resume continues', async () => {
      await fresh(); await SS.engine.start(fast({ batchSize: 6, customMin: 0.15, customMax: 0.15 }));
      await until(() => SS.session.get().runDone >= 1);
      ok(SS.engine.pause(), 'pause'); await sleep(450);
      const base = M.totalUnsaveClicks(); await sleep(600);
      eq(M.totalUnsaveClicks(), base, 'no clicks while paused'); eq(SS.session.get().status, 'paused');
      ok(SS.engine.resume(), 'resume'); await SS.engine.whenDone();
      eq(SS.session.get().runDone, 6); eq(SS.session.get().status, 'completed');
    }],
    ['stop prevents any further unsave', async () => {
      await fresh(); await SS.engine.start(fast({ batchSize: 15, customMin: 0.3, customMax: 0.3 }));
      await until(() => SS.session.get().runDone >= 2);
      ok(SS.engine.stop(), 'stop'); await SS.engine.whenDone();
      const base = M.totalUnsaveClicks(); await sleep(700);
      eq(M.totalUnsaveClicks(), base, 'no clicks after stop'); eq(SS.session.get().status, 'stopped');
      ok(SS.session.get().runDone < 15, 'did not finish batch');
    }],
    ['retry re-attempts only failed posts', async () => {
      await fresh(); await SS.engine.start(fast()); await SS.engine.whenDone();
      eq(SS.session.counts().failed, 2);
      M.setKind('MOCK0009', 'ok');
      const r = await SS.engine.retry(fast()); ok(r.ok, 'retry start'); await SS.engine.whenDone();
      const c = SS.session.counts();
      eq(c.success, 8, 'one more verified success'); eq(c.failed, 1, 'permanently broken post still failed');
      eq(M.isSaved('MOCK0009'), false);
    }],
    ['progress numbers are exact', async () => {
      await fresh(); await SS.engine.start(fast());
      await until(() => SS.session.get().runDone >= 3);
      const mid = SS.progress.snapshot();
      eq(mid.percent, Math.round((mid.runDone / mid.target) * 100), 'mid-run percent');
      await SS.engine.whenDone();
      const s = SS.progress.snapshot();
      eq(s.percent, 100); eq(s.runDone, 10); eq(s.success + s.failed + s.skipped + s.uncertain, 10); eq(s.remaining, 20); eq(s.detected, 30);
    }],
    ['session persists to storage and history entry is emitted', async () => {
      await fresh(); await SS.engine.start(fast()); await SS.engine.whenDone(); await SS.session.flush();
      const stored = G.__chromeShim.store.session;
      eq(JSON.stringify(stored.processed), JSON.stringify(SS.session.get().processed));
      const ended = G.__chromeShim.sent.find((m) => m.type === 'SESSION_ENDED');
      ok(ended && ended.entry.success === 7 && ended.entry.failed === 2, 'history entry');
      await SS.session.load(); eq(SS.session.counts().success, 7, 'reload from storage');
    }],
    ['restriction screen halts processing immediately', async () => {
      await fresh(); await SS.engine.start(fast({ batchSize: 12, customMin: 0.1, customMax: 0.1 }));
      await until(() => SS.session.get().runDone >= 2);
      M.setRestriction(true); await SS.engine.whenDone();
      eq(SS.session.get().status, 'halted'); ok(/restrict/i.test(SS.session.get().message), 'message');
      const base = M.totalUnsaveClicks(); await sleep(400);
      eq(M.totalUnsaveClicks(), base, 'no clicks after halt');
      ok(Object.keys(SS.session.get().processed).length < 12);
      M.setRestriction(false); document.getElementById('dlg') && document.getElementById('dlg').remove();
    }],
    ['reload recovery marks stale active run as interrupted', async () => {
      await fresh();
      Object.assign(SS.session.get(), { status: 'running', owner: 'old-instance', heartbeat: Date.now() - 60000 });
      eq(await SS.content.recover(), true); eq(SS.session.get().status, 'interrupted');
      Object.assign(SS.session.get(), { status: 'running', owner: 'other-tab', heartbeat: Date.now() });
      eq(await SS.content.recover(), false, 'fresh heartbeat is left alone');
      SS.session.get().status = 'idle';
    }],
    ['dynamically loaded posts are detected', async () => {
      await fresh(); M.loadMore(); await sleep(700);
      eq(SS.savedPosts.detectedCount(), 40);
    }],
    ['virtualised grid: off-screen tiles are skipped, never failed', async () => {
      await fresh();
      for (let i = 0; i < 5; i++) { const id = 'MOCK000' + i; document.querySelectorAll(`a.tile[href*="${id}"]`).forEach((a) => a.remove()); }
      await SS.engine.start(fast({ batchSize: 3 })); await SS.engine.whenDone();
      const p = SS.session.get().processed;
      eq(Object.keys(p).join(','), 'MOCK0005,MOCK0006,MOCK0007', 'only on-screen posts processed');
      eq(SS.session.counts().failed, 0, 'nothing failed as POST_GONE');
    }],
    ['post in a collection: confirms once and verifies', async () => {
      await fresh(); SS.savedPosts.deselectAll();
      M.setKind('MOCK0001', 'collection'); SS.savedPosts.toggle('MOCK0001'); SS.savedPosts.toggle('MOCK0002');
      await SS.engine.start(fast()); await SS.engine.whenDone();
      eq(SS.session.counts().success, 2); eq(M.isSaved('MOCK0001'), false); eq(M.confirms('MOCK0001'), 1); eq(M.confirms('MOCK0002'), 0);
      ok(!document.getElementById('cnf'), 'dialog closed');
    }],
    ['post in a collection: STOP while paused on the dialog cancels', async () => {
      await fresh(); SS.savedPosts.deselectAll();
      M.setKind('MOCK0001', 'collection'); SS.savedPosts.toggle('MOCK0001');
      await SS.engine.start(fast()); await until(() => M.unsaveClicks('MOCK0001') === 1); SS.engine.pause();
      await sleep(250); SS.engine.stop(); await SS.engine.whenDone();
      eq(M.isSaved('MOCK0001'), true); eq(M.confirms('MOCK0001'), 0); ok(!document.getElementById('cnf'), 'dialog cancelled');
    }],
    ['retry finishes a post that failed before', async () => {
      await fresh(); SS.savedPosts.deselectAll();
      M.setKind('MOCK0001', 'nochange'); SS.savedPosts.toggle('MOCK0001');
      await SS.engine.start(fast()); await SS.engine.whenDone(); eq(SS.session.counts().failed, 1);
      M.setKind('MOCK0001', 'collection');
      await SS.engine.retry(fast()); await SS.engine.whenDone();
      eq(SS.session.counts().success, 1); eq(M.confirms('MOCK0001'), 1);
    }],
    ['post drawn as "Save" first, "Remove" later, is unsaved, not skipped', async () => {
      await fresh(); SS.savedPosts.deselectAll();
      M.setKind('MOCK0001', 'late'); SS.savedPosts.toggle('MOCK0001'); SS.savedPosts.toggle('MOCK0006');
      await SS.engine.start(fast()); await SS.engine.whenDone();
      const p = SS.session.get().processed;
      eq(p.MOCK0001, 'success'); eq(M.isSaved('MOCK0001'), false); eq(M.unsaveClicks('MOCK0001'), 1);
      eq(p.MOCK0006, 'skipped'); eq(M.unsaveClicks('MOCK0006'), 0, 'really unsaved post is never clicked');
    }],
    ['retry re-checks posts skipped earlier', async () => {
      await fresh(); SS.savedPosts.deselectAll();
      M.setKind('MOCK0001', 'late'); SS.session.get().processed.MOCK0001 = 'skipped';
      await SS.engine.retry(fast()); await SS.engine.whenDone();
      eq(SS.session.counts().success, 1); eq(M.isSaved('MOCK0001'), false);
    }],
    ['guards: double start, nothing selected, reset', async () => {
      await fresh(); SS.savedPosts.deselectAll();
      eq((await SS.engine.start(fast())).error, 'NOTHING_SELECTED');
      SS.savedPosts.selectAll();
      const a = await SS.engine.start(fast({ batchSize: 3 })); const b = await SS.engine.start(fast());
      ok(a.ok); eq(b.error, 'ALREADY_RUNNING'); eq(SS.session.reset(), false, 'reset refused while running');
      await SS.engine.whenDone(); eq(SS.session.reset(), true); eq(SS.session.counts().success, 0);
    }]
  ];

  G.SaveSweepTests = {
    async run(log) {
      const out = [];
      for (const [name, fn] of tests) {
        try { await fn(); out.push({ name, ok: true }); } catch (e) { out.push({ name, ok: false, error: e.message }); }
        if (log) log(out[out.length - 1]);
      }
      return out;
    }
  };
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('b-tests'), box = document.getElementById('log');
    if (btn) btn.onclick = async () => {
      box.textContent = '';
      const res = await G.SaveSweepTests.run((r) => { box.textContent += `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.error ? ' - ' + r.error : ''}\n`; });
      box.textContent += `\n${res.filter((r) => r.ok).length}/${res.length} passed`;
    };
  });
})(window);

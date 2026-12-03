/* Session state: per-post results, run statistics, persistence. Counters are derived from results, never faked. */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  const blank = () => ({
    runId: null, status: 'idle', startedAt: null, endedAt: null, pausedAt: null, pausedMs: 0,
    target: 0, runDone: 0, batchSize: 0, operation: 'Idle', message: '',
    processed: {}, notes: {}, durations: [], run: { success: 0, failed: 0, skipped: 0, uncertain: 0 },
    owner: null, heartbeat: 0, avgDelayMs: 0, lastFailure: ''
  });
  let session = blank();
  let timer = null;

  function persist() {
    clearTimeout(timer);
    timer = setTimeout(() => SS.session.flush(), 200);
  }

  SS.session = {
    instanceId: Math.random().toString(36).slice(2),
    async load() {
      const stored = await SS.storage.getSession();
      session = Object.assign(blank(), stored || {});
      return session;
    },
    get: () => session,
    async flush() {
      clearTimeout(timer);
      try { await SS.storage.setSession(session); } catch (e) { /* storage unavailable: non-fatal */ }
    },
    counts() {
      const c = { success: 0, failed: 0, skipped: 0, uncertain: 0 };
      Object.values(session.processed).forEach((s) => { if (c[s] !== undefined) c[s]++; });
      return c;
    },
    begin(target, batchSize) {
      Object.assign(session, {
        runId: Date.now(), status: 'running', startedAt: Date.now(), endedAt: null, pausedAt: null, pausedMs: 0,
        target, runDone: 0, batchSize, operation: 'Starting', message: '', durations: [],
        run: { success: 0, failed: 0, skipped: 0, uncertain: 0 }, owner: SS.session.instanceId, heartbeat: Date.now()
      });
      persist();
    },
    heartbeat() { session.heartbeat = Date.now(); persist(); },
    setOperation(text) { session.operation = text; persist(); },
    setStatus(status, message) {
      const now = Date.now();
      if (status === 'paused' && !session.pausedAt) session.pausedAt = now;
      if (status === 'running' && session.pausedAt) { session.pausedMs += now - session.pausedAt; session.pausedAt = null; }
      session.status = status;
      if (message !== undefined) session.message = message;
      persist();
    },
    record(id, result, note, durationMs) {
      session.processed[id] = result;
      if (note) session.notes[id] = note; else delete session.notes[id];
      session.run[result]++;
      session.runDone++;
      session.durations.push(durationMs);
      if (session.durations.length > 20) session.durations.shift();
      persist();
    },
    elapsed() {
      if (!session.startedAt) return 0;
      const end = session.endedAt || Date.now();
      const paused = session.pausedMs + (session.pausedAt ? Date.now() - session.pausedAt : 0);
      return Math.max(0, end - session.startedAt - paused);
    },
    /** Ends the run and returns a history entry. */
    finish(status, message) {
      if (session.pausedAt) { session.pausedMs += Date.now() - session.pausedAt; session.pausedAt = null; }
      session.endedAt = Date.now();
      session.status = status;
      session.message = message || '';
      session.operation = status === 'completed' ? 'Finished' : status[0].toUpperCase() + status.slice(1);
      const entry = {
        id: session.runId, date: new Date(session.startedAt || Date.now()).toISOString(),
        detected: Math.max(SS.savedPosts.detectedCount(), Object.keys(session.processed).length), success: session.run.success, failed: session.run.failed,
        skipped: session.run.skipped, uncertain: session.run.uncertain,
        durationMs: SS.session.elapsed(), status, note: message || ''
      };
      SS.session.flush();
      return entry;
    },
    /** RESET: clears session statistics and per-post results. Refused while a run is active. */
    reset() {
      if (SS.isActive(session.status)) return false;
      session = blank();
      SS.session.flush();
      if (SS.savedPosts) SS.savedPosts.refreshMarks();
      return true;
    }
  };
})(globalThis);

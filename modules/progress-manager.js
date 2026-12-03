/* Progress snapshot for the UI: counts, percentage, ETA. */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  SS.progress = {
    remaining() {
      const s = SS.session.get();
      return SS.savedPosts.entries().filter((e) => SS.savedPosts.isSelected(e.id) && !s.processed[e.id]).length;
    },
    snapshot() {
      const s = SS.session.get();
      const counts = SS.session.counts();
      const percent = s.target > 0 ? Math.min(100, Math.round((s.runDone / s.target) * 100)) : (s.status === 'completed' ? 100 : 0);
      let etaMs = null;
      if (SS.isActive(s.status) && s.durations.length && s.target > s.runDone) {
        const avg = s.durations.reduce((a, b) => a + b, 0) / s.durations.length;
        etaMs = Math.round((avg + (s.avgDelayMs || 0)) * (s.target - s.runDone));
      }
      return {
        status: s.status, operation: s.operation, message: s.message, lastFailure: s.lastFailure || '',
        target: s.target, runDone: s.runDone, percent, etaMs, elapsedMs: SS.session.elapsed(),
        detected: SS.savedPosts.detectedCount(), selected: SS.savedPosts.selectedCount(),
        success: counts.success, failed: counts.failed, skipped: counts.skipped, uncertain: counts.uncertain,
        remaining: SS.progress.remaining()
      };
    }
  };
})(globalThis);

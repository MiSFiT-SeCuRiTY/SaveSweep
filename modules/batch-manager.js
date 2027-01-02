/* Picks work for a run. Instagram virtualises the grid (off-screen tiles are removed), so only posts whose tile is currently in the DOM can be processed. */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  const wanted = (e, retry, tried) => {
    const st = SS.session.get().processed[e.id];
    if (tried && tried.has(e.id)) return false;
    return retry ? (st === 'failed' || st === 'uncertain' || st === 'skipped') : (SS.savedPosts.isSelected(e.id) && !st);
  };
  SS.batch = {
    /** Number of posts still to do (on screen or not). */
    pendingCount(retry) { return SS.savedPosts.entries().filter((e) => wanted(e, retry)).length; },
    /** Next post to do whose tile is on the page right now, or null. */
    nextEntry(retry, tried) {
      for (const e of SS.savedPosts.entries()) {
        if (wanted(e, retry, tried) && SS.savedPosts.resolveAnchor(e)) return e;
      }
      return null;
    }
  };
})(globalThis);

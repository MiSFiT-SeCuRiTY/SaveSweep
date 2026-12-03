/* Detects saved-post tiles, tracks them in a registry, manages selection and the on-page checkboxes. */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  const registry = new Map(); // shortcode -> { id, href, anchor, clicked }
  const selection = new Set();
  const listeners = [];
  let selectionMode = 'all';
  let observer = null;
  let timer = null;

  const idFromHref = (href) => {
    const m = /\/(?:p|reel|tv)\/([^/?#]+)/.exec(href || '');
    return m ? m[1] : null;
  };
  const inGrid = (a) => !a.closest('[role="dialog"]') && !a.closest('nav, header');
  const emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) { /* ignore listener errors */ } });

  function decorate(anchor, id) {
    let chk = anchor.querySelector(':scope > .savesweep-check');
    if (!chk) {
      chk = document.createElement('span');
      chk.className = 'savesweep-check';
      chk.setAttribute('role', 'checkbox');
      chk.setAttribute('title', 'SaveSweep: include this post');
      chk.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        SS.savedPosts.toggle(chk.dataset.id);
      });
      if (!G.SaveSweep.testMode && getComputedStyle(anchor).position === 'static') anchor.style.position = 'relative';
      anchor.appendChild(chk);
    }
    chk.dataset.id = id;
    anchor.dataset.savesweepId = id;
    paint(chk, id);
  }

  function paint(chk, id) {
    chk.setAttribute('aria-checked', selection.has(id) ? 'true' : 'false');
    const st = SS.session && SS.session.get().processed[id];
    if (st) chk.dataset.state = st; else delete chk.dataset.state;
  }

  SS.savedPosts = {
    setSelectionMode(mode) { selectionMode = mode === 'manual' ? 'manual' : 'all'; },
    onChange(fn) { listeners.push(fn); },

    /** Scan the DOM; register new posts. Returns number of newly detected posts. */
    scan() {
      let added = 0;
      document.querySelectorAll(SS.selectors.postLink).forEach((a) => {
        if (!inGrid(a)) return;
        const id = idFromHref(a.getAttribute('href'));
        if (!id) return;
        let entry = registry.get(id);
        if (!entry) {
          entry = { id, href: a.getAttribute('href'), anchor: a, clicked: false };
          registry.set(id, entry);
          if (selectionMode === 'all') selection.add(id);
          added++;
        } else if (!entry.anchor.isConnected) {
          entry.anchor = a;
        }
        decorate(a, id);
      });
      if (added) emit();
      return added;
    },
    start() {
      if (observer) return;
      const kick = () => { clearTimeout(timer); timer = setTimeout(() => SS.savedPosts.scan(), 250); };
      observer = new MutationObserver(kick);
      observer.observe(document.body, { childList: true, subtree: true });
      SS.savedPosts.scan();
    },
    stop() { if (observer) observer.disconnect(); observer = null; },
    clear() { registry.clear(); selection.clear(); document.querySelectorAll('.savesweep-check').forEach((n) => n.remove()); },

    entries() { return [...registry.values()]; },
    get(id) { return registry.get(id); },
    detectedCount() { return registry.size; },

    isSelected: (id) => selection.has(id),
    selectedCount() { let n = 0; selection.forEach((id) => { if (registry.has(id)) n++; }); return n; },
    toggle(id) {
      if (!registry.has(id)) return;
      if (selection.has(id)) selection.delete(id); else selection.add(id);
      SS.savedPosts.refreshMarks();
      emit();
    },
    selectAll() { registry.forEach((_, id) => selection.add(id)); SS.savedPosts.refreshMarks(); emit(); },
    deselectAll() { selection.clear(); SS.savedPosts.refreshMarks(); emit(); },
    refreshMarks() {
      document.querySelectorAll('.savesweep-check').forEach((chk) => paint(chk, chk.dataset.id));
    },

    /** Find the live grid anchor for a post (React may have replaced it). */
    resolveAnchor(entry) {
      if (entry.anchor && entry.anchor.isConnected && inGrid(entry.anchor)) return entry.anchor;
      for (const a of document.querySelectorAll(SS.selectors.postLink)) {
        if (inGrid(a) && idFromHref(a.getAttribute('href')) === entry.id) { entry.anchor = a; return a; }
      }
      return null;
    },

    /** Reads the bookmark control of the currently open post. null when nothing reliable is found. */
    readSaveState() {
      const lc = (a) => a.map((x) => x.toLowerCase());
      const un = lc(SS.selectors.unsaveLabels), sv = lc(SS.selectors.saveLabels);
      const roots = [document.querySelector('[role="dialog"]'), document].filter(Boolean);
      for (const root of roots) {
        const scope = root.querySelector('article') || root;
        for (const el of [...scope.querySelectorAll('svg'), ...scope.querySelectorAll('[aria-label]')]) {
          const label = SS.detector.labelOf(el).toLowerCase();
          if (!label) continue;
          const saved = un.includes(label);
          if (!saved && !sv.includes(label)) continue;
          const button = el.matches('button, [role="button"]') ? el : el.closest('button, [role="button"]');
          if (button) return { saved, label, button };
        }
      }
      return null;
    },
    idFromHref
  };
})(globalThis);

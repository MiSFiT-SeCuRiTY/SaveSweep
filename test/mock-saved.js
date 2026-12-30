/*
 * Mock Instagram saved-posts page. Mimics the parts SaveSweep depends on: a grid of /p/<code>/ links,
 * a post dialog with a bookmark control (aria-label Remove/Save) and a Close control, plus simulated problems.
 * Post "kinds": ok, nobutton (no bookmark control), already (shows Save), nochange (click has no effect), noimage.
 */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;
  SS.testMode = true;

  const cfg = { renderDelay: 30, unsaveDelay: 40, loadMoreDelay: 200, autoLoad: !/jsdom/i.test(navigator.userAgent) };
  const KINDS = { 3: 'nobutton', 6: 'already', 9: 'nochange', 14: 'noimage' };
  const posts = new Map();
  let restriction = false;
  let nextIndex = 0;
  const grid = () => document.getElementById('grid');
  const idOf = (i) => 'MOCK' + String(i).padStart(4, '0');
  const svg = (label) => `<svg aria-label="${label}" viewBox="0 0 24 24" width="24" height="24"><path d="M5 3h14v18l-7-5-7 5z"/></svg>`;

  function addPost(i) {
    const id = idOf(i), kind = KINDS[i] || 'ok';
    posts.set(id, { id, kind, saved: kind !== 'already', unsaveClicks: 0, opens: 0 });
    const a = document.createElement('a');
    a.className = 'tile';
    a.href = `/mock_user/p/${id}/`;
    a.innerHTML = (kind === 'noimage' ? '' : '<img alt="" width="1" height="1">') + `<span class="cap">${id}</span>`;
    grid().appendChild(a);
    return a;
  }
  function addPosts(n) {
    for (let k = 0; k < n; k++) {
      const a = addPost(nextIndex);
      if (nextIndex === 11) grid().appendChild(a.cloneNode(true)); // duplicate tile for the same post
      if (nextIndex === 12) { const bad = document.createElement('a'); bad.className = 'tile'; bad.href = '/mock_user/p/'; bad.textContent = 'missing id'; grid().appendChild(bad); }
      nextIndex++;
    }
  }

  function closeDialog() {
    const d = document.getElementById('dlg');
    if (d) d.remove();
    if (location.hash) location.hash = '';
  }
  function openPost(id) {
    const post = posts.get(id);
    if (!post) return;
    post.opens++;
    if (restriction) {
      const d = document.createElement('div');
      d.id = 'dlg'; d.setAttribute('role', 'dialog');
      d.innerHTML = '<div><p>Try again later</p><p>We restrict certain activity to protect our community.</p></div>';
      document.body.appendChild(d);
      return;
    }
    location.hash = `#/p/${id}/`;
    setTimeout(() => {
      if (!location.hash.includes(id)) return;
      const d = document.createElement('div');
      d.id = 'dlg'; d.setAttribute('role', 'dialog');
      d.innerHTML = `<article><header>@mock_user · ${id}</header>${post.kind === 'nobutton' ? '' : `<button class="bm">${svg(post.saved && post.kind !== 'late' ? 'Remove' : 'Save')}</button>`}</article><button class="cls">${svg('Close')}</button>`;
      document.body.appendChild(d);
      const bm = d.querySelector('.bm');
      if (post.kind === 'late' && post.saved) setTimeout(() => { bm.querySelector('svg').setAttribute('aria-label', 'Remove'); }, 180); // real Instagram corrects the label late
      if (bm) bm.addEventListener('click', () => {
        post.unsaveClicks++;
        if (post.kind === 'collection' && post.saved) {
          const c = document.createElement('div');
          c.id = 'cnf'; c.setAttribute('role', 'dialog');
          c.innerHTML = '<div><h3>Remove from saved and collections?</h3><p>Info</p></div><button class="y">Remove</button><button class="n">Cancel</button>';
          setTimeout(() => document.body.appendChild(c), 100); // the real dialog also appears a moment later
          c.querySelector('.n').onclick = () => c.remove();
          c.querySelector('.y').onclick = () => { post.confirms = (post.confirms || 0) + 1; c.remove(); setTimeout(() => { post.saved = false; const s = bm.querySelector('svg'); if (s) s.setAttribute('aria-label', post.saved ? 'Remove' : 'Save'); }, cfg.unsaveDelay); };
          return;
        }
        setTimeout(() => {
          if (post.kind === 'nochange') return;
          post.saved = !post.saved;
          const s = bm.querySelector('svg'); if (s) s.setAttribute('aria-label', post.saved ? 'Remove' : 'Save');
        }, cfg.unsaveDelay);
      });
      d.querySelector('.cls').addEventListener('click', closeDialog);
    }, cfg.renderDelay);
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a.tile');
    if (!a || e.target.closest('.savesweep-check')) return;
    e.preventDefault();
    const id = SS.savedPosts.idFromHref(a.getAttribute('href'));
    if (id) openPost(id);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDialog(); });
  window.addEventListener('hashchange', () => { if (!location.hash) { const d = document.getElementById('dlg'); if (d) d.remove(); } });

  const MockSaved = {
    config: cfg,
    reset(count) {
      closeDialog();
      posts.clear(); grid().innerHTML = ''; nextIndex = 0; restriction = false;
      addPosts(count === undefined ? 30 : count);
    },
    loadMore() { setTimeout(() => addPosts(10), cfg.loadMoreDelay); },
    setRestriction(v) { restriction = !!v; },
    setKind(id, kind) { const p = posts.get(id); if (p) p.kind = kind; },
    kindOf: (id) => posts.get(id).kind,
    isSaved: (id) => posts.get(id).saved,
    confirms: (id) => posts.get(id).confirms || 0,
    unsaveClicks: (id) => posts.get(id).unsaveClicks,
    totalUnsaveClicks() { let n = 0; posts.forEach((p) => { n += p.unsaveClicks; }); return n; },
    ids: () => [...posts.keys()]
  };
  G.MockSaved = MockSaved;

  document.addEventListener('DOMContentLoaded', () => {
    MockSaved.reset(30);
    const $ = (id) => document.getElementById(id);
    $('b-more').onclick = () => MockSaved.loadMore();
    $('b-reset').onclick = () => { MockSaved.reset(30); SS.savedPosts.clear(); SS.session.reset(); SS.savedPosts.scan(); };
    $('b-restrict').onclick = () => { restriction = !restriction; $('info').textContent = restriction ? 'restriction ON' : 'restriction off'; };
    setTimeout(() => { if (cfg.autoLoad) MockSaved.loadMore(); }, 2500);
  });
})(window);

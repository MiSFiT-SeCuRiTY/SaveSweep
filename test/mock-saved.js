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
    const cd = document.getElementById('coll-dlg');
    if (cd) cd.remove();
    if (location.hash) location.hash = '';
  }
  function showCollectionDialog(post, bm) {
    const old = document.getElementById('coll-dlg'); if (old) old.remove();
    const cd = document.createElement('div');
    cd.id = 'coll-dlg'; cd.setAttribute('role', 'dialog');
    cd.innerHTML = '<div><p>Remove from saved and collections?</p><p>This will remove it from all collections.</p>'
      + '<button class="coll-cancel">Cancel</button><button class="coll-remove">Remove</button></div>';
    document.body.appendChild(cd);
    cd.querySelector('.coll-cancel').addEventListener('click', () => { cd.remove(); });
    cd.querySelector('.coll-remove').addEventListener('click', () => {
      cd.remove();
      post.saved = false;
      const s = bm.querySelector('svg'); if (s) s.setAttribute('aria-label', 'Save');
    });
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
      const initialLabel = post.kind === 'lateflip' ? 'Save' : (post.saved ? 'Remove' : 'Save');
      d.innerHTML = `<article><header>@mock_user â€¢ ${id}</header>${post.kind === 'nobutton' ? '' : `<button class="bm">${svg(initialLabel)}</button>`}</article><button class="cls">${svg('Close')}</button>`;
      document.body.appendChild(d);
      const bm = d.querySelector('.bm');
      if (bm) bm.addEventListener('click', () => {
        post.unsaveClicks++;
        setTimeout(() => {
          if (post.kind === 'nochange') return;
          if (post.kind === 'collection' && post.saved) { showCollectionDialog(post, bm); return; }
          post.saved = !post.saved;
          const s = bm.querySelector('svg'); if (s) s.setAttribute('aria-label', post.saved ? 'Remove' : 'Save');
        }, cfg.unsaveDelay);
      });
      if (post.kind === 'lateflip' && bm) {
        setTimeout(() => {
          const s = bm.querySelector('svg'); if (s) s.setAttribute('aria-label', 'Remove');
        }, post.lateFlipMs || 600);
      }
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
    setSaved(id, v) { const p = posts.get(id); if (p) p.saved = !!v; },
    setLateFlipMs(id, ms) { const p = posts.get(id); if (p) p.lateFlipMs = ms; },
    kindOf: (id) => posts.get(id).kind,
    isSaved: (id) => posts.get(id).saved,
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


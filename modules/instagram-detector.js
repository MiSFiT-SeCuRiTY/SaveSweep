/*
 * Instagram page detection. All Instagram-specific selectors and labels live in SS.selectors so they
 * can be updated in one place when Instagram changes its markup. Labels are English-UI labels.
 */
(function (G) {
  'use strict';
  const SS = G.SaveSweep;

  SS.selectors = {
    postLink: 'a[href*="/p/"], a[href*="/reel/"], a[href*="/tv/"]',
    saveLabels: ['Save', 'Add to saved'], // aria-label when the post is NOT saved
    unsaveLabels: ['Remove', 'Unsave', 'Remove from saved', 'Saved'], // aria-label when the post IS saved
    closeLabels: ['Close'],
    restrictionPatterns: [
      /try again later/i, /action blocked/i, /we restrict certain activity/i, /confirm (it'?s|it is) you/i,
      /suspicious/i, /unusual activity/i, /temporarily (blocked|restricted)/i, /captcha/i, /verify your (identity|account)/i
    ]
  };

  const RESERVED = ['accounts', 'explore', 'direct', 'p', 'reel', 'reels', 'stories', 'about'];

  /** Accessible label of an element: aria-label, else the text of a child <title>. */
  function labelOf(el) {
    const a = el.getAttribute && el.getAttribute('aria-label');
    if (a) return a.trim();
    const t = el.querySelector && el.querySelector(':scope > title');
    return t ? (t.textContent || '').trim() : '';
  }

  SS.detector = {
    labelOf,
    /** Short description of what is on screen, shown to the user when a post fails. */
    diagnose() {
      const root = document.querySelector('[role="dialog"]') || document;
      const labels = new Set();
      root.querySelectorAll('svg').forEach((s) => { const l = labelOf(s); if (l) labels.add(l); });
      const shown = [...labels].slice(0, 14).join(', ') || 'none';
      return `url=${location.pathname}${location.hash} dialog=${document.querySelector('[role="dialog"]') ? 'yes' : 'no'} icon-labels=[${shown}]`;
    },
    isSavedPage() {
      if (SS.testMode) return true;
      return /(^|\.)instagram\.com$/.test(location.hostname) && /^\/[^/]+\/saved(\/|$)/.test(location.pathname);
    },
    /** true / false, or null when it cannot be determined reliably */
    isLoggedIn() {
      if (SS.testMode) return true;
      if (/^\/accounts\/login/.test(location.pathname)) return false;
      if (document.querySelector('input[name="username"], input[name="password"]')) return false;
      const nav = document.querySelector('a[href="/direct/inbox/"], a[href="/explore/"], svg[aria-label="Home"], svg[aria-label="Settings"]');
      return nav ? true : null;
    },
    getUsername() {
      if (SS.testMode) return 'mock_user';
      const m = /^\/([^/]+)\/saved(\/|$)/.exec(location.pathname);
      if (m && !RESERVED.includes(m[1])) return m[1];
      const imgs = document.querySelectorAll('img[alt$="profile picture"]');
      for (const img of imgs) {
        const mm = /^(.+?)['’]s profile picture$/.exec(img.getAttribute('alt') || '');
        if (mm && /^[A-Za-z0-9._]+$/.test(mm[1])) return mm[1];
      }
      return null;
    },
    navigateToSaved() {
      const u = SS.detector.getUsername();
      if (!u) return false;
      location.assign(`/${u}/saved/`);
      return true;
    },
    /** Shortcode of the post currently open (modal or full page), or null */
    currentPostId() {
      const re = /\/(?:p|reel|tv)\/([^/?#]+)/;
      const m = re.exec(location.pathname) || re.exec(location.hash);
      return m ? m[1] : null;
    },
    /** Returns a description if Instagram is showing a restriction/verification screen, otherwise null */
    detectRestriction() {
      if (/\/(challenge|suspended)\//.test(location.pathname)) return SS.describe('RESTRICTED') + ' (verification page)';
      if (document.querySelector('iframe[src*="captcha"], iframe[src*="recaptcha"]')) return SS.describe('RESTRICTED') + ' (CAPTCHA)';
      const ctl = [...SS.selectors.saveLabels, ...SS.selectors.unsaveLabels].map((l) => `svg[aria-label="${l}"]`).join(',');
      for (const node of document.querySelectorAll('[role="dialog"], [role="alert"]')) {
        if (node.querySelector('article') || node.querySelector(ctl)) continue; // a normal post dialog
        const text = (node.textContent || '').trim();
        if (!text || text.length > 800) continue;
        if (SS.selectors.restrictionPatterns.some((p) => p.test(text))) {
          return `${SS.describe('RESTRICTED')} ("${text.slice(0, 80)}")`;
        }
      }
      return null;
    },
    /** The "Remove from saved and collections?" confirmation dialog, or null. */
    collectionDialog() {
      for (const node of document.querySelectorAll('[role="dialog"]')) {
        const text = (node.textContent || '').trim();
        if (!text || text.length > 500) continue;
        if (/remove from saved and collections\?/i.test(text)) return node;
      }
      return null;
    },
    /** Find a button inside root by its visible text (exact, case-insensitive). */
    dialogButton(root, labels) {
      const want = labels.map((l) => l.toLowerCase());
      for (const btn of root.querySelectorAll('button, [role="button"]')) {
        const t = (btn.textContent || '').trim().toLowerCase();
        if (want.includes(t)) return btn;
      }
      return null;
    }
  };
})(globalThis);

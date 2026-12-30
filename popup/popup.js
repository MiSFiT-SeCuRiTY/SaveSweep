(async function () {
  'use strict';
  const SS = SaveSweep, $ = (id) => document.getElementById(id);
  SS.hydrateIcons();
  let settings = await SS.storage.getSettings();
  SS.applyTheme(settings.theme);
  $('ver').textContent = 'v' + SS.VERSION;
  $('gh').href = SS.GITHUB_URL;

  const ERR = {
    NOT_ON_INSTAGRAM: 'Open instagram.com in the active tab first.',
    NO_CONTENT: 'SaveSweep is not active on this tab. Reload the Instagram tab and try again.'
  };

  async function send(type) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !/^https:\/\/www\.instagram\.com\//.test(tab.url || '')) return { ok: false, error: 'NOT_ON_INSTAGRAM', errorText: ERR.NOT_ON_INSTAGRAM };
    try { return await chrome.tabs.sendMessage(tab.id, { type }); }
    catch (e) { return { ok: false, error: 'NO_CONTENT', errorText: ERR.NO_CONTENT }; }
  }
  const badge = (el, text, cls) => { el.textContent = text; el.className = 'badge ' + cls; };
  function showMsg(text, isErr) { const m = $('msg'); m.hidden = !text; m.textContent = text || ''; m.className = 'msg' + (isErr ? ' err' : ''); }

  let last = null;
  function render(st) {
    last = st;
    if (!st || !st.ok) {
      badge($('st-ig'), 'Not connected', 'err'); badge($('st-saved'), 'Unavailable', 'muted'); $('st-user').textContent = '—';
      ['n-det', 'n-ok', 'n-fail', 'n-rem'].forEach((i) => { $(i).textContent = '0'; });
      $('bar').style.width = '0'; $('pct').textContent = '0%'; $('op').textContent = 'Idle'; $('eta').textContent = '—'; $('sel').textContent = '0 selected';
      showMsg(st && st.errorText, true);
      ['b-start', 'b-pause', 'b-stop', 'b-sel', 'b-desel', 'b-more', 'b-retry', 'b-reset'].forEach((i) => { $(i).disabled = true; });
      $('nav-row').hidden = true;
      return;
    }
    const { page, progress: p } = st;
    badge($('st-ig'), page.loggedIn === true ? 'Logged in' : page.loggedIn === false ? 'Not logged in' : 'Unknown', page.loggedIn === true ? 'ok' : page.loggedIn === false ? 'err' : 'warn');
    $('st-user').textContent = page.username ? '@' + page.username : 'Not detected';
    badge($('st-saved'), page.onSaved ? 'Detected' : 'Not on saved page', page.onSaved ? 'ok' : 'warn');
    $('nav-row').hidden = page.onSaved;

    $('n-det').textContent = p.detected; $('n-ok').textContent = p.success; $('n-fail').textContent = p.failed + p.uncertain; $('n-rem').textContent = p.remaining;
    $('bar').style.width = p.percent + '%'; $('pct').textContent = p.percent + '%';
    $('op').textContent = p.operation; $('eta').textContent = SS.isActive(p.status) ? SS.formatDuration(p.etaMs) : (p.elapsedMs ? SS.formatDuration(p.elapsedMs) + ' elapsed' : '—');
    $('sel').textContent = `${p.selected} selected` + (p.skipped ? ` · ${p.skipped} already unsaved` : '');
    showMsg(p.message || p.lastFailure, !!(p.lastFailure && !p.message) || p.status === 'halted' || p.status === 'interrupted');

    const running = p.status === 'running', paused = p.status === 'paused', active = running || paused;
    $('b-start').disabled = active || !page.onSaved || page.loggedIn === false || p.remaining === 0;
    $('b-pause').disabled = !active;
    $('b-pause').querySelector('span').textContent = paused ? 'RESUME' : 'PAUSE';
    $('b-pause').querySelector('.ico').dataset.i = paused ? 'resume' : 'pause'; SS.hydrateIcons($('b-pause'));
    $('b-stop').disabled = !active;
    $('b-sel').disabled = $('b-desel').disabled = $('b-more').disabled = active || !page.onSaved;
    $('b-retry').disabled = active || (p.failed + p.uncertain + p.skipped) === 0;
    $('b-reset').disabled = active;
  }
  async function refresh() { render(await send('GET_STATUS')); }

  function bindConfig() {
    $('c-delay').value = settings.delayPreset; $('c-batch').value = settings.batchSize;
    $('c-min').value = settings.customMin; $('c-max').value = settings.customMax; $('c-mode').value = settings.selectionMode;
    $('custom-row').hidden = settings.delayPreset !== 'custom';
  }
  async function save() {
    settings = await SS.storage.saveSettings({
      delayPreset: $('c-delay').value, batchSize: Number($('c-batch').value), customMin: Number($('c-min').value),
      customMax: Number($('c-max').value), selectionMode: $('c-mode').value
    });
    bindConfig(); send('SETTINGS_CHANGED');
  }
  ['c-delay', 'c-batch', 'c-min', 'c-max', 'c-mode'].forEach((i) => $(i).addEventListener('change', save));
  bindConfig();

  async function act(type) { const r = await send(type); if (r && r.ok === false && r.errorText) showMsg(r.errorText, true); await refresh(); return r; }

  $('b-start').onclick = () => {
    settings.confirmBulk
      ? ($('confirm-text').textContent = `Unsave up to ${Math.min(last.progress.remaining, settings.batchSize)} selected saved post(s) from your account? This removes them from your Instagram saved list.`, $('confirm').classList.add('show'))
      : act('START');
  };
  $('c-no').onclick = () => $('confirm').classList.remove('show');
  $('c-yes').onclick = () => { $('confirm').classList.remove('show'); act('START'); };
  $('b-pause').onclick = () => act(last && last.progress.status === 'paused' ? 'RESUME' : 'PAUSE');
  $('b-stop').onclick = () => act('STOP');
  $('b-retry').onclick = () => act('RETRY');
  $('b-reset').onclick = () => act('RESET');
  $('b-sel').onclick = () => act('SELECT_ALL');
  $('b-desel').onclick = () => act('DESELECT_ALL');
  $('b-more').onclick = () => { showMsg('Scrolling to load more posts…'); act('LOAD_MORE'); };
  $('b-nav').onclick = async () => {
    const r = await send('NAVIGATE_SAVED');
    if (r && r.ok === false) showMsg(r.errorText || 'Could not determine your username. Open your profile, then the Saved tab.', true);
  };
  $('b-settings').onclick = () => chrome.runtime.openOptionsPage();
  $('b-history').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('history/history.html') });

  chrome.storage.onChanged.addListener(async (ch) => {
    if (ch.settings) { settings = await SS.storage.getSettings(); SS.applyTheme(settings.theme); bindConfig(); }
  });
  await refresh();
  setInterval(refresh, 800);
})();

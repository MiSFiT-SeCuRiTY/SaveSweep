(async function () {
  'use strict';
  const SS = SaveSweep, $ = (id) => document.getElementById(id);
  SS.hydrateIcons();
  SS.applyTheme((await SS.storage.getSettings()).theme);
  const cls = { completed: 'ok', stopped: 'warn', halted: 'err', interrupted: 'err' };
  async function render() {
    const rows = await SS.storage.getHistory();
    const body = $('rows'); body.textContent = '';
    $('empty').hidden = rows.length > 0;
    rows.forEach((e) => {
      const tr = document.createElement('tr');
      const cell = (text, c) => { const td = document.createElement('td'); td.textContent = text; if (c) td.className = c; tr.appendChild(td); return td; };
      cell(new Date(e.date).toLocaleString());
      const st = cell(''); const b = document.createElement('span'); b.className = 'badge ' + (cls[e.status] || 'muted'); b.textContent = e.status; st.appendChild(b);
      cell(e.detected, 'n'); cell(e.success, 'n'); cell(e.failed + (e.uncertain || 0), 'n'); cell(e.skipped || 0, 'n');
      cell(SS.formatDuration(e.durationMs)); cell(e.note || '', 'note');
      body.appendChild(tr);
    });
  }
  $('clear').onclick = async () => { if (confirm('Clear all session history?')) { await SS.storage.clearHistory(); render(); } };
  chrome.storage.onChanged.addListener((ch) => { if (ch.history) render(); });
  render();
})();

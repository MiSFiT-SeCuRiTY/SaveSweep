(async function () {
  'use strict';
  const SS = SaveSweep, $ = (id) => document.getElementById(id);
  SS.hydrateIcons();
  $('ver').textContent = 'Settings · v' + SS.VERSION;
  let s = await SS.storage.getSettings();
  const flash = (t) => { $('status').textContent = t; setTimeout(() => { $('status').textContent = ''; }, 2000); };
  function fill() {
    SS.applyTheme(s.theme);
    $('delay').value = s.delayPreset; $('min').value = s.customMin; $('max').value = s.customMax; $('batch').value = s.batchSize;
    $('mode').value = s.selectionMode; $('confirm').checked = s.confirmBulk; $('notif').checked = s.notifications; $('theme').value = s.theme;
    $('custom').hidden = s.delayPreset !== 'custom';
  }
  async function save() {
    s = await SS.storage.saveSettings({
      delayPreset: $('delay').value, customMin: Number($('min').value), customMax: Number($('max').value), batchSize: Number($('batch').value),
      selectionMode: $('mode').value, confirmBulk: $('confirm').checked, notifications: $('notif').checked, theme: $('theme').value
    });
    fill(); flash('Saved');
  }
  ['delay', 'min', 'max', 'batch', 'mode', 'confirm', 'notif', 'theme'].forEach((i) => $(i).addEventListener('change', save));
  $('clear').onclick = async () => { if (confirm('Clear all session history?')) { await SS.storage.clearHistory(); flash('History cleared'); } };
  $('reset').onclick = async () => { if (confirm('Reset all settings to defaults?')) { await SS.storage.resetSettings(); s = await SS.storage.getSettings(); fill(); flash('Settings reset'); } };
  fill();
})();

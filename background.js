/* SaveSweep service worker: notifications, history, lifecycle. No network access, no telemetry. */
importScripts('shared.js', 'modules/storage-manager.js');
const SS = globalThis.SaveSweep;

const TITLES = {
  started: 'Processing started', paused: 'Processing paused', resumed: 'Processing resumed',
  completed: 'Processing completed', stopped: 'Processing stopped',
  restricted: 'Instagram restriction detected', interrupted: 'Processing interrupted', error: 'Processing halted'
};

async function notify(kind, text) {
  const settings = await SS.storage.getSettings();
  if (!settings.notifications) return;
  chrome.notifications.create('', {
    type: 'basic', iconUrl: 'assets/extension/icon128.png',
    title: `SaveSweep: ${TITLES[kind] || 'Update'}`, message: text || ''
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  await SS.storage.set('settings', await SS.storage.getSettings());
});

chrome.runtime.onStartup.addListener(async () => {
  const s = await SS.storage.getSession();
  if (s && SS.isActive(s.status)) {
    s.status = 'interrupted';
    s.endedAt = Date.now();
    s.message = 'Browser was restarted during a run.';
    await SS.storage.setSession(s);
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg) return false;
  if (msg.type === 'NOTIFY') notify(msg.kind, msg.text);
  if (msg.type === 'SESSION_ENDED' && msg.entry) SS.storage.addHistory(msg.entry);
  sendResponse && sendResponse({ ok: true });
  return false;
});

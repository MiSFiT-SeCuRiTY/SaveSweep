/* Headless runner: loads the mock page in jsdom and runs the in-page suite. Usage: npm install && npm test */
const path = require('path');
const { JSDOM } = require('jsdom');
(async () => {
  const dom = await JSDOM.fromFile(path.join(__dirname, 'mock-saved.html'), { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true });
  if (dom.window.document.readyState !== 'complete') await new Promise((r) => dom.window.addEventListener('load', r));
  await new Promise((r) => setTimeout(r, 300)); // let content.js finish async init
  const results = await dom.window.SaveSweepTests.run((r) => console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.error ? '\n      ' + r.error : ''}`));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  dom.window.close();
  process.exit(failed ? 1 : 0);
})();

// Run: xvfb-run -a ./node_modules/.bin/electron tests/run-isolated-browser.js
// Uses a private Electron profile and a fresh in-memory session for every test.
// OCR/AI stubs in the tests do not establish real OCR or model accuracy.
const { app, BrowserWindow, session } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'kochfreude-browser-'));
app.setPath('userData', temp);
app.disableHardwareAcceleration();
// Keep the app alive between test windows.
app.on('window-all-closed', () => {});
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.pdf':'application/pdf'};
const server = http.createServer((req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (pathname === '/__test_blank__') { res.writeHead(200, {'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store'}); res.end('<!doctype html><html><body></body></html>'); return; }
    if (!pathname.startsWith('/src/') && !pathname.startsWith('/tests/fixtures/')) throw Error('Forbidden');
    const file = fs.realpathSync(path.join(root, pathname));
    const allowed = [path.join(root, 'src'), path.join(root, 'tests', 'fixtures')];
    if (!allowed.some(base => file.startsWith(base + path.sep))) throw Error('Forbidden');
    if (!fs.statSync(file).isFile()) throw Error('Not a file');
    res.writeHead(200, {'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control':'no-store'});
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (_) { res.writeHead(404); res.end('Not found'); }
});
function timeout(promise, ms, label) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(Error(label + ' timed out')), ms); })]).finally(() => clearTimeout(timer));
}
async function main() {
  const tests = fs.readdirSync(__dirname).filter(n => n.endsWith('.browser.js')).sort();
  console.log('Tests (' + tests.length + '): ' + tests.join(', '));
  console.log('OCR/AI may be simulated; this suite does not validate real OCR accuracy.');
  if (!tests.length) throw Error('No *.browser.js tests found');
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const url = `http://127.0.0.1:${server.address().port}/src/index.html`;
  console.log('Isolated origin: ' + url);
  let failed = 0;
  for (const name of tests) {
    let win;
    try {
      const partition = 'test-' + crypto.randomUUID(); // no persist: prefix: memory only
      win = new BrowserWindow({show:false, webPreferences:{session:session.fromPartition(partition), nodeIntegration:false, contextIsolation:true, sandbox:true}});
      // This test seeds storage before loading the app into its own iframes.
      const testUrl = ['storage-integrity.browser.js','storage-race.browser.js','single-writer.browser.js','editor-storage-failures.browser.js'].includes(name) ? new URL('/__test_blank__', url).href : url;
      await timeout(win.loadURL(testUrl), 30000, 'page load');
      if (testUrl === url) await timeout(win.webContents.executeJavaScript('window.storageInitialization'), 30000, 'storage initialization');
      const code = fs.readFileSync(path.join(__dirname, name), 'utf8');
      const result = await timeout(win.webContents.executeJavaScript(`(async () => { return await (${code}\n); })()`), 30000, 'test');
      console.log('PASS ' + name + ': ' + String(result));
    } catch (e) {
      failed++;
      console.log('FAIL ' + name + ': ' + (e && e.stack || String(e)));
    } finally { if (win && !win.isDestroyed()) win.destroy(); }
  }
  console.log(`Result: ${tests.length - failed}/${tests.length} passed; ${failed} failed`);
  console.log('Exit code: ' + (failed ? 1 : 0));
  return failed ? 1 : 0;
}
app.whenReady().then(main).then(code => {
  server.close(() => { fs.rmSync(temp, {recursive:true, force:true}); app.exit(code); });
}).catch(err => {
  console.error('Runner error:', err.stack || err);
  server.close();
  fs.rmSync(temp, {recursive:true, force:true});
  app.exit(1);
});

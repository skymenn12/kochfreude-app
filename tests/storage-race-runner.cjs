// Run from repository root: xvfb-run -a ./node_modules/.bin/electron tests/storage-race-runner.cjs
// Dedicated fresh memory-only session, random loopback origin, and throwaway Electron profile.
const {app, BrowserWindow, session} = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const root = path.resolve(__dirname, '..');
const profile = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'kochfreude-race-'));
app.setPath('userData', profile);
app.disableHardwareAcceleration();
const server = http.createServer((req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (pathname === '/__test_blank__') { res.writeHead(200, {'Content-Type':'text/html'}); return res.end('<!doctype html><body></body>'); }
    if (!pathname.startsWith('/src/')) throw Error('Forbidden');
    const base = path.join(root, 'src');
    const file = fs.realpathSync(path.join(root, pathname));
    if (!file.startsWith(base + path.sep) || !fs.statSync(file).isFile()) throw Error('Forbidden');
    const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
    res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store'});
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (_) { res.writeHead(404); res.end(); }
});
function timeout(promise, ms) { let t; return Promise.race([promise, new Promise((_, reject) => {t = setTimeout(() => reject(Error('Test timed out')), ms);})]).finally(() => clearTimeout(t)); }
app.whenReady().then(async () => {
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  const win = new BrowserWindow({show:false, webPreferences:{session:session.fromPartition('race-' + Date.now()), nodeIntegration:false, contextIsolation:true, sandbox:true}});
  try {
    await timeout(win.loadURL(`http://127.0.0.1:${server.address().port}/__test_blank__`), 30000);
    const code = fs.readFileSync(path.join(__dirname, 'storage-race.browser.js'), 'utf8');
    const result = await timeout(win.webContents.executeJavaScript(`(async () => await (${code}\n))()`), 30000);
    console.log('PASS:', result); return 0;
  } finally { win.destroy(); }
}).then(code => {server.close(); fs.rmSync(profile, {recursive:true, force:true}); app.exit(code);}).catch(e => {console.error('FAIL:', e.stack || e); server.close(); fs.rmSync(profile, {recursive:true, force:true}); app.exit(1);});

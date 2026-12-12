// Run: xvfb-run -a node_modules/.bin/electron --no-sandbox tests/print-layout.cjs
const {app, BrowserWindow} = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
app.whenReady().then(async () => {
  const win = new BrowserWindow({width: 390, height: 844, show: false, webPreferences: {contextIsolation: true}});
  await win.loadFile(path.join(__dirname, '..', process.env.PRINT_ENTRY || 'src/index.html'));
  await win.webContents.executeJavaScript(`(() => {
    document.querySelector('#detail').classList.add('active');
    document.querySelector('#steps').innerHTML = Array.from({length: 70}, (_,i) => '<div class="step'+(i===0?' active':'')+'">Schritt '+(i+1)+' Lange Zubereitung mit vielen Worten zum Testen der Seitenumbrueche.</div>').join('');
    document.querySelector('#ingredients').innerHTML = Array.from({length: 35}, (_,i) => '<div class="ingredient'+(i===0?' checked focused':'')+'"><div><b>Zutat '+(i+1)+'</b></div><strong>100 g</strong><input class="ingredient-check" type="checkbox"></div>').join('');
  })()`);
  win.webContents.debugger.attach('1.3');
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {media:'print'});
  const layout = await win.webContents.executeJavaScript(`(() => {
    const detail=document.querySelector('.detail'), left=detail.children[0], right=detail.children[1], r=el=>el.getBoundingClientRect();
    return {columns:getComputedStyle(detail).gridTemplateColumns, detail:r(detail).toJSON(), left:r(left).toJSON(), right:r(right).toJSON(), avoid:getComputedStyle(left.querySelector('.panel')).breakInside, active:getComputedStyle(document.querySelector('.step.active')).boxShadow, controls:getComputedStyle(document.querySelector('.ingredient-check')).display};
  })()`);
  assert(layout.right.left >= layout.left.right, 'preparation and ingredients must be side-by-side: '+JSON.stringify(layout));
  assert(layout.right.right <= layout.detail.right + 1, 'columns must fit available width');
  assert.notEqual(layout.avoid, 'avoid', 'whole preparation panel must be allowed to paginate');
  assert.equal(layout.active, 'none', 'active step marking must not print');
  assert.equal(layout.controls, 'none', 'checkboxes must not print');
  const pdf = await win.webContents.printToPDF({pageSize:'A4', printBackground:true});
  if (process.env.PRINT_PDF_PATH) require('node:fs').writeFileSync(process.env.PRINT_PDF_PATH, pdf);
  const pages = [...pdf.toString('latin1').matchAll(/\/Type\s*\/Page\b/g)].length;
  assert(pages > 1, 'long recipe must produce multiple PDF pages');
  console.log(`PASS: two columns fit a narrow viewport; long recipe produces ${pages} A4 pages`);
  win.destroy(); app.quit();
}).catch(error => {console.error(error); app.exit(1);});

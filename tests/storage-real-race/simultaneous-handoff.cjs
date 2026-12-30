// Run: xvfb-run -a ./node_modules/.bin/electron --no-sandbox tests/storage-real-race/simultaneous-handoff.cjs
// Two real renderer processes, file origin and isolated memory-only session; no server.
const {app, BrowserWindow, session} = require('electron');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const root = path.resolve(__dirname, '../..');
const profile = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'kochfreude-real-race-'));
app.setPath('userData', profile); app.disableHardwareAcceleration();
const run = (w, code) => w.webContents.executeJavaScript(code);
const assert = (ok, msg) => { if (!ok) throw Error(msg); };
const reload = w => new Promise((resolve, reject) => {
  w.webContents.once('did-finish-load', resolve);
  w.webContents.once('did-fail-load', (_event, code, description) => reject(Error(`Reload failed: ${code} ${description}`)));
  w.webContents.reload();
});
const init = w => run(w, `(async () => {
  if (!window.storageInitialization || typeof window.storageInitialization.then !== 'function') throw Error('Missing storage initialization');
  await window.storageInitialization;
})()`);
app.whenReady().then(async () => {
  const ses = session.fromPartition('single-writer-'+Date.now());
  const make = () => new BrowserWindow({show:false, webPreferences:{session:ses, sandbox:true, contextIsolation:true, nodeIntegration:false}});
  const a=make(), b=make();
  for (const [label,w] of [['A',a],['B',b]]) w.webContents.on('console-message', (_event, level, message) => { if (level >= 2) console.error(`Renderer ${label}: ${message}`); });
  try {
    await a.loadFile(path.join(__dirname, 'blank.html'));
    await run(a, `localStorage.clear(); localStorage.setItem('kochfreude-recipes', JSON.stringify([
      {name:'Ausgang',tag:'',servings:4,ingredients:[['Ei','1 Stück']],steps:['Rühren']},
      {name:'Andere',tag:'',servings:4,ingredients:[],steps:['Kochen']}
    ])); localStorage.setItem('loeffelweisheit-famichiki-added-v1','1');`);
    // Start both navigations before awaiting either one; neither is a preselected owner.
    await Promise.all([a.loadFile(path.join(root,'src/index.html')), b.loadFile(path.join(root,'src/index.html'))]);
    await Promise.all([init(a), init(b)]);
    const pids=[a.webContents.getOSProcessId(),b.webContents.getOSProcessId()];
    assert(pids[0] && pids[1] && pids[0]!==pids[1], 'Two distinct renderer processes required: '+pids);
    const held=await Promise.all([run(a,'writerLockHeld'),run(b,'writerLockHeld')]);
    assert(held.filter(Boolean).length===1, 'Simultaneous startup must have exactly one writer: '+JSON.stringify(held));
    const owner=held[0]?a:b, reader=held[0]?b:a;
    assert(await run(reader, "!!document.querySelector('#storageError') && /schreibgeschützt|gesperrt/i.test(document.querySelector('#storageError').textContent)"), 'Read-only notice missing');
    const original=await run(reader,"localStorage.getItem('kochfreude-recipes')");
    const blocked=await run(reader, `(async()=>{try{recipes[0].name='Unerlaubt';await saveLocal();return false}catch(e){return true}})()`);
    assert(blocked, 'Read-only write must be rejected');
    assert(await run(owner,"localStorage.getItem('kochfreude-recipes')")===original,'Blocked write changed data');
    // Restore the reader's unmodified in-memory snapshot after the attempted write.
    await reload(reader); await init(reader);
    assert(!await run(reader,'writerLockHeld'), 'Reader unexpectedly acquired active owner lock');
    const ui=await run(reader, `(()=>{
      const q=document.querySelector('#search'); q.value='Ausgang'; q.dispatchEvent(new Event('input',{bubbles:true}));
      const list=document.querySelector('#recipeList').textContent;
      const search=list.includes('Ausgang')&&!list.includes('Andere');
      const button=document.querySelector('#recipeList [data-open]'); if(!button) throw Error('Recipe open control missing'); button.click();
      const detail=document.querySelector('#detail').classList.contains('active') && document.querySelector('#detailName').textContent==='Ausgang';
      const before=document.querySelector('#servings').value; document.querySelector('#plus').click();
      const portion=Number(document.querySelector('#servings').value)===Number(before)+1;
      document.querySelector('#detail [data-view="recipes"]').click();
      return {search,detail,portion,back:document.querySelector('#recipes').classList.contains('active')};
    })()`);
    assert(Object.values(ui).every(Boolean),'Read-only search/portion/navigation failed: '+JSON.stringify(ui));
    assert(await run(reader,"localStorage.getItem('kochfreude-recipes')")===original,'Read-only navigation changed stored recipes');
    await run(owner,"(async()=>{recipes[0].name='Besitzer';await saveLocal()})()");
    assert(JSON.parse(await run(reader,"localStorage.getItem('kochfreude-recipes')"))[0].name==='Besitzer','Owner write missing');
    owner.destroy();
    await reload(reader); await init(reader);
    assert(await run(reader,'writerLockHeld')===true,'Former reader did not acquire lock after owner closed and reload');
    assert(await run(reader,'recipes[0].name')==='Besitzer','Handoff loaded stale data');
    await run(reader,"(async()=>{recipes[0].name='Nachfolge';await saveLocal()})()");
    assert(JSON.parse(await run(reader,"localStorage.getItem('kochfreude-recipes')"))[0].name==='Nachfolge','New owner could not write');
    console.log('PASS simultaneous exclusive writer, read-only UI, owner write and reload handoff:',JSON.stringify({pids,held,ui}));
  } finally { if(!a.isDestroyed()) a.destroy(); if(!b.isDestroyed()) b.destroy(); }
}).then(()=>{fs.rmSync(profile,{recursive:true,force:true});app.exit(0)}).catch(e=>{console.error(e.stack||e);fs.rmSync(profile,{recursive:true,force:true});app.exit(1)});

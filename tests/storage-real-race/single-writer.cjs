// Two real renderer processes, one origin and an isolated memory-only session.
const {app, BrowserWindow, session} = require('electron');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const profile = fs.mkdtempSync(path.join(process.env.TMPDIR, 'kochfreude-real-race-'));
app.setPath('userData', profile); app.disableHardwareAcceleration();
const server = http.createServer((req,res) => {
  const p = new URL(req.url, 'http://127.0.0.1').pathname;
  if(p==='/blank') {res.writeHead(200, {'Content-Type':'text/html'}); return res.end('<!doctype html>');}
  if(!['/src/index.html','/src/famichiki.js'].includes(p)) {res.writeHead(404); return res.end();}
  res.writeHead(200, {'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':'text/javascript','Cache-Control':'no-store'});
  fs.createReadStream(path.join(root,p)).pipe(res);
});
const run = (w, code) => w.webContents.executeJavaScript(code);
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
app.whenReady().then(async () => {
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  const ses = session.fromPartition('race-'+Date.now());
  const make = () => new BrowserWindow({show:false, webPreferences:{session:ses, sandbox:true, contextIsolation:true, nodeIntegration:false}});
  const a=make(), b=make();
  try {
    const base=`http://127.0.0.1:${server.address().port}`;
    await a.loadURL(base+'/blank');
    await run(a,"localStorage.setItem('kochfreude-recipes',JSON.stringify([{name:'Ausgang',tag:'',ingredients:[['Ei','1']],steps:['Rühren']}]));localStorage.setItem('loeffelweisheit-famichiki-added-v1','1')");
    await a.loadURL(base+'/src/index.html');
    await run(a,"(async()=>{if(!window.storageInitialization)throw Error('Missing storage initialization');await window.storageInitialization})()");
    await b.loadURL(base+'/src/index.html');
    await run(b,"window.storageInitialization");
    const pids=[a.webContents.getOSProcessId(),b.webContents.getOSProcessId()];
    assert(pids[0]&&pids[1]&&pids[0]!==pids[1], 'Two distinct renderer processes required');
    assert(await run(a,'writerLockHeld')===true,'First instance must own lock');
    assert(await run(b,'writerLockHeld')===false,'Second instance must not own lock');
    assert(await run(b,"!!document.querySelector('#storageError') && /schreibgeschützt|gesperrt/i.test(document.querySelector('#storageError').textContent)"),'Second instance needs visible read-only notice');
    const rejected=await run(b,"(()=>{recipes[0].name='B';try{saveLocal();return false}catch(e){return true}})()");
    assert(rejected,'Second instance write must be rejected');
    assert(await run(a,"JSON.parse(localStorage.getItem('kochfreude-recipes'))[0].name")==='Ausgang','Blocked write changed data');
    await run(a,"recipes[0].name='A';saveLocal()");
    assert(await run(b,"JSON.parse(localStorage.getItem('kochfreude-recipes'))[0].name")==='A','Owner write not preserved');
    await run(a,"recipes[0].name='Ungesicherter Arbeitsstand';openEditor('edit');document.querySelector('#formName').value='Darf nicht gespeichert werden';let dt=new DataTransfer();dt.items.add(new File(['x'],'x.png',{type:'image/png'}));document.querySelector('#formTitleImage').files=dt.files;fileData=()=>new Promise(r=>window.finishFile=r);window.pendingEditor=document.querySelector('#saveEditor').onclick().then(()=>false,()=>true);true");
    await run(b,"window.stealAcquired=false;navigator.locks.request('kochfreude-single-writer',{steal:true},()=>{window.stealAcquired=true;return new Promise(()=>{})});true");
    for(let i=0;i<100 && !(await run(b,'window.stealAcquired'));i++) await new Promise(r=>setTimeout(r,20));
    assert(await run(b,'window.stealAcquired'),'Steal did not acquire lock');
    for(let i=0;i<100 && await run(a,'writerLockHeld');i++) await new Promise(r=>setTimeout(r,20));
    assert(!(await run(a,'writerLockHeld')),'Former owner still claims lock after steal');
    assert(await run(a,"/schreibgeschützt|gesperrt/i.test(document.querySelector('#storageError')?.textContent||'')"),'Lock loss not visible');
    assert(await run(a,"!!document.querySelector('#workingDownload')"),'Unsaved work recovery missing');
    assert(await run(a,"(async()=>{window.finishFile('data:image/png;base64,eA==');return await window.pendingEditor})()"),'Pending editor should reject after lock loss');
    assert(await run(a,"recipes[0].name")==='Ungesicherter Arbeitsstand','Pending editor mutated working data after lock loss');
    assert(await run(a,"(()=>{try{saveLocal();return false}catch(e){return true}})()"),'Former owner write succeeded');
    assert(await run(b,"JSON.parse(localStorage.getItem('kochfreude-recipes'))[0].name")==='A','Steal or blocked write changed saved data');
    console.log('PASS: distinct renderers, exclusive owner, steal, recovery and data intact',pids);
  } finally { a.destroy(); b.destroy(); }
}).then(()=>{server.close();fs.rmSync(profile,{recursive:true,force:true});app.exit(0)}).catch(e=>{console.error(e.stack||e);server.close();fs.rmSync(profile,{recursive:true,force:true});app.exit(1)});

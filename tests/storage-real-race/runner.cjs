// Run: xvfb-run -a ./node_modules/.bin/electron --no-sandbox tests/storage-real-race/runner.cjs
// Isolated in-memory session, random loopback port and throwaway Electron profile.
const {app, BrowserWindow, session} = require('electron');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const profile = fs.mkdtempSync(path.join(process.env.TMPDIR, 'kochfreude-real-race-'));
app.setPath('userData', profile); app.disableHardwareAcceleration();
const server = http.createServer((req,res) => {
  const p = new URL(req.url, 'http://127.0.0.1').pathname;
  if(p !== '/src/index.html') {res.writeHead(404); return res.end();}
  res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  fs.createReadStream(path.join(root,'src/index.html')).pipe(res);
});
const run = (w, code) => w.webContents.executeJavaScript(code);
app.whenReady().then(async () => {
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  const ses = session.fromPartition('race-'+Date.now());
  const make = () => new BrowserWindow({show:false, webPreferences:{session:ses, sandbox:true, contextIsolation:true, nodeIntegration:false}});
  const a=make(), b=make();
  try {
    const url=`http://127.0.0.1:${server.address().port}/src/index.html`;
    await Promise.all([a.loadURL(url),b.loadURL(url)]);
    const pids=[a.webContents.getOSProcessId(),b.webContents.getOSProcessId()];
    if (!pids[0] || !pids[1] || pids[0]===pids[1]) throw Error('Two separate renderer processes required: '+pids);
    if (await run(a,'localStorage.length') !== 0) throw Error('session not empty');
    await run(a,"localStorage.setItem('test-sharing','yes')");
    if(await run(b,"localStorage.getItem('test-sharing')")!=='yes') throw Error('storage is not shared');
    const counts={}, examples=[]; let errors=0;
    for (const size of [0,100000]) for(let i=0;i<150;i++) {
      const baseline=JSON.stringify([{name:'Ausgang',tag:'',description:'x'.repeat(size)}]);
      await run(a,`localStorage.setItem('kochfreude-recipes',${JSON.stringify(baseline)}); localStorage.setItem('loeffelweisheit-famichiki-added-v1','1'); loadLocal(); true`);
      await run(b,'loadLocal(); true');
      const before=await Promise.all([run(a,'loadedRecipesRaw'),run(b,'loadedRecipesRaw')]);
      if(before.some(x=>x!==baseline)) throw Error('baseline mismatch');
      const start=Date.now()+35;
      const script=(name)=>`(async()=>{recipes[0].name=${JSON.stringify(name)}; while(Date.now()<${start}){}; let began=Date.now(); try {await saveLocal();return {status:'saved',began,end:Date.now()}} catch(e){return {status:'rejected',began,end:Date.now(),message:e.message}}})()`;
      const results=await Promise.all([run(a,script('A')),run(b,script('B'))]);
      await new Promise(resolve=>setTimeout(resolve,10));
      const observed=await Promise.all([run(a,"localStorage.getItem('kochfreude-recipes')"),run(b,"localStorage.getItem('kochfreude-recipes')")]);
      if(observed[0]!==observed[1]) throw Error('renderers disagree on stored value');
      const stored=JSON.parse(observed[0])[0].name;
      const key=`${size}:${results.map(x=>x.status).join('/')}->${stored}`;
      counts[key]=(counts[key]||0)+1;
      if(results.every(x=>x.status==='saved') && examples.length<5) examples.push({size,iteration:i,results,stored});
      if(!['A','B'].includes(stored) || results.every(x=>x.status==='rejected')) errors++;
    }
    console.log(JSON.stringify({electron:process.versions.electron,chromium:process.versions.chrome,pids,origin:url,iterations:300,counts,examples,errors},null,2));
    if(errors) throw Error('invalid results');
    if(examples.length) throw Error('DATA LOSS: concurrent saves both reported success but only one edit remains');
  } finally { a.destroy(); b.destroy(); }
}).then(()=>{server.close();app.exit(0)}).catch(e=>{console.error(e.stack||e);server.close();app.exit(1)});

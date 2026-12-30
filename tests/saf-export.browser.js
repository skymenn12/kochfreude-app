(async()=>{
 const assert=(v,m)=>{if(!v)throw Error(m)};
 let chunks=[], saves=[], aborts=0, finish; let result={status:'saved',verified:true};
 let plugin={begin:async()=>({token:'abc'}),append:async o=>{assert(o.data.length<=90000,'chunk too large');chunks.push(Uint8Array.from(atob(o.data),c=>c.charCodeAt(0)))},save:async o=>{saves.push(o);return result},abort:async()=>{aborts++}};
 window.Capacitor={getPlatform:()=> 'android',isNativePlatform:()=>true,Plugins:{BackupExport:plugin}};
 let status=document.createElement('p'), input='x'.repeat(65535)+'😀'+'ö'.repeat(70000);
 await exportFile(input,'a.json','application/json',status);
 let bytes=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0)),p=0;for(let c of chunks){bytes.set(c,p);p+=c.length}
 assert(new TextDecoder().decode(bytes)===input,'UTF-8 chunks must preserve surrogate pair');
 assert(chunks.length>1&&!('content' in saves[0]),'SAF call must not contain backup content');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 assert(saves[0].length===bytes.length&&saves[0].sha256===digest,'save must bind original byte length and SHA-256');
 assert(status.textContent.includes('gespeichert'),'save not reported');
 chunks=[];lockStorage('Test','beschädigt','Arbeitsstand');
 document.querySelector('#corruptDownload').click();await new Promise(r=>setTimeout(r,80));
 assert(new TextDecoder().decode(chunks[0])==='beschädigt','original changed');
 chunks=[];document.querySelector('#workingDownload').click();await new Promise(r=>setTimeout(r,80));
 assert(new TextDecoder().decode(chunks[0])==='Arbeitsstand','working data changed');
 plugin.save=()=>new Promise(r=>finish=r);let one=exportFile('first','a','text/plain',status);await new Promise(r=>setTimeout(r,20));
 assert(/Beenden erzwingen/i.test(status.textContent),'waiting export must explain safe recovery');
 let count=saves.length, abortCount=aborts;let other=document.createElement('p');await exportFile('second','b','text/plain',other);assert(/läuft bereits/i.test(other.textContent),'parallel export not rejected');assert(/Beenden erzwingen/i.test(other.textContent),'blocked export must explain safe recovery');assert(aborts===abortCount,'blocked export must not abort active export');finish({status:'cancelled'});await one;
 plugin.append=async()=>{throw Error('write failed')};await exportFile('x','a','text/plain',status);assert(aborts>0&&/fehlgeschlagen/i.test(status.textContent),'failed staging must abort');
 let recovered=[],begins=0;plugin.recoveryInfo=async()=>({available:true,token:'old'});plugin.recover=async o=>recovered.push(o.token);plugin.begin=async()=>{begins++;return {token:'new'}};plugin.append=async()=>{};plugin.save=async()=>({status:'saved',verified:true});
 let originalConfirm=window.confirm;try{window.confirm=()=>false;await exportFile('x','a','text/plain',status);assert(!begins&&!recovered.length&&/nicht gestartet/.test(status.textContent),'declined recovery must preserve state');window.confirm=()=>true;await exportFile('x','a','text/plain',status);assert(begins===1&&recovered[0]==='old','recovery must require consent and original token');}finally{window.confirm=originalConfirm}
 plugin.recoveryInfo=async()=>({available:false});plugin.save=async()=>{throw Error('Sicherung nach Unterbrechung nicht mehr verfügbar. Eine bereits angelegte Datei kann leer oder unvollständig sein; bitte prüfen.')};await exportFile('x','a','text/plain',status);assert(/leer oder unvollständig/.test(status.textContent),'missing staging warning must be visible');
 plugin.save=async()=>({status:'saved',verified:false});await exportFile('x','a','text/plain',status);assert(/fehlgeschlagen/.test(status.textContent)&&/unvollständig/.test(status.textContent),'unverified destination must not be reported as saved');
 for(const damaged of ['missing','short','modified']){
  let staged=[];plugin.append=async o=>staged.push(...Uint8Array.from(atob(o.data),c=>c.charCodeAt(0)));
  plugin.save=async o=>{if(damaged==='missing')throw Error('Sicherungsdaten fehlen');if(damaged==='short')staged.pop();if(damaged==='modified')staged[0]^=1;let hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(staged))),b=>b.toString(16).padStart(2,'0')).join('');if(staged.length!==o.length||hash!==o.sha256)throw Error('Sicherungsdaten unvollständig');return {status:'saved',verified:true}};
  await exportFile('abc😀','a','text/plain',status);assert(/fehlgeschlagen/.test(status.textContent),'damaged staging must fail: '+damaged);
 }
 return 'SAF export regressions passed';
})()
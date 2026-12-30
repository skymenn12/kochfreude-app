// Synthetic data only, on a fresh isolated blank loopback origin.
(async () => {
 const assert=(x,m)=>{if(!x)throw Error(m)};
 assert(location.pathname==='/__test_blank__' && localStorage.length===0,'Requires empty isolated origin');
 const key='kochfreude-recipes', marker='loeffelweisheit-famichiki-added-v1';
 const html=await (await fetch('/src/index.html')).text(), frames=[];
 async function frame(setup=''){
  const f=document.createElement('iframe');frames.push(f);
  if(setup) f.srcdoc=html.replace(/<head[^>]*>/i,m=>m+'<base href="/src/"><script>'+setup+'<\/script>');
  else f.src='/src/index.html';
  await new Promise((ok,fail)=>{f.onload=ok;f.onerror=fail;document.body.appendChild(f)});
  assert(f.contentWindow.storageInitialization instanceof Promise || !!f.contentWindow.storageInitialization?.then,'Missing initialization promise');
  await f.contentWindow.storageInitialization;return f;
 }
 try {
  const raw=JSON.stringify([{name:'Ausgang',tag:'',ingredients:[['Ei','1']],steps:['Rühren'],titleImage:'data:image/png;base64,QQ==',extraImages:['data:image/png;base64,Qg==']}]);
  localStorage.setItem(key,raw);localStorage.setItem(marker,'1');
  let a=await frame(), b=await frame(), aw=a.contentWindow,bw=b.contentWindow;
  assert(aw.eval('writerLockHeld')===true && bw.eval('writerLockHeld')===false,'Exclusive ownership failed');
  assert(/schreibgeschützt/i.test(bw.document.querySelector('#storageError')?.textContent),'Read-only notice missing');
  assert(bw.document.querySelector('#corruptDownload'),'Read-only export missing');
  assert(/Rohdaten-Rettungsdatei/i.test(bw.document.querySelector('#storageError').textContent) && /nicht direkt.*Wiederherstellen/i.test(bw.document.querySelector('#storageError').textContent),'Raw export must be clearly distinguished from a restorable backup');
  bw.document.querySelector('#editBtn').click();assert(!bw.document.querySelector('#editorModal').classList.contains('open'),'Read-only editor opened');
  const step=bw.document.querySelector('[data-step]');assert(step,'Fixture step missing');step.click();assert(!Object.hasOwn(bw.eval('recipes[0]'),'activeStep'),'Read-only step mutated the snapshot');
  let rejected=false;try{bw.restoreBackup({format:'loeffelweisheit-backup',version:1,recipes:[],settings:{}},'replace')}catch(e){rejected=true}assert(rejected,'Read-only restore succeeded');
  aw.eval("recipes[0].name='Neu';saveLocal()");assert(JSON.parse(localStorage.getItem(key))[0].name==='Neu','Owner write failed');
  let blob;bw.URL.createObjectURL=x=>(blob=x,'blob:test');bw.HTMLAnchorElement.prototype.click=function(){};
  bw.document.querySelector('#corruptDownload').click();assert(JSON.parse(await blob.text())[0].name==='Neu','Export must use current data, not stale snapshot');
  a.remove();b.remove();await new Promise(r=>setTimeout(r,100));
  let c=await frame();assert(c.contentWindow.eval('writerLockHeld'),'Lock not released');
  assert(c.contentWindow.eval('recipes[0].name')==='Neu','New owner loaded stale data');
  await new Promise((ok,fail)=>{c.onload=ok;c.onerror=fail;c.contentWindow.location.reload()});await c.contentWindow.storageInitialization;
  assert(c.contentWindow.eval('writerLockHeld'),'Reload did not reacquire lock');c.remove();await new Promise(r=>setTimeout(r,100));
  localStorage.removeItem(marker);
  for(const setup of ["Object.defineProperty(navigator,'locks',{value:undefined})", "Object.defineProperty(navigator,'locks',{value:{request(){return Promise.reject(Error('synthetic lock failure'))}}})", "Object.defineProperty(navigator,'locks',{value:{request(){throw Error('synthetic synchronous failure')}}})"]){
   const before=localStorage.getItem(key), f=await frame(setup),w=f.contentWindow;
   assert(!w.eval('writerLockHeld') && /schreibgeschützt/i.test(w.document.querySelector('#storageError')?.textContent),'Lock failure must be read-only');
   assert(w.document.querySelector('#corruptDownload'),'Lock failure export missing');
   let blocked=false;try{w.saveLocal()}catch(e){blocked=true}assert(blocked && localStorage.getItem(key)===before,'Lock failure wrote data');assert(localStorage.getItem(marker)===null,'Read-only startup must not seed or set marker');f.remove();
  }
  const d=await frame(),dw=d.contentWindow,doc=dw.document;
  dw.document.querySelector('#editBtn').click();
  doc.querySelector('#formName').value='<img src=x onerror=alert(1)> Entwurf';
  doc.querySelector('#formIngredients').value='2 Eier\nMehl';doc.querySelector('#formSteps').value='1. Rühren\n2. Backen';
  doc.querySelector('#formSource').value='Quelle';doc.querySelector('#formDescription').value='Beschreibung';
  const dt=new dw.DataTransfer();dt.items.add(new dw.File(['image bytes'],'neu.png',{type:'image/png'}));doc.querySelector('#formExtraImages').files=dt.files;
  let draftBlob;dw.URL.createObjectURL=x=>(draftBlob=x,'blob:test');dw.HTMLAnchorElement.prototype.click=function(){};
  const before=localStorage.getItem(key);
  let release;const stolen=navigator.locks.request('kochfreude-single-writer',{steal:true},()=>new Promise(r=>release=r));
  for(let i=0;i<100&&!doc.querySelector('#draftDownload');i++)await new Promise(r=>setTimeout(r,20));
  assert(doc.querySelector('#draftDownload'),'Editor draft export missing on actual lock theft');
  for(let i=0;i<100&&doc.querySelector('#draftDownload').disabled;i++)await new Promise(r=>setTimeout(r,20));
  doc.querySelector('#draftDownload').click();for(let i=0;i<100&&!draftBlob;i++)await new Promise(r=>setTimeout(r,20));
  const draft=JSON.parse(await draftBlob.text());
  assert(draft.fields.formName.includes('Entwurf')&&draft.fields.formIngredients.includes('Eier')&&draft.fields.formSteps.includes('2. Backen')&&draft.fields.formSource==='Quelle'&&draft.fields.formDescription==='Beschreibung','Draft fields missing');
  assert(draft.files.formExtraImages[0].data.includes('aW1hZ2UgYnl0ZXM='),'Selected file missing');
  assert(draft.pendingTitleImage==='data:image/png;base64,QQ=='&&draft.pendingExtraImages[0]==='data:image/png;base64,Qg==','Retained images missing');
  assert(!doc.querySelector('#storageError img'),'Draft text injected as HTML');
  assert(localStorage.getItem(key)===before,'Lock theft recovery overwrote stored data');
  release();await stolen;d.remove();await new Promise(r=>setTimeout(r,100));
  const e=await frame(),ew=e.contentWindow,ed=ew.document;ed.querySelector('#editBtn').click();
  ed.querySelector('#formName').value='Kopierbarer Text';
  const bad=new ew.DataTransfer();bad.items.add(new ew.File(['x'],'kaputt.png',{type:'image/png'}));ed.querySelector('#formTitleImage').files=bad.files;
  ew.FileReader=class {readAsDataURL(){throw Error('Lesefehler')}};
  let release2;const stolen2=navigator.locks.request('kochfreude-single-writer',{steal:true},()=>new Promise(r=>release2=r));
  for(let i=0;i<100&&(!ed.querySelector('#draftDownload')||ed.querySelector('#draftDownload').disabled);i++)await new Promise(r=>setTimeout(r,20));
  assert(/unvollständig/i.test(ed.querySelector('#storageError').textContent),'Missing explicit file failure');
  const fallback=JSON.parse(ed.querySelector('#draftCopy').value);assert(fallback.fields.formName==='Kopierbarer Text'&&fallback.files.formTitleImage[0].error,'Copyable fallback missing');
  assert(localStorage.getItem(key)===before,'Read failure changed storage');release2();await stolen2;e.remove();
  const p=await frame(),pw=p.contentWindow,pd=pw.document;
  const NativeReader=pw.FileReader;let unblock;
  pw.FileReader=class extends NativeReader {readAsDataURL(f){if(!unblock){unblock=()=>super.readAsDataURL(f)}else super.readAsDataURL(f)}};
  const importFile=new pw.File(['pending image'],'import.png',{type:'image/png'});
  const importing=pw.openOcrReview(importFile,'photo');
  pd.querySelector('#formName').value='Unfertig';
  let release3;const stolen3=navigator.locks.request('kochfreude-single-writer',{steal:true},()=>new Promise(r=>release3=r));
  for(let i=0;i<100&&(!pd.querySelector('#draftDownload')||pd.querySelector('#draftDownload').disabled);i++)await new Promise(r=>setTimeout(r,20));
  const pendingDraft=JSON.parse(pd.querySelector('#draftCopy').value);
  assert(pendingDraft.fields.formName==='Unfertig' && pendingDraft.files.importFile[0].data.includes('cGVuZGluZyBpbWFnZQ=='),'Pending import file and live fields must be recoverable');
  unblock();await importing;release3();await stolen3;p.remove();
  return 'exclusive lock, read-only export/restore/editor, release, reload and draft recovery passed';
 } finally {frames.forEach(f=>f.remove());localStorage.clear()}
})()
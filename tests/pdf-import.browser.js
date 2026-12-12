(async () => {
 const $=s=>document.querySelector(s), assert=(x,m)=>{if(!x)throw Error(m)};
 const pdf=new File(['%PDF-1.4'], 'rezept.pdf', {type:'application/pdf'});
 assert($('#pdfUseAi').checked,'AI remains enabled by default');
 $('#pdfUseAi').checked=false;
 let calls=0;
 window.Capacitor={Plugins:{PdfOcr:{recognize:async ({pdf})=>{calls++;assert(pdf.startsWith('data:application/pdf;base64,'),'PDF data URL');return {pageCount:1,pages:[{page:1,text:'Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.'}]}}}}};
 await handleImportFile(pdf,'file');
 assert(calls===1,'PDF must invoke PdfOcr');
 assert($('#photoImportRaw').value.includes('Kartoffeln kochen.'),'OCR text retained');
 assert(pendingExtraImages.length===0,'PDF must not be stored as image');
 assert($('#photoImportStatus').textContent.includes('nicht gespeichert'),'PDF storage limitation visible');
 const status=()=>$('#photoImportStatus').textContent;
 const wait=async f=>{for(let i=0;i<200&&!f();i++)await new Promise(r=>setTimeout(r,5));assert(f(),'timeout')};
 let resolveOcr,emit,removed=0, photoCalls=0;
 window.Capacitor.Plugins={Ocr:{recognize:async()=>{photoCalls++;throw Error('wrong plugin')}},PdfOcr:{addListener:async(n,fn)=>{assert(n==='progress','progress event');emit=fn;return {remove:async()=>removed++}},recognize:()=>new Promise(r=>resolveOcr=r)}};
 const pending=handleImportFile(pdf,'file');await wait(()=>resolveOcr);
 emit({page:1,pageCount:2});assert(status().includes('Seite 1 von 2')&&status().includes('nicht gespeichert'),'progress and limitation');
 resolveOcr({pages:[{page:1,text:'Suppe\nZutaten\n2 Kartoffeln',lines:[{text:'falsche Geometrie',left:999,top:2,width:2,height:2}]},{page:2,text:'Zubereitung\nKartoffeln kochen.',lines:[{text:'andere Geometrie',left:0,top:2,width:1,height:1}]}],text:'falsch'});await pending;
 assert($('#photoImportRaw').value==='Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.','page text must be flattened in order');
 assert(!photoCalls&&removed===1,'PDF plugin and listener cleanup');
 assert($('#formSteps').value.includes('Kartoffeln kochen'),'page text parsed without mixed geometry');
 await $('#saveEditor').onclick();assert(recipes[0].importRaw.includes('Kartoffeln kochen.')&&recipes[0].extraImages.length===0,'recipe saves raw but not PDF as image');
 let fastModelCalls=0;window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>{fastModelCalls++;throw Error('must not run')}};
 window.Capacitor.Plugins.PdfOcr.recognize=async()=>({pages:[{text:'Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.'}]});
 await handleImportFile(pdf,'file');assert(!fastModelCalls&&status().includes('ohne KI')&&$('#photoImportRaw').value.includes('Kartoffeln kochen'),'PDF defaults to fast OCR without model');
 $('#pdfUseAi').checked=true;
 window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>{throw Error('KI kaputt')}};
 window.Capacitor.Plugins.PdfOcr.recognize=async()=>({pages:[{page:1,text:'Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.'}]});
 await handleImportFile(pdf,'file');assert(status().includes('KI kaputt')&&$('#photoImportRaw').value.includes('Kartoffeln kochen'),'model failure retains raw');
 // A truncated model response must trigger one fresh, compact retry, not a JSON repair.
 let attempts=0, prompts=[];const raw='Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.';
 window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async ({prompt})=>{prompts.push(prompt);return {text:++attempts===1?'{"title":"Suppe","ingredients":["2 Kartoffeln"],"steps":["Kartoffeln ko':'{"title":"Suppe","ingredients":["2 Kartoffeln"],"steps":["Kartoffeln kochen."]}'}}};
 await handleImportFile(pdf,'file');assert(attempts===2,'truncated JSON must retry once');assert(prompts[1].includes(raw),'retry must use complete OCR text');assert($('#formSteps').value.includes('Kartoffeln kochen')&&status().includes('KI-Vorschlag'),'valid retry is applied');assert($('#photoImportRaw').value===raw,'retry retains raw OCR');
 attempts=0;window.Capacitor.Plugins.LocalLlm.analyzeRecipe=async()=>{attempts++;return {text:'{"title":"Suppe":"'}};
 await handleImportFile(pdf,'file');assert(attempts===2&&status().includes('KI-Antwort')&&!status().includes('KI-Vorschlag'),'failed retry is not success');assert($('#photoImportRaw').value===raw&&!$('#saveEditor').disabled,'failed retry retains raw and enables save');
 window.Capacitor.Plugins.LocalLlm=undefined;
 for(const [result,error] of [[null,'beschädigt'],[{pages:[{text:''}]} ,'Kein Text erkannt']]){
  window.Capacitor.Plugins.PdfOcr.recognize=async()=>{if(!result)throw Error(error);return result};
  await handleImportFile(pdf,'file');assert(status().includes(error)&&!$('#saveEditor').disabled,'corrupt or empty PDF recovery');
 }
 let read=false;const oldReader=window.FileReader;window.FileReader=class extends oldReader{readAsDataURL(f){read=true;super.readAsDataURL(f)}};
 await handleImportFile(new File([new Uint8Array(20*1024*1024+1)],'large.pdf',{type:'application/pdf'}),'file');
 window.FileReader=oldReader;assert(!read&&status().includes('20 MB'),'size limit before encoding');
 window.Capacitor.Plugins.PdfOcr.recognize=()=>new Promise(r=>resolveOcr=r);resolveOcr=null;
 const cancel=handleImportFile(pdf,'file');await wait(()=>resolveOcr);$('#photoImportSkip').click();$('#formName').value='Manuell';resolveOcr({pages:[{text:'Spät'}]});await cancel;
 assert($('#formName').value==='Manuell'&&status().includes('beendet')&&!$('#saveEditor').disabled,'cancel rejects late OCR');
 resolveOcr=null;const edited=handleImportFile(pdf,'file');await wait(()=>resolveOcr);$('#formName').value='';$('#formName').dispatchEvent(new Event('input',{bubbles:true}));resolveOcr({pages:[{text:'Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.'}]});await edited;
 assert($('#formName').value==='','OCR must not overwrite edits even if cleared');
 const input=$('#importFileInput'),dt=new DataTransfer();dt.items.add(pdf);input.files=dt.files;input.dispatchEvent(new Event('change'));assert(input.value==='','file picker cleared for reselect');
 return 'PDF import browser regressions passed';
})()

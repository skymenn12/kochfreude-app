// Run in a browser with src/index.html loaded; throws on regression.
(async () => {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const $ = s => document.querySelector(s);
  const file = new File(['image'], 'recipe.jpg', {type:'image/jpeg'});
  const raw = 'Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.\nUnklare Notiz';
  const tick = () => new Promise(r => setTimeout(r, 10));
  const wait = async f => { for(let i=0;i<100&&!f();i++) await tick(); assert(f(), 'timed out waiting for operation'); };
  const editor = () => $('#editorModal').classList.contains('open');
  const status = () => $('#photoImportStatus').textContent;
  window.Capacitor = {Plugins: {Ocr: {recognize: async () => { throw Error('Kamera defekt'); }}}};
  await openOcrReview(file, 'photo');
  assert(editor(), 'OCR failure must reach editor');
  assert(status().includes('Kamera defekt') && status().includes('manuell'), 'OCR error must remain visible and actionable');
  assert(pendingExtraImages.length === 1, 'source photo must be preserved');
  assert(!$('#saveEditor').disabled, 'save must be available after failure');

  let emit, resolveModel, removed=false;
  window.Capacitor.Plugins = {
    Ocr: {recognize: async () => ({text:raw})},
    LocalLlm: {addListener: async (name, fn) => { assert(name==='modelProgress','wrong native event'); emit=fn; return {remove:async()=>{removed=true}}; }, analyzeRecipe: () => new Promise(resolve=>{resolveModel=resolve})}
  };
  const pending = openOcrReview(file, 'photo');
  assert(editor() && !$('#photoImportStatus').hidden, 'editor and progress must appear immediately');
  await wait(()=>!!resolveModel);
  assert($('#photoImportRaw').value===raw, 'full OCR text must be retained while model is pending');
  assert($('#saveEditor').disabled, 'save must not race pending import');
  for(const [stage,text,percent] of [['download','heruntergeladen',42],['initializing','initialisiert',null],['initialization','initialisiert',null],['inference','ordnet',75]]){
    emit({stage,progress:percent});
    assert(status().includes(text) && (percent===null || status().includes(percent+' %')), 'missing progress for '+stage);
  }
  $('#formName').value='Mein Titel';
  resolveModel({text:JSON.stringify({title:'KI Titel',ingredients:['2 Kartoffeln'],steps:['Kartoffeln kochen.']})});
  await pending;
  assert($('#formName').value==='Mein Titel', 'pending import must not overwrite user edits');
  assert(status().includes('Vorschlag') && removed && !$('#saveEditor').disabled, 'valid model result and listener cleanup');
  assert($('#photoImportRaw').value===raw, 'valid result must not discard OCR text');
  $('#formIngredients').value='2 Kartoffeln\nSalz nach Geschmack'; $('#formSteps').value='Kartoffeln kochen.';
  await $('#saveEditor').onclick();
  assert(recipes[0].importRaw===raw && recipes[0].extraImages.length===1, 'save must persist OCR and photo');
  assert(recipes[0].ingredients.some(x=>x[0]==='Salz nach Geschmack'), 'ingredients without quantities must not be discarded');
  openEditor('edit');
  assert($('#photoImportRaw').value===raw && !$('#photoImportRawField').hidden, 'saved OCR must reopen in editor');

  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>{throw Error('Modell kaputt')}};
  await openOcrReview(file, 'photo');
  assert(editor() && status().includes('Modell kaputt') && status().includes('manuell'), 'model failure must reach editor with actionable error');
  assert($('#photoImportRaw').value===raw && pendingExtraImages.length===1, 'model failure must preserve OCR and image');
  assert(!status().includes('Vorschlag erstellt'), 'failure must not claim success');
  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>({text:'{"title":"unvollständig"}'})};
  await openOcrReview(file, 'photo');
  assert(status().includes('unvollständig') && !status().includes('Vorschlag erstellt'), 'incomplete output must be reported as failure');
  assert($('#photoImportRaw').value===raw, 'incomplete output must preserve raw text');
  const realRaw='Kartoffelsuppe\nZutaten\n500 g Kartoffeln\n2 Möhren\n1 Zwiebel\n750 ml Gemüsebrühe\nZubereitung\nGemüse würfeln und 20 Minuten kochen.';
  window.Capacitor.Plugins={Ocr:{recognize:async()=>({text:realRaw})},LocalLlm:{analyzeRecipe:async()=>({text:JSON.stringify({title:'Kartoffelsuppe',ingredients:['500 g Kartoffeln','2 Möhren','1 Zwiebel','750 ml Gemüsebrühe'],steps:['Gemüse würfeln und 20 Minuten kochen.','Zutaten: 500 g Kartoffeln, 2 Möhren, 1 Zwiebel, 750 ml Gemüsebrühe']})})}};
  await openOcrReview(file,'photo');
  assert(!$('#formSteps').value.includes('Zutaten:'),'a combined ingredient list must not be accepted as a preparation step');
  assert($('#formSteps').value.includes('Gemüse würfeln') && status().includes('nicht übernommen'),'rejecting a bad AI step must retain OCR preparation and report it');
  const validRaw='Teig\nZutaten Zubereitung\n200 g Mehl\n2 Eier\n200 g Mehl und 2 Eier verrühren';
  window.Capacitor.Plugins={Ocr:{recognize:async()=>({text:validRaw})},LocalLlm:{analyzeRecipe:async()=>({text:JSON.stringify({title:'Teig',ingredients:['200 g Mehl','2 Eier'],steps:['200 g Mehl und 2 Eier verrühren']})})}};
  await openOcrReview(file,'photo');
  assert($('#formSteps').value.includes('200 g Mehl und 2 Eier verrühren'),'actionable multi-ingredient step must survive ambiguous OCR');
  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>({text:JSON.stringify({title:'Teig',ingredients:['200 g Mehl','2 Eier'],steps:['200 g Mehl und 2 Eier']})})};
  await openOcrReview(file,'photo');
  assert(!$('#formSteps').value && status().includes('nicht übernommen'),'unlabelled bare ingredient list must be rejected');
  const mixedRaw = 'Gratin\nZutaten Zubereitung\n1 kg Kartoffeln\n250 ml Milch\nKartoffeln schälen und backen.';
  window.Capacitor.Plugins.Ocr={recognize:async()=>({text:mixedRaw})};
  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>({text:JSON.stringify({title:'Gratin',ingredients:['1 kg Kartoffeln','250 ml Milch'],steps:['1 kg Kartoffeln','250 ml Milch']})})};
  await openOcrReview(file,'photo');
  assert($('#formIngredients').value==='1 kg Kartoffeln\n250 ml Milch', 'valid AI ingredients must survive rejected steps');
  assert(!$('#formSteps').value.includes('1 kg Kartoffeln'), 'ingredient copies must not appear as preparation');
  assert(status().includes('Zubereitung') && status().includes('prüfen'), 'rejected preparation must be reported');
  assert($('#photoImportRaw').value===mixedRaw, 'rejected answer must preserve raw OCR');
  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>({text:JSON.stringify({title:'Gratin',ingredients:['1 kg Kartoffeln'],steps:['Kartoffeln backen.','Kartoffeln backen.']})})};
  await openOcrReview(file,'photo');
  assert(!$('#formSteps').value && status().includes('doppelte Schritte'), 'repeated AI steps must be rejected');
  window.Capacitor.Plugins.LocalLlm=undefined;
  await openOcrReview(file,'photo');
  assert(!$('#formSteps').value && $('#photoImportRaw').value===mixedRaw, 'ambiguous two-column OCR without AI must not copy ingredients into steps');
  // Stopping before FileReader finishes must not enable saving without the image.
  const originalFileData=fileData;let finishFileRead,resolveAfterPhoto;
  try{
    fileData=()=>new Promise(resolve=>{finishFileRead=resolve});
    window.Capacitor.Plugins={Ocr:{recognize:async()=>({text:raw})},LocalLlm:{analyzeRecipe:()=>new Promise(resolve=>{resolveAfterPhoto=resolve})}};
    const pendingPhoto=openOcrReview(file,'photo');
    await wait(()=>!!finishFileRead);
    assert($('#saveEditor').disabled,'saving must remain blocked while the photo is being read');
    $('#photoImportSkip').onclick();
    assert($('#saveEditor').disabled,'early stop must not allow saving before the photo is retained');
    finishFileRead('data:image/jpeg;base64,aW1hZ2U=');
    await wait(()=>!!resolveAfterPhoto);
    assert(pendingExtraImages.length===1,'photo must be retained before manual continuation is offered');
    $('#photoImportSkip').click();
    assert(!$('#saveEditor').disabled&&pendingExtraImages.length===1,'manual continuation must retain the photo');
    resolveAfterPhoto({text:JSON.stringify({title:'Suppe',ingredients:['2 Kartoffeln'],steps:['Kartoffeln kochen.']})});await pendingPhoto;
  }finally{fileData=originalFileData;}
  try{
    fileData=async()=>{throw Error('Lesefehler');};
    await openOcrReview(file,'photo');
    assert(status().includes('Foto wurde nicht übernommen') && status().includes('Lesefehler'),'failed image read must explicitly warn that the photo was not retained');
  }finally{fileData=originalFileData;}
  window.Capacitor.Plugins.Ocr={recognize:async()=>({text:raw})};
  let resolveSlow;
  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:()=>new Promise(resolve=>{resolveSlow=resolve})};
  const slow=openOcrReview(file,'photo'); await wait(()=>!!resolveSlow);
  $('#photoImportSkip').click();
  assert(!$('#saveEditor').disabled && status().includes('manuell') && $('#photoImportRaw').value===raw, 'pending import must be escapable without losing data');
  $('#formName').value='Manuell';
  resolveSlow({text:JSON.stringify({title:'Später',ingredients:['1 Ei'],steps:['Kochen']})}); await slow;
  assert($('#formName').value==='Manuell' && status().includes('beendet'), 'late result must not overwrite manual work');
  // Native ML Kit returns individual lines with bounding boxes, not columns.
  const box=(text,left,top,width=180)=>({text,left,top,width,height:20});
  for(const reversed of [false,true]){
    const ix=reversed?400:20, sx=reversed?20:400;
    const lines=[box('Gratin',20,10),box('Zutaten',ix,60),box('Zubereitung',sx,60),box('1 kg Kartoffeln',ix,90),box('Kartoffeln schälen',sx,90),box('Salz',ix,120),box('und backen.',sx,120)];
    const text=lines.map(x=>x.text).join('\n');
    window.Capacitor.Plugins={Ocr:{recognize:async()=>({text,lines,width:700,height:500})}};
    await openOcrReview(file,'photo');
    assert($('#formIngredients').value==='1 kg Kartoffeln\nSalz','geometry must recover ingredient column in either direction');
    assert($('#formSteps').value.includes('Kartoffeln schälen')&&$('#formSteps').value.includes('und backen.')&&!$('#formSteps').value.includes('Salz'),'geometry must recover preparation column');
    assert($('#photoImportRaw').value===text&&pendingExtraImages.length===1,'geometry must preserve raw text and photo');
  }
  const stacked=[box('Suppe',20,10),box('Zutaten',20,50),box('2 Kartoffeln',20,80),box('Salz',20,110),box('Zubereitung',20,160),box('Kartoffeln kochen.',20,190)];
  let stackedRaw=stacked.map(x=>x.text).join('\n');
  window.Capacitor.Plugins={Ocr:{recognize:async()=>({text:stackedRaw,lines:stacked,width:700,height:500})},LocalLlm:{analyzeRecipe:async()=>({text:JSON.stringify({title:'Drachensuppe',ingredients:['2 Kartoffeln','1 Drache'],steps:['Zaubern.']})})}};
  await openOcrReview(file,'photo');
  assert($('#formName').value==='Suppe'&&$('#formIngredients').value==='2 Kartoffeln\nSalz'&&$('#formSteps').value==='- Kartoffeln kochen.','hallucinated AI output must not overwrite geometry fallback');
  assert($('#photoImportRaw').value===stackedRaw&&pendingExtraImages.length===1,'hallucination must preserve raw and photo');
  const ambiguous=[box('Suppe',20,10),box('Zutaten',20,50,180),box('Zubereitung',100,55,180),box('2 Kartoffeln',20,90),box('Kartoffeln kochen.',100,120)];
  window.Capacitor.Plugins={Ocr:{recognize:async()=>({text:ambiguous.map(x=>x.text).join('\n'),lines:ambiguous,width:700,height:500})}};
  await openOcrReview(file,'photo');
  assert(!$('#formIngredients').value&&!$('#formSteps').value,'overlapping ambiguous headings must remain unassigned');
  return 'photo import browser regressions passed';
})()

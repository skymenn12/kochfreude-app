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
  let resolveSlow;
  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:()=>new Promise(resolve=>{resolveSlow=resolve})};
  const slow=openOcrReview(file,'photo'); await wait(()=>!!resolveSlow);
  $('#photoImportSkip').click();
  assert(!$('#saveEditor').disabled && status().includes('manuell') && $('#photoImportRaw').value===raw, 'pending import must be escapable without losing data');
  $('#formName').value='Manuell';
  resolveSlow({text:JSON.stringify({title:'Später',ingredients:['1 Ei'],steps:['Kochen']})}); await slow;
  assert($('#formName').value==='Manuell' && status().includes('beendet'), 'late result must not overwrite manual work');
  return 'photo import browser regressions passed';
})()

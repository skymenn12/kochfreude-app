// Run with src/index.html loaded in a browser; throws on regression.
(async () => {
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  const $=s=>document.querySelector(s);
  const fields=()=>[...document.querySelectorAll('#editorSteps textarea')];
  loadSelectedRecipe(); openEditor('edit');
  const existing=recipeSteps.slice();
  assert(JSON.stringify(fields().map(x=>x.value))===JSON.stringify(existing),'existing recipe must open with its original ordered steps');
  openEditor('new');
  assert(fields().length===1,'new recipe must show one separate step field');
  $('#formName').value='Testrezept'; $('#formIngredients').value='1 Ei';
  fields()[0].value='Erste Zeile\nZweite Zeile';
  $('#addEditorStep').click(); fields()[1].value='Zweiter Schritt';
  await $('#saveEditor').onclick();
  assert(JSON.stringify(recipes[0].steps)===JSON.stringify(['Erste Zeile\nZweite Zeile','Zweiter Schritt']),'save must preserve multiline step boundaries');
  loadSelectedRecipe(); openEditor('edit');
  assert(fields().length===2 && fields()[0].value==='Erste Zeile\nZweite Zeile','reopen must preserve steps and newlines');
  document.querySelectorAll('[data-remove-editor-step]')[0].click();
  assert(fields().length===1&&fields()[0].value==='Zweiter Schritt','remove must preserve remaining steps');
  await $('#saveEditor').onclick();
  assert(JSON.stringify(recipes[0].steps)===JSON.stringify(['Zweiter Schritt']),'save must persist removal');
  const file=new File(['image'],'recipe.jpg',{type:'image/jpeg'});
  const raw='Suppe\nZutaten\n2 Kartoffeln\nZubereitung\nKartoffeln kochen.';
  let resolveModel;
  window.Capacitor={Plugins:{Ocr:{recognize:async()=>({text:raw})},LocalLlm:{analyzeRecipe:()=>new Promise(r=>resolveModel=r)}}};
  const pending=openOcrReview(file,'photo');
  for(let i=0;i<100&&!resolveModel;i++)await new Promise(r=>setTimeout(r,10));
  assert(!!resolveModel && fields()[0].value==='Kartoffeln kochen.','OCR step must appear separately');
  fields()[0].value='Eigenes Rezept\nZweite Zeile'; fields()[0].dispatchEvent(new Event('input',{bubbles:true}));
  $('#addEditorStep').click(); fields()[1].value='Noch ein Schritt'; fields()[1].dispatchEvent(new Event('input',{bubbles:true}));
  resolveModel({text:JSON.stringify({title:'Suppe',ingredients:['2 Kartoffeln'],steps:['Kartoffeln kochen.']})});await pending;
  assert(JSON.stringify(fields().map(x=>x.value))===JSON.stringify(['Eigenes Rezept\nZweite Zeile','Noch ein Schritt']),'late AI result must not overwrite edits or added steps');
  await $('#saveEditor').onclick();
  assert(JSON.stringify(recipes[0].steps)===JSON.stringify(['Eigenes Rezept\nZweite Zeile','Noch ein Schritt'])&&recipes[0].extraImages.length===1&&recipes[0].importRaw===raw,'import save must retain steps, photo and OCR');
  loadSelectedRecipe();openEditor('edit');
  assert(fields().length===2&&fields()[0].value==='Eigenes Rezept\nZweite Zeile','imported recipe must reopen without splitting');
  return 'editor steps browser regressions passed';
})()
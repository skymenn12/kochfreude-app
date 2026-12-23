// Run in a browser with src/index.html loaded, using isolated localStorage.
(async () => {
  const $ = s => document.querySelector(s);
  const assert = (ok, msg) => { if (!ok) throw Error(msg); };
  const tick = () => new Promise(r => setTimeout(r, 20));
  // Reset through the app so its loaded storage snapshot stays in sync.
  recipes=[];
  saveLocal();
  ocrState={image:'',raw:'',kind:'link',sourceUrl:'https://example.test',lines:[],roles:[],regions:{},stage:'title',selected:[]};
  $('#ocrTitle').value='Importtest';
  $('#ocrIngredients').value='1 kg Kartoffeln\n250 ml Milch\n½ TL Salz\n1/4 EL Öl\nSalz nach Geschmack';
  $('#ocrSteps').value='Alles mischen.';
  $('#ocrImageAssignment').value='none';
  $('#acceptOcrReview').click();
  $('#saveEditor').click(); await tick();
  assert(JSON.parse(localStorage.getItem('kochfreude-recipes'))[0].ingredients.length===5,'import must save all ingredients');
  document.querySelector('[data-open="0"]').click();
  for(let i=0;i<4;i++) $('#plus').click();
  let rows=[...document.querySelectorAll('#ingredients .ingredient')].map(x=>[x.querySelector('b').textContent,x.querySelector('strong').textContent]);
  assert(JSON.stringify(rows)===JSON.stringify([['Kartoffeln','2 kg'],['Milch','500 ml'],['Salz','1 TL'],['Öl','0,5 EL'],['Salz nach Geschmack','']]),'scaled imported ingredients: '+JSON.stringify(rows));
  $('#editBtn').click();
  assert($('#formIngredients').value.includes('½ TL Salz') && $('#formIngredients').value.includes('1/4 EL Öl'),'editing must preserve fraction text');
  $('#cancelEditor').click();
  const legacy={name:'Alt',tag:'',servings:4,ingredients:[['Kartoffeln','1 kg'],['Milch','250 ml'],['½ TL Salz',''],['Salz nach Geschmack','']],steps:['Kochen']};
  localStorage.setItem('kochfreude-recipes',JSON.stringify([legacy]));
  loadLocal(); renderRecipes(); document.querySelector('[data-open="0"]').click();
  $('#servings').value='8'; $('#servings').dispatchEvent(new Event('input',{bubbles:true}));
  rows=[...document.querySelectorAll('#ingredients .ingredient')].map(x=>[x.querySelector('b').textContent,x.querySelector('strong').textContent]);
  assert(JSON.stringify(rows)===JSON.stringify([['Kartoffeln','2 kg'],['Milch','500 ml'],['Salz','1 TL'],['Salz nach Geschmack','']]),'legacy stored ingredients: '+JSON.stringify(rows));
  assert(JSON.parse(localStorage.getItem('kochfreude-recipes'))[0].ingredients[2][0]==='½ TL Salz','opening must not rewrite legacy storage');
  return 'portion scaling browser regressions passed';
})()
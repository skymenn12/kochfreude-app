(async()=>{
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const sample={name:'Kartoffelsuppe wie bei Oma',description:'Wärmend, einfach und gut vorzubereiten · 35 Minuten',meta:'35 Min. · 4 Portionen',tag:'Hausmannskost',icon:'🥔',titleImage:'',extraImages:[],checkedIngredients:[],activeStep:0};
 localStorage.setItem('kochfreude-recipes',JSON.stringify([sample,{name:'Andere'}]));loadLocal();selectedRecipeIndex=0;loadSelectedRecipe();
 assert($('#ingredients').textContent.includes('Kartoffeln')&&$('#steps').textContent.includes('Pürieren'),'legacy sample missing');
 assert(!recipes[0].ingredients&&!recipes[0].steps,'legacy record mutated');selectedRecipeIndex=1;loadSelectedRecipe();assert(!baseIngredients.length&&!recipeSteps.length,'other recipe inherited sample');
 for(const raw of [' {broken\n','{"recipes":[]}','null']){
  localStorage.setItem('kochfreude-recipes',raw);loadLocal();
  let failed=false;try{saveLocal()}catch(e){failed=true}assert(failed,'corrupt save not blocked');
  failed=false;try{restoreBackup({format:'loeffelweisheit-backup',version:1,recipes:[],settings:{}},'replace')}catch(e){failed=true}assert(failed,'corrupt restore not blocked');
  assert(localStorage.getItem('kochfreude-recipes')===raw,'raw overwritten');
  assert(document.body.textContent.includes('beschädigt'),'missing explicit error');
  assert(document.querySelector('#corruptDownload'),'missing raw download');
  let blob;const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{blob=b;return 'blob:test'};HTMLAnchorElement.prototype.click=function(){};
  $('#corruptDownload').click();URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click;
  assert(await blob.text()===raw,'download changed original data');
  addRequestedRecipeOnce();assert(localStorage.getItem('kochfreude-recipes')===raw,'seed overwrote corrupt data');
 }
 localStorage.setItem('kochfreude-recipes','[]');loadLocal();const get=Storage.prototype.getItem;
 Storage.prototype.getItem=function(k){if(k==='kochfreude-recipes')throw Error('blocked');return get.call(this,k)};
 loadLocal();Storage.prototype.getItem=get;assert(storageLocked&&$('#storageError').textContent.includes('nicht verfügbar'),'blocked storage not reported');
 localStorage.setItem('kochfreude-recipes','[]');loadLocal();const set=Storage.prototype.setItem;
 Storage.prototype.setItem=function(k,v){if(k==='kochfreude-recipes')throw Error('quota');return set.call(this,k,v)};
 let quota=false;try{saveLocal()}catch(e){quota=true}Storage.prototype.setItem=set;
 assert(quota&&storageLocked&&localStorage.getItem('kochfreude-recipes')==='[]','quota not safely reported');
 return 'upgrade protection regressions passed';
})()
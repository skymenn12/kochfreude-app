(async()=>{
 const assert=(x,m)=>{if(!x)throw Error(m)};
 const base={format:'loeffelweisheit-backup',version:1,settings:{sound:true},recipes:[]};
 const full={name:'Altes Rezept',ingredients:[['Fremdzutat','1 kg']],steps:['Fremder Schritt'],tag:'Alt'};
 const missing={name:'Unvollständig',tag:'Neu'};
 recipes=[full];saveLocal();selectedRecipeIndex=0;loadSelectedRecipe();
 restoreBackup({...base,recipes:[missing]},'replace');
 assert(!$('#ingredients').textContent.includes('Fremdzutat')&&!$('#steps').textContent.includes('Fremder Schritt'),'old detail leaked');
 assert(baseIngredients.length===0&&recipeSteps.length===0,'missing data not empty');
 openEditor('edit');assert(!$('#formIngredients').value&&!$('#formSteps').value,'old data leaked to editor');
 $('#saveEditor').click();await new Promise(r=>setTimeout(r,30));
 assert(!recipes[0].ingredients&&!recipes[0].steps,'incomplete recipe saved foreign data');
 $('#editorModal').classList.remove('open');
 recipes=[];saveLocal();restoreBackup({...base,recipes:[missing]},'merge');
 assert(!('createdAt' in recipes[0])&&!('updatedAt' in recipes[0]),'display changed backup content');
 restoreBackup({...base,recipes:[missing]},'merge');
 assert(recipes.length===1,'repeated merge duplicated recipe');
 loadLocal();loadSelectedRecipe();restoreBackup({...base,recipes:[missing]},'merge');
 assert(recipes.length===1,'repeated merge after reload duplicated recipe');
 showView('detail');
 const prior=localStorage.getItem('kochfreude-recipes'),set=Storage.prototype.setItem;
 Storage.prototype.setItem=function(k,v){if(k==='kochfreude-recipes')throw Error('quota');return set.call(this,k,v)};
 let failed=false;try{restoreBackup({...base,recipes:[]},'replace')}catch(e){failed=true}finally{Storage.prototype.setItem=set}
 assert(failed&&$('#detail').classList.contains('active')&&selectedRecipeIndex===0&&$('#detailName').textContent===missing.name&&localStorage.getItem('kochfreude-recipes')===prior,'empty restore failure did not restore detail state');
 restoreBackup({...base,recipes:[]},'replace');
 assert($('#recipes').classList.contains('active')&&!$('#detail').classList.contains('active'),'empty restore did not leave detail');
 assert(selectedRecipeIndex===-1&&baseIngredients.length===0&&recipeSteps.length===0&&extraImages.length===0,'empty restore retained selection');
 assert(!$('#detailName').textContent&&!$('#ingredients').textContent&&!$('#steps').textContent,'empty restore retained detail');
 return 'backup state browser regressions passed';
})()
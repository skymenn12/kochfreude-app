(async()=>{
 const assert=(x,m)=>{if(!x)throw Error(m)};
 const image='data:image/png;base64,aGVsbG8=';
 const old={name:'Alt',tag:'Haus',ingredients:[['Mehl','1 kg']],steps:['Rühren'],titleImage:image,extraImages:[image]};
 recipes=[old];timerSettings={sound:true,vibration:true,volume:.22,style:'beep'};saveLocal();saveTimerSettings();
 const before=[localStorage.getItem('kochfreude-recipes'),localStorage.getItem('loeffelweisheit-settings')], beforeMemory=JSON.stringify(recipes);
 const base={format:'loeffelweisheit-backup',version:1,recipes:[],settings:{sound:false}};
 const bad={...base,recipes:[{name:'bad',createdAt:'not a date'}]};
 let rejected=false;try{restoreBackup(bad,'replace')}catch(e){rejected=true}assert(rejected,'invalid date accepted');
 assert(localStorage.getItem('kochfreude-recipes')===before[0]&&localStorage.getItem('loeffelweisheit-settings')===before[1]&&JSON.stringify(recipes)===beforeMemory,'invalid date modified data');
 const payload='<img src=x onerror="window.__xss=1">';
 restoreBackup({...base,recipes:[{name:payload,tag:payload,description:payload,icon:payload,ingredients:[[payload,payload]],steps:[payload]}]},'replace');
 await new Promise(r=>setTimeout(r,100));assert(!window.__xss&&!document.querySelector('#recipeList img, #ingredients img, #steps img'),'injected markup rendered');
 const unsafe='https://evil.invalid/x" onerror="window.__xss=1';
 restoreBackup({...base,recipes:[{name:'x',titleImage:unsafe}]},'replace');
 assert(recipes[0].titleImage===unsafe&&!document.querySelector('#recipeList img')&&document.querySelector('#recipeList').textContent.includes('nicht angezeigt'),'unsafe image must be preserved without rendering');
 const set=Storage.prototype.setItem;
 let snapshot=[localStorage.getItem('kochfreude-recipes'),localStorage.getItem('loeffelweisheit-settings')], writes=[];
 Storage.prototype.setItem=function(k,v){writes.push(k);return set.call(this,k,v)};
 try{restoreBackup({...base,recipes:[old]},'replace')}finally{Storage.prototype.setItem=set}
 assert(writes.length===1&&writes[0]==='kochfreude-recipes'&&localStorage.getItem('loeffelweisheit-settings')===snapshot[1]&&timerSettings.sound,'restore must only write recipes and preserve settings');
 snapshot=[localStorage.getItem('kochfreude-recipes'),localStorage.getItem('loeffelweisheit-settings')];
 Storage.prototype.setItem=function(k,v){throw Error('storage unavailable')};
 rejected=false;try{restoreBackup({...base,recipes:[{...old,name:'new'}]},'replace')}catch(e){rejected=true}finally{Storage.prototype.setItem=set}
 assert(rejected&&localStorage.getItem('kochfreude-recipes')===snapshot[0]&&localStorage.getItem('loeffelweisheit-settings')===snapshot[1],'failed write changed storage');
 const render=window.renderRecipes;window.renderRecipes=()=>{throw Error('render failed')};
 rejected=false;try{restoreBackup({...base,recipes:[old]},'replace')}catch(e){rejected=true}finally{window.renderRecipes=render}
 assert(rejected&&localStorage.getItem('kochfreude-recipes')===snapshot[0]&&localStorage.getItem('loeffelweisheit-settings')===snapshot[1],'render failure modified storage');
 let attempts=0, message='';
 Storage.prototype.setItem=function(k,v){if(++attempts===1){set.call(this,k,v);throw Error('write uncertain')}throw Error('rollback failed')};
 try{restoreBackup({...base,recipes:[{...old,name:'new'}]},'replace')}catch(e){message=e.message}finally{Storage.prototype.setItem=set}
 assert(message.includes('nicht vollständig zurückgesetzt'),'rollback failure not reported');
 set.call(localStorage,'kochfreude-recipes',snapshot[0]);
 return 'backup security browser regressions passed';
})()
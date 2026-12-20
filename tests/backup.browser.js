// Run with src/index.html in an isolated browser origin; modifies its localStorage.
(async()=>{
 const $=s=>document.querySelector(s), assert=(v,m)=>{if(!v)throw Error(m)}, tick=()=>new Promise(r=>setTimeout(r,60));
 const img='data:image/png;base64,aGVsbG8=';
 const original={name:'Alt',tag:'Haus',ingredients:[['Mehl','1 kg']],steps:['Rühren'],titleImage:img,extraImages:[img],checkedIngredients:[0],activeStep:0,custom:'bewahren'};
 const incoming={name:'Neu',tag:'',ingredients:[['Ei','1']],steps:['Kochen'],titleImage:img,extraImages:[img]};
 recipes=[original];timerSettings={sound:false,vibration:true,volume:.22,style:'beep',title:'Ton'};saveLocal();saveTimerSettings();renderRecipes();
 $('#settingsBtn').click();assert($('#settingsModal #backupExport'),'backup entry missing in settings');
 let savedBlob, savedUrl=URL.createObjectURL, savedClick=HTMLAnchorElement.prototype.click;
 URL.createObjectURL=b=>{savedBlob=b;return savedUrl.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};
 $('#backupExport').click();HTMLAnchorElement.prototype.click=savedClick;URL.createObjectURL=savedUrl;
 const backup=JSON.parse(await savedBlob.text());assert(backup.recipes[0].extraImages[0]===img&&backup.recipes[0].custom==='bewahren'&&!backup.settings.sound,'export lost data');
 const upload=async(data,mode,accept=true)=>{let dt=new DataTransfer();dt.items.add(new File([data],'sicherung.json',{type:'application/json'}));$('#backupFile').files=dt.files;document.querySelector(`input[name=backupMode][value=${mode}]`).checked=true;window.confirm=()=>accept;$('#backupRestore').click();await tick()};
 const before=localStorage.getItem('kochfreude-recipes');
 await upload('{bad','replace');assert(localStorage.getItem('kochfreude-recipes')===before&&$('#backupStatus').textContent.includes('beschädigt'),'corruption must not write');
 await upload(JSON.stringify({...backup,recipes:[{name:'bad',steps:42}]}),'replace');assert(localStorage.getItem('kochfreude-recipes')===before,'invalid structure must not write');
 await upload(JSON.stringify({...backup,recipes:[incoming]}),'replace',false);assert(localStorage.getItem('kochfreude-recipes')===before,'cancel must not write');
 await upload(JSON.stringify({...backup,recipes:[original,incoming]}),'merge');assert(recipes.length===2&&recipes[1].name==='Neu'&&!timerSettings.sound,'merge failed');
 await upload(JSON.stringify(backup),'replace');assert(recipes.length===1&&recipes[0].titleImage===img&&!timerSettings.sound,'replace failed');
 const stable=localStorage.getItem('kochfreude-recipes'),set=Storage.prototype.setItem;
 Storage.prototype.setItem=function(k,v){if(k==='kochfreude-recipes')throw new DOMException('full','QuotaExceededError');return set.call(this,k,v)};
 await upload(JSON.stringify({...backup,recipes:[incoming]}),'replace');Storage.prototype.setItem=set;
 assert(localStorage.getItem('kochfreude-recipes')===stable&&$('#backupStatus').textContent.includes('fehlgeschlagen'),'quota failure changed data');
 await upload(JSON.stringify({...backup,recipes:[]}),'replace');loadLocal();assert(recipes.length===0,'empty restore must survive reload');
 return 'backup browser regressions passed';
})()
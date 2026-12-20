(async()=>{
 const assert=(x,m)=>{if(!x)throw Error(m)};
 const avif='data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAKgAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAMm1kYXQSAAoIGAAGiAhoNCAyHBTHh4ZlAgggnlAAAABIWtlc1jIgMQsbXgqRN4A=';
 const svg='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" onload="parent.__svgXss=1"><script>parent.__svgXss=1</script></svg>');
 const unknown='data:image/x-legacy;base64,YWJj';
 const malicious='https://invalid.example/x" onerror="window.__svgXss=1';
 const legacy={name:'Alt',tag:'Haus',ingredients:[['Mehl','1 kg']],steps:['Rühren'],titleImage:svg,extraImages:[avif,svg,unknown,malicious]};
 recipes=[legacy];saveLocal();
 const backup=JSON.parse(JSON.stringify(makeBackup()));
 restoreBackup(backup,'replace');
 assert(recipes[0].titleImage===svg&&JSON.stringify(recipes[0].extraImages)===JSON.stringify(legacy.extraImages),'restore corrupted images');
 assert(makeBackup().recipes[0].titleImage===svg&&JSON.stringify(makeBackup().recipes[0].extraImages)===JSON.stringify(legacy.extraImages),'export corrupted images');
 assert(document.querySelector('#recipeList').textContent.includes('nicht angezeigt'),'unsupported title not labeled');
 assert(document.querySelectorAll('#stepImages img').length===1&&document.querySelector('#stepImages img').getAttribute('src')===avif,'AVIF not rendered or unsafe images rendered');
 await new Promise(r=>setTimeout(r,100));assert(document.querySelector('#stepImages img').naturalWidth===1,'AVIF did not decode');
 assert(document.querySelector('#stepImages').textContent.includes('nicht angezeigt'),'unsupported extras not labeled');
 openEditor('edit');
 assert(document.querySelectorAll('#imagePreviewRow [data-remove-image]').length===4,'editor dropped unsupported image entries');
 assert(document.querySelector('#imagePreviewRow').textContent.includes('nicht angezeigt'),'editor lacks unsupported label');
 $('#saveEditor').click();await new Promise(r=>setTimeout(r,100));
 assert(recipes[0].titleImage===svg&&JSON.stringify(recipes[0].extraImages)===JSON.stringify(legacy.extraImages),'editor changed unsupported images');
 await new Promise(r=>setTimeout(r,100));assert(!window.__svgXss,'unsafe image executed');
 return 'legacy image browser regressions passed';
})()
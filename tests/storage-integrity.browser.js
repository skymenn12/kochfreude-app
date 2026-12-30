// Execute on a fresh isolated HTTP origin, NEVER on an origin with user data.
// This is an expression for browser-harness' js(); see the parent report for invocation.
(async () => {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  assert(location.protocol === 'http:' && location.hostname === '127.0.0.1', 'Requires isolated loopback HTTP origin');
  assert(localStorage.length === 0, 'Origin is not empty; refusing to alter existing storage');
  const key = 'kochfreude-recipes', marker = 'loeffelweisheit-famichiki-added-v1';
  const failures = [], frames = [];
  const frame = () => new Promise((resolve, reject) => {
    const f = document.createElement('iframe'); frames.push(f);
    f.onload = async () => { try { await f.contentWindow.storageInitialization; resolve(f.contentWindow); } catch (e) { reject(e); } };
    f.onerror = () => reject(Error('Application iframe failed to load'));
    f.src = '/src/index.html'; document.body.appendChild(f);
  });
  const run = async (name, fn) => {
    try { await fn(); console.log('PASS ' + name); }
    catch (e) { failures.push(name + ': ' + (e.stack || e)); console.error('FAIL ' + failures.at(-1)); }
    finally { frames.splice(0).forEach(f => f.remove()); localStorage.clear(); }
  };
  await run('corrupt recipe entry preserves downloadable raw data', async () => {
    const raw = '[null]'; localStorage.setItem(key, raw); localStorage.setItem(marker, '1');
    const w = await frame();
    assert(w.document.querySelector('#storageError'), 'No recovery UI for [null] on startup');
    assert(w.document.querySelector('#corruptDownload'), 'Raw data download missing');
    let blob;
    const create = w.URL.createObjectURL, click = w.HTMLAnchorElement.prototype.click;
    try {
      w.URL.createObjectURL = b => { blob = b; return 'blob:test'; };
      w.HTMLAnchorElement.prototype.click = function () {};
      w.document.querySelector('#corruptDownload').click();
    } finally { w.URL.createObjectURL = create; w.HTMLAnchorElement.prototype.click = click; }
    assert(blob && await blob.text() === raw, 'Download must preserve exact original bytes');
    let blocked = false; try { w.saveLocal(); } catch (_) { blocked = true; }
    assert(blocked, 'Saving corrupt data must be blocked');
    assert(localStorage.getItem(key) === raw, 'Original corrupt data was overwritten');
  });
  await run('stale instance must not overwrite newer recipe data', async () => {
    localStorage.setItem(key, JSON.stringify([{name:'Ausgang',tag:''}]));
    localStorage.setItem(marker, '1');
    const a = await frame(), b = await frame();
    // Same task: no storage event can update B between A's write and B's write.
    a.eval("recipes[0].name='Neuer Stand';saveLocal()");
    const newer = localStorage.getItem(key);
    let blocked = false;
    try { b.eval("recipes[0].name='Veralteter Stand';saveLocal()"); } catch (_) { blocked = true; }
    assert(localStorage.getItem(key) === newer, 'Stale instance overwrote newer data');
    assert(blocked || b.document.querySelector('#storageError'), 'Conflict must be visible or explicitly rejected');
  });
  await run('corruption after edit exports exact storage and separate working copy', async () => {
    localStorage.setItem(key, JSON.stringify([{name:'Ausgang',tag:''}]));
    localStorage.setItem(marker, '1');
    const w = await frame();
    w.eval("recipes[0].name='Ungesicherte Änderung'");
    const raw = '  [null]  '; localStorage.setItem(key, raw);
    try { w.saveLocal(); } catch (_) {}
    assert(localStorage.getItem(key) === raw, 'Corrupt storage overwritten');
    const original = w.document.querySelector('#corruptDownload');
    const working = w.document.querySelector('#workingDownload');
    assert(original && working, 'Both recovery downloads must be available');
    const blobs = [], anchorEvents = [];
    w.document.addEventListener('click', e => { if (e.target.tagName === 'A') { anchorEvents.push(e.target.download); e.preventDefault(); } });
    const create = w.URL.createObjectURL;
    try {
      w.URL.createObjectURL = b => { blobs.push(b); return 'blob:test'; };
      original.click(); working.click();
    } finally { w.URL.createObjectURL = create; }
    assert(anchorEvents.length === 2, 'Recovery download clicks must not be blocked by the storage lock');
    assert(await blobs[0].text() === raw, 'Original must be byte-exact');
    assert(JSON.parse(await blobs[1].text())[0].name === 'Ungesicherte Änderung', 'Working copy must retain edits');
  });
  if (failures.length) throw Error(failures.join('\n\n'));
  return 'storage integrity regressions passed';
})()
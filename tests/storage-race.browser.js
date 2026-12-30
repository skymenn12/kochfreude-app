// Run only with the isolated runner: xvfb-run -a ./node_modules/.bin/electron tests/storage-race-runner.cjs
// If the host's Electron SUID sandbox is not configured, an isolated CI host may
// require --no-sandbox before the script path. Do not use that workaround on untrusted content.
// This test needs a blank origin and is not compatible with run-isolated-browser.js,
// which loads the app before the test. The dedicated runner uses a fresh in-memory
// Electron session and a random loopback port; it does not test Android WebView.
(async () => {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  assert(location.hostname === '127.0.0.1' && location.pathname === '/__test_blank__', 'Requires isolated blank loopback origin');
  assert(localStorage.length === 0, 'Origin is not empty; refusing to alter storage');
  assert(navigator.locks && typeof navigator.locks.request === 'function', 'Web Locks unavailable: cannot exercise cooperative locking');
  const key = 'kochfreude-recipes', marker = 'loeffelweisheit-famichiki-added-v1';
  const frames = [];
  const frame = () => new Promise((resolve, reject) => {
    const f = document.createElement('iframe'); frames.push(f);
    f.onload = async () => { try { await f.contentWindow.storageInitialization; resolve(f.contentWindow); } catch (e) { reject(e); } }; f.onerror = () => reject(Error('Application iframe failed to load'));
    f.src = '/src/index.html'; document.body.appendChild(f);
  });
  try {
    localStorage.setItem(key, JSON.stringify([{name:'Ausgang',tag:''}]));
    localStorage.setItem(marker, '1');
    const a = await frame(), b = await frame();
    a.eval("recipes[0].name='Änderung A'");
    b.eval("recipes[0].name='Änderung B'");
    // Interleave B inside A's actual storage read: A has captured the old value,
    // but its save has not returned or written. The real getItem result is unchanged.
    // A correct asynchronous Web Lock around read/check/write queues B until A
    // finishes; B then must reject the stale state rather than silently overwrite.
    const original = a.Storage.prototype.getItem;
    let entered = false, bResult;
    a.Storage.prototype.getItem = function(k) {
      const value = original.call(this, k);
      if (k === key && !entered) {
        entered = true;
        try { bResult = Promise.resolve(b.saveLocal()).then(() => 'saved', () => 'rejected'); }
        catch (_) { bResult = Promise.resolve('rejected'); }
      }
      return value;
    };
    let aResult;
    try {
      try { aResult = await Promise.resolve(a.saveLocal()).then(() => 'saved', () => 'rejected'); }
      catch (_) { aResult = 'rejected'; }
    } finally { a.Storage.prototype.getItem = original; }
    assert(entered && bResult, 'Interleaving did not occur inside A’s read');
    bResult = await bResult;
    const stored = JSON.parse(localStorage.getItem(key))[0].name;
    assert(!(aResult === 'saved' && bResult === 'saved'), `Both overlapping saves reported success; persisted ${stored}, so one edit was lost`);
    assert((aResult === 'saved' && stored === 'Änderung A') || (bResult === 'saved' && stored === 'Änderung B'), `Successful edit not persisted: A=${aResult}, B=${bResult}, stored=${stored}`);
    return `Overlapping saves: A=${aResult}, B=${bResult}, persisted=${stored}`;
  } finally { frames.forEach(f => f.remove()); localStorage.clear(); }
})()
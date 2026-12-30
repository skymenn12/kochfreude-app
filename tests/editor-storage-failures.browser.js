// Run only with the isolated browser runner. All recipe data is synthetic.
(async () => {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  assert(location.protocol === 'http:' && location.hostname === '127.0.0.1', 'Requires isolated loopback HTTP origin');
  const html = await (await fetch('/src/index.html')).text();
  const recipe = {name:'Test Original', description:'Nur Testdaten', tag:'Test', ingredients:[['Ei','1']], steps:['Verrühren'], servings:2};
  const original = JSON.stringify([recipe]);
  const failures = [];
  async function run(name, action, expectedType) {
    const key = 'editor-storage-test-' + crypto.randomUUID();
    assert(localStorage.getItem(key) === null, 'Test storage key already exists');
    let frame;
    try {
      localStorage.setItem(key, original);
      frame = document.createElement('iframe');
      // Map the application's storage key to a unique synthetic fixture; fail only writes
      // to that key after startup. Other application data is never read or overwritten.
      const setup = `<base href="/src/"><script>
        const nativeGet = Storage.prototype.getItem, nativeSet = Storage.prototype.setItem;
        const fixtureKey = ${JSON.stringify(key)};
        window.failRecipeWrite = false; window.failedWrites = 0;
        Storage.prototype.getItem = function(k) {
          if (k === 'kochfreude-recipes') return nativeGet.call(this, fixtureKey);
          if (k === 'loeffelweisheit-famichiki-added-v1') return '1';
          return null;
        };
        Storage.prototype.setItem = function(k, v) {
          if (k === 'kochfreude-recipes') {
            if (window.failRecipeWrite) { window.failedWrites++; throw new DOMException('Simulated full storage', 'QuotaExceededError'); }
            return nativeSet.call(this, fixtureKey, v);
          }
        };
      <\/script>`;
      frame.srcdoc = html.replace(/<head[^>]*>/i, match => match + setup);
      await new Promise((resolve, reject) => { frame.onload = resolve; frame.onerror = reject; document.body.appendChild(frame); });
      const w = frame.contentWindow, d = w.document;
      await w.storageInitialization;
      assert(d.querySelector('#editBtn') && !d.querySelector('#storageError'), 'Application did not start with the fixture');
      assert(localStorage.getItem(key) === original, 'Startup altered fixture');
      d.querySelector('#editBtn').click();
      assert(d.querySelector('#editorModal').classList.contains('open'), 'Editor did not open');
      const toasts = [];
      const observer = new w.MutationObserver(() => toasts.push(d.querySelector('#toast').textContent));
      observer.observe(d.querySelector('#toast'), {childList:true, characterData:true, subtree:true});
      const errors = [];
      // The app intentionally rethrows this error after locking storage. Record every
      // uncaught error/rejection; suppress browser reporting only for that exact error.
      const expectedError = 'Speichern fehlgeschlagen; die gespeicherten Daten wurden nicht verändert.';
      w.addEventListener('error', e => {
        errors.push({type:'error', message:e.error instanceof w.Error ? e.error.message : e.message});
        if (expectedType === 'error' && e.error instanceof w.Error && e.error.message === expectedError) e.preventDefault();
      });
      w.addEventListener('unhandledrejection', e => {
        errors.push({type:'unhandledrejection', message:e.reason instanceof w.Error ? e.reason.message : String(e.reason)});
        if (expectedType === 'unhandledrejection' && e.reason instanceof w.Error && e.reason.message === expectedError) e.preventDefault();
      });
      w.failRecipeWrite = true;
      await action(w, d);
      await new Promise(resolve => setTimeout(resolve, 50));
      observer.disconnect();
      assert(w.failedWrites === 1, 'Expected one actual attempted recipe write');
      assert(localStorage.getItem(key) === original, 'Stored original bytes changed after failed write');
      assert(errors.length === 1 && errors[0].type === expectedType && errors[0].message === expectedError,
        'Expected exactly the rethrown storage error, got: ' + JSON.stringify(errors));
      const panel = d.querySelector('#storageError');
      assert(panel, 'Storage failure panel missing');
      const visible = element => {
        for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
          const style = w.getComputedStyle(node);
          if (style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0) return false;
        }
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 && rect.left < w.innerWidth && rect.top < w.innerHeight;
      };
      assert(visible(panel), 'Storage failure panel must be visible in the viewport');
      assert(d.querySelector('#editorModal').classList.contains('open'), 'Editor must not close as if operation succeeded');
      assert(!toasts.some(t => /gespeichert|gelöscht/i.test(t)), 'A success toast was shown: ' + toasts.join(', '));
      const button = d.querySelector('#workingDownload');
      assert(button && panel.contains(button), 'Unsaved working copy download missing from panel');
      button.scrollIntoView({block:'center', inline:'center'});
      assert(visible(button) && !button.disabled && !button.closest('[inert]'), 'Download button must be visible and enabled');
      const rect = button.getBoundingClientRect();
      const x = Math.max(0, rect.left) + (Math.min(w.innerWidth, rect.right) - Math.max(0, rect.left)) / 2;
      const y = Math.max(0, rect.top) + (Math.min(w.innerHeight, rect.bottom) - Math.max(0, rect.top)) / 2;
      const hit = d.elementFromPoint(x, y);
      assert(hit && (hit === button || button.contains(hit)), 'Download button must receive pointer hit testing');
      let blob, download;
      const create = w.URL.createObjectURL;
      w.URL.createObjectURL = b => { blob = b; return 'blob:test'; };
      d.addEventListener('click', e => { if (e.target.tagName === 'A') { download = e.target.download; e.preventDefault(); } });
      // The isolated executeJavaScript harness cannot emit trusted OS input. Dispatch
      // at the hit-tested element; the anchor download itself is intercepted below.
      try { hit.dispatchEvent(new w.MouseEvent('click', {bubbles:true, cancelable:true, clientX:x, clientY:y})); }
      finally { w.URL.createObjectURL = create; }
      await new Promise(resolve => setTimeout(resolve, 50));
      assert(errors.length === 1 && errors[0].type === expectedType && errors[0].message === expectedError,
        'Unexpected error during download: ' + JSON.stringify(errors));
      assert(blob && download === 'kochfreude-arbeitsstand.json', 'Working copy download was not triggered');
      const working = JSON.parse(await blob.text());
      await action.check(working);
      console.log('PASS ' + name);
    } catch (e) { failures.push(name + ': ' + (e.stack || e)); }
    finally { if (frame) frame.remove(); localStorage.removeItem(key); }
  }
  const edit = async (w, d) => {
    const field = d.querySelector('#formName');
    field.value = 'Test Ungespeichert'; field.dispatchEvent(new w.Event('input', {bubbles:true}));
    d.querySelector('#saveEditor').click();
  };
  edit.check = working => assert(working.length === 1 && working[0].name === 'Test Ungespeichert' && working[0].steps[0] === 'Verrühren', 'Working copy must retain edited recipe');
  const remove = async (w, d) => {
    let confirmations = 0;
    w.confirm = () => { confirmations++; return true; };
    d.querySelector('#deleteFromEditor').click();
    assert(confirmations === 2, 'Both deletion confirmations must be accepted');
  };
  remove.check = working => assert(Array.isArray(working) && working.length === 0, 'Working copy must reflect attempted deletion');
  // Save uses an async handler; delete throws synchronously from its click handler.
  await run('editor save storage failure', edit, 'unhandledrejection');
  await run('delete storage failure', remove, 'error');
  if (failures.length) throw Error(failures.join('\n\n'));
  return 'editor and delete storage-failure regressions passed';
})()
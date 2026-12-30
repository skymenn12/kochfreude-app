'use strict';
const CHUNK = 48 * 1024;
function payload() {
  return JSON.stringify({format:'kochfreude-saf-test', synthetic:true, text:'Nur Testdaten – ä 🌻 '.repeat(6000), end:'SAF-TEST-ENDE'});
}
async function run(mode, plugin, report) {
  const bytes = new TextEncoder().encode(payload());
  if (bytes.length <= 65536) throw new Error('Testdaten zu klein');
  let token;
  try {
    token = (await plugin.begin()).token;
    for (let offset=0, index=0; offset<bytes.length; offset+=CHUNK, index++) {
      const part = bytes.subarray(offset, offset+CHUNK);
      let binary = '';
      for (let i=0; i<part.length; i++) binary += String.fromCharCode(part[i]);
      await plugin.append({token, index, data:btoa(binary)});
    }
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    report(`${bytes.length} synthetische UTF-8-Bytes vorbereitet. Dateidialog geöffnet: ${mode === 'cancel' ? 'bitte abbrechen' : 'bitte neue Datei speichern'}.`);
    const result = await plugin.save({token, filename:'kochfreude-saf-test-synthetisch.json', mime:'application/json', length:bytes.length, sha256});
    if (mode === 'cancel' && result.status !== 'cancelled') throw new Error('Erwartet: cancelled; erhalten: ' + JSON.stringify(result));
    if (mode === 'save' && result.status !== 'saved') throw new Error('Erwartet: saved; erhalten: ' + JSON.stringify(result));
    report(mode === 'cancel' ? 'PASS: Abbrechen zurückgemeldet.' : `PASS: gespeichert; plugin-Rücklesen: ${result.verified ? 'bytegenau bestätigt' : 'nicht verfügbar'}. Bytes: ${bytes.length}.`);
  } catch (e) {
    if (token) { try { await plugin.abort({token}); } catch (_) {} }
    report('FEHLER: ' + (e.message || String(e)));
  }
}
if (typeof document !== 'undefined') {
  let busy = false;
  const buttons = [document.getElementById('cancel'), document.getElementById('save')];
  const report = text => { document.getElementById('status').textContent = text; };
  buttons.forEach((button, i) => button.addEventListener('click', async () => {
    if (busy) return;
    const plugin = window.Capacitor?.Plugins?.BackupExport;
    if (!plugin) { report('FEHLER: Native Capacitor-Bridge nicht verfügbar.'); return; }
    busy = true; buttons.forEach(b => b.disabled = true);
    try { await run(i ? 'save' : 'cancel', plugin, report); }
    finally { busy = false; buttons.forEach(b => b.disabled = false); }
  }));
}
if (typeof module !== 'undefined') module.exports = {payload, run, CHUNK};

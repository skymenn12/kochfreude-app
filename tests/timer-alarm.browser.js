// Run in a browser with src/index.html loaded and isolated localStorage.
(async () => {
  const $ = s => document.querySelector(s);
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const tick = () => new Promise(resolve => setTimeout(resolve, 40));
  const calls = [];
  let active = false;
  window.Capacitor = {Plugins: {Alarm: {
    pickSound: async options => { calls.push(['pick', options]); return {cancelled:false, uri:'content://test/tone', title:'Testton'}; },
    start: async options => { calls.push(['start', options]); active = true; },
    stop: async () => { calls.push(['stop']); active = false; },
    status: async () => ({active})
  }}};
  $('#settingsBtn').click(); $('#timerSoundPicker').click(); await tick();
  assert(JSON.parse(localStorage.getItem('loeffelweisheit-settings')).uri === 'content://test/tone', 'tone selection must persist');
  $('#doneSettings').click();
  document.querySelector('[data-open="0"]').click();
  startStepTimer('1 Sekunden', 0); timerEnd=Date.now()-1; updateTimer(); updateTimer(); await tick();
  assert(calls.filter(c=>c[0]==='start').length===1 && active, 'expiry starts exactly one alarm');
  const stops = calls.filter(c=>c[0]==='stop').length;
  document.querySelector('[data-step="0"]').click(); await tick();
  assert(active && calls.filter(c=>c[0]==='stop').length===stops, 'choosing another step must not stop active alarm');
  showView('recipes'); await tick();
  const globalStop = $('#globalAlarmStop');
  assert(globalStop && globalStop.getClientRects().length && getComputedStyle(globalStop).visibility !== 'hidden', 'alarm stop must be visible outside detail view');
  globalStop.click(); await tick();
  assert(!active && calls.filter(c=>c[0]==='stop').length===stops+1, 'explicit stop must stop alarm');
  active=true; document.dispatchEvent(new Event('visibilitychange')); await tick();
  assert(globalStop.getClientRects().length, 'active native alarm must expose stop after resume');
  globalStop.click(); await tick();
  assert(!active && !globalStop.getClientRects().length, 'recovered alarm must be stoppable');
  delete window.Capacitor;
  let pulses=0;
  window.AudioContext=class { constructor(){this.currentTime=0;this.destination={}} createOscillator(){return {frequency:{},connect(){},start(){pulses++},stop(){}}} createGain(){return {gain:{setValueAtTime(){}},connect(){}}} close(){return Promise.resolve()} };
  startStepTimer('1 Sekunden', 0); timerEnd=Date.now()-1; updateTimer();
  startStepTimer('1 Sekunden', 1); showView('recipes');
  await new Promise(resolve=>setTimeout(resolve,1600));
  assert(pulses>=2 && globalStop.getClientRects().length, 'browser alarm must repeat through step changes and navigation');
  globalStop.click(); const stoppedAt=pulses;
  await new Promise(resolve=>setTimeout(resolve,1600));
  assert(pulses===stoppedAt && !globalStop.getClientRects().length, 'browser alarm must stop only on explicit stop');
  return 'timer alarm browser regressions passed';
})()
# Run with: browser-harness < tests/run-browser-harness.py
# Uses isolated tabs and clears localStorage in the file:// origin. Do not run
# against a browser profile whose file:// localStorage contains valued data.
from pathlib import Path
import time

root = Path.cwd()
tests = sorted((root / 'tests').glob('*.browser.js'))
if not tests:
    raise SystemExit('No browser tests found; run from the project root')
failures = []
for test in tests:
    try:
        new_tab((root / 'src/index.html').as_uri())
        wait_for_load()
        js('localStorage.clear();location.reload()')
        wait_for_load()
        script = test.read_text(encoding='utf-8')
        js('window.__testResult={state:"running"};Promise.resolve().then(()=>'
           + script + ').then(v=>window.__testResult={state:"passed",value:String(v)},'
           'e=>window.__testResult={state:"failed",value:String(e.stack||e)});"started"')
        result = {'state': 'running'}
        for _ in range(120):
            time.sleep(.25)
            result = js('window.__testResult')
            if result['state'] != 'running':
                break
        print(test.name, result, flush=True)
        if result['state'] != 'passed':
            failures.append(test.name)
    except Exception as e:
        print(test.name, 'ERROR', str(e), flush=True)
        failures.append(test.name)
if failures:
    raise SystemExit('Failed or timed out: ' + ', '.join(failures))
print('All browser regressions passed', flush=True)

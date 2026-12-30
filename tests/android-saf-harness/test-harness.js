'use strict';
const assert = require('node:assert/strict');
const {createHash, webcrypto} = require('node:crypto');
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const {run, payload, CHUNK} = require('./harness.js');
(async () => {
  for (const mode of ['cancel','save']) {
    const chunks=[]; const reports=[]; let aborted=false;
    const plugin={
      async begin(){return {token:'test-token'}},
      async append({token,index,data}) {assert.equal(token,'test-token');assert.equal(index,chunks.length);assert.ok(data.length<=90000);chunks.push(Buffer.from(data,'base64'));},
      async save({token,filename,mime,length,sha256}) {
        assert.equal(token,'test-token'); assert.equal(filename,'kochfreude-saf-test-synthetisch.json'); assert.equal(mime,'application/json');
        const bytes = Buffer.concat(chunks);
        assert.equal(length,bytes.length); assert.match(sha256,/^[0-9a-f]{64}$/);
        assert.equal(sha256,createHash('sha256').update(bytes).digest('hex'));
        return mode==='cancel'?{status:'cancelled'}:{status:'saved',verified:true};
      },
      async abort(){aborted=true}
    };
    await run(mode,plugin,s=>reports.push(s));
    const bytes=Buffer.concat(chunks);
    assert.ok(bytes.length>65536);assert.ok(chunks.length>1);assert.ok(chunks.every(x=>x.length<=CHUNK));
    assert.equal(bytes.toString('utf8'),payload());assert.equal(JSON.parse(bytes).end,'SAF-TEST-ENDE');assert.match(reports.at(-1),/^PASS:/);assert.equal(aborted,false);
    console.log(mode,bytes.length,'bytes',chunks.length,'chunks',reports.at(-1));
  }
  let aborted=false, reports=[];
  await run('save',{begin:async()=>({token:'x'}),append:async()=>{throw Error('test failure')},abort:async()=>{aborted=true}},s=>reports.push(s));
  assert.ok(aborted);assert.match(reports.at(-1),/^FEHLER:/);
  console.log('failure cleanup: PASS');
})().catch(e=>{console.error(e);process.exit(1)});

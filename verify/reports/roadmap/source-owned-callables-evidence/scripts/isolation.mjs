import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {verify} from '../../../../index.mjs';
import {compile,parse} from '../../../../source.mjs';
import {phases,obligation} from '../../../../proofs.mjs';

// A local ordinary-source unit, with retained nonescaping captures from two
// activations. No function is returned, passed as an input, or stored in a field.
const source=`// ensures result
function fixture(){
  let slot; let first; let second;
  const create=()=>{let count=0; slot=()=>{count+=1; return count;};};
  create(); first=slot;
  create(); second=slot;
  const a=first(); const b=first(); const c=second();
  return a===1 && b===2 && c===1 && first!==second;
}`;
const sha=s=>createHash('sha256').update(s).digest('hex');
const t=compile([parse('owned/isolation-retained.js',source)]).targets[0];
const queries=phases(t).map(([p,i])=>obligation(t,p,i));
const report=await verify(source,{file:'owned/isolation-retained.js',timeoutMs:30_000});
assert.equal(report.outcomes[0].status,'verified',JSON.stringify(report));
const fn=Function(`${source};return fixture;`)(), native=[fn(),fn()];assert.deepEqual(native,[true,true]);
await writeFile(new URL('../acceptance/sources/isolation-retained.js',import.meta.url),source);
await writeFile(new URL('../acceptance/queries/isolation-retained.json',import.meta.url),JSON.stringify(queries,null,2)+'\n');
const receipt={sourceSha256:sha(source),postSha256:sha(JSON.stringify(t.postconditions)),report,native,
  scope:'Local retained captures with no escaping returns or inputs. Not a complete lifecycle factory proof.'};
await writeFile(new URL('../isolation.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt,null,2));

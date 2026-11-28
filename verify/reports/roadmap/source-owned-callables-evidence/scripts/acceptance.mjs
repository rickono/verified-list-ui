// Run through scripts/run.py. Writes source bytes, actual queries, complete
// reports and independent native observations; no effect input or source gate.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {verify,verifyFile} from '../../../../index.mjs';
import {parse,compile} from '../../../../source.mjs';
import {phases,obligation} from '../../../../proofs.mjs';
import {cases} from '../../../../../tests/verify/fixtures/owned-callable-cases.mjs';
const out=fileURLToPath(new URL('../acceptance/',import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
await mkdir(join(out,'sources'),{recursive:true});await mkdir(join(out,'queries'),{recursive:true});
const rows=[];
for(const c of cases){
  const source=c.source, name=c.id+'.js', file='owned/'+name;
  await writeFile(join(out,'sources',name),source);
  const t=compile([parse(file,source)]).targets[0];
  const queries=phases(t).map(([p,i])=>obligation(t,p,i));
  await writeFile(join(out,'queries',c.id+'.json'),JSON.stringify(queries,null,2)+'\n');
  const report=await verify(source,{file,timeoutMs:30_000});
  assert.equal(report.outcomes[0].status,c.status??'verified',JSON.stringify(report));
  const fn=Function(`${source};return fixture;`)();
  const native=c.args.map(args=>({args,result:fn(...args)}));
  assert.deepEqual(native.map(n=>n.result),c.results);
  rows.push({id:c.id,sourceSha256:sha(source),postSha256:sha(JSON.stringify(t.postconditions)),
    querySha256:sha(JSON.stringify(queries)),executableSha256:sha(t.executable),effects:t.effects,allocates:t.allocates,report,native});
}
assert.equal(new Set(rows.slice(0,3).map(r=>r.postSha256)).size,3);
const negatives=[];
for(const [id,source] of [
  ['undefined-call',cases[0].source.replace('cancel=()=>{out=7;};','')],
  ['pre-declaration','// ensures true\nfunction fixture(){const read=()=>x; const out=read(); let x=7; return out;}'],
]){
  await writeFile(join(out,'sources',id+'.js'),source);
  const report=await verify(source,{file:'owned/'+id+'.js',timeoutMs:30_000});
  assert.notEqual(report.outcomes[0].status,'verified');
  let error;try{Function(`${source};return fixture;`)()();}catch(e){error={name:e.name,message:e.message};}
  assert.ok(error);negatives.push({id,sourceSha256:sha(source),report,native:error});
}
const pins=[];
for(const name of ['before','fixed']){
  const path=`verify/reports/roadmap/p-event-regression/pins/p-event/${name}/index.js`, source=await readFile(path);
  const report=await verifyFile(path),o=report.outcomes[0];
  assert.equal(o.status,'unsupported');assert.deepEqual(o.span,{start:0,end:13});
  pins.push({path,sourceSha256:sha(source),report});
}
const receipt={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),rows,negatives,pins,
  scope:'Ordinary local source callables only. The same-site identity unit is not a factory proof. No U/V/W or cleanup verdict.'};
await writeFile(join(out,'results.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({cases:rows.map(({id,postSha256,report})=>({id,postSha256,status:report.outcomes[0].status})),negatives:negatives.map(({id,report,native})=>({id,status:report.outcomes[0].status,native})),pins:pins.map(({sourceSha256,report})=>({sourceSha256,status:report.outcomes[0].status,span:report.outcomes[0].span}))},null,2));

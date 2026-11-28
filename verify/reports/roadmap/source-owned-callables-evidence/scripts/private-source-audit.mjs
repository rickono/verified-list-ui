// Demonstrate the source compile boundary, using disposable private copies.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {vertical} from '../../../../../tests/verify/fixtures/owned-callable-cases.mjs';
const root=fileURLToPath(new URL('../../../../../',import.meta.url));
const sourceURL=new URL('../../../../source.mjs',import.meta.url), heapURL=new URL('../../../../heap.mjs',import.meta.url);
const originalSource=await readFile(sourceURL,'utf8'), originalHeap=await readFile(heapURL,'utf8');
const anchor='return logged(changed, [name]);', replacement='return kind === "cellFn" && purpose === "write" ? changed : logged(changed, [name]);';
assert.equal(originalHeap.split(anchor).length,2);
const sha=s=>createHash('sha256').update(s).digest('hex');
const rows=[];
const dir=await mkdtemp(join(root,'verify/.owned-source-audit-'));
try{
  for(const [name,hsource] of [['control',originalHeap],['missing-function-log',originalHeap.replace(anchor,replacement)]]){
    const heapPath=join(dir,name+'-heap.mjs'), sourcePath=join(dir,name+'-source.mjs');
    const relocate=(s,base)=>s.replaceAll(/"(\.\/[^"\n]+\.mjs)"/g,(_all,path)=>JSON.stringify(new URL(path,base).href));
    const heap=relocate(hsource,heapURL);
    const source=relocate(originalSource,sourceURL).replace(JSON.stringify(heapURL.href),JSON.stringify(pathToFileURL(heapPath).href));
    await writeFile(heapPath,heap);await writeFile(sourcePath,source);
    const compiler=await import(pathToFileURL(sourcePath).href);
    let result;
    try{const t=compiler.compile([compiler.parse('owned.js',vertical())]).targets[0];result={status:'compiled',postSha256:sha(JSON.stringify(t.postconditions))};}
    catch(e){result={status:'rejected',message:e.message};}
    if(name==='control')assert.equal(result.status,'compiled');
    else{assert.equal(result.status,'rejected');assert.match(result.message,/Heap write audit: missing ownership for/);}
    rows.push({name,heapSha256:sha(hsource),sourceSha256:sha(originalSource),result});
  }
}finally{await rm(dir,{recursive:true,force:true});}
await writeFile(new URL('../private-source-audit.json',import.meta.url),JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify(rows,null,2));

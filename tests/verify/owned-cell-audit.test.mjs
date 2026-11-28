import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import * as heap from '../../verify/heap.mjs';
import * as data from '../../verify/data.mjs';

const callable=(ref)=>({sort:'function',kind:'owned',ref,present:'true',targets:[]});
const owned=(h=heap)=>{
  const unit={declarations:[]}, entry=h.entryState(unit), a=h.allocCell(unit,entry), b=h.allocCell(unit,a.state);
  const initial=h.writeCell(unit,h.writeCell(unit,b.state,a.ref,data.undef()),b.ref,callable('999999999999999999999999999999999999999999'));
  return {unit,entry,a:a.ref,b:b.ref,head:h.loopHead(unit,initial,[])};
};
const effects=(h,head,next)=>h.loopWrites(head,[next]);

test('typed function content uses Int, joins both writes, retains the other cell, and derives exact effects',()=>{
  const {unit,head,a,b}=owned();
  const yes=heap.writeCell(unit,head,a,callable('9007199254740992'));
  const no=heap.writeCell(unit,head,a,callable('9007199254740993'));
  const joined=heap.join(unit,'choose',yes,no);
  const got=effects(heap,head,joined);
  assert.equal(got.allocated,false);
  assert.deepEqual(got.locations,[
    {ref:a,key:'@cellFn',sort:'function',kind:'cell'},
    {ref:a,key:'@cellTag',sort:'cell-tag',kind:'cell'},
    {ref:a,key:'@cellInit',sort:'boolean',kind:'cell'},
  ]);
  const other=heap.readCell(unit,joined,b).value;
  assert.match(other.ref,/999999999999999999999999999999999999999999/);
  assert.match(unit.declarations.join('\n'),/\(define-fun heap_cellFn_[^\n]+\) Int /);
  assert.equal(heap.readCell(unit,head,a).value.sort,'undefined');
  assert.match(heap.readCell(unit,joined,a).value.ref,/9007199254740992/);
  assert.match(heap.readCell(unit,joined,a).value.ref,/9007199254740993/);
  assert.throws(()=>heap.writeCell(unit,head,a,{sort:'object',ref:'0'}),/only primitive/);
});

test('unknown, detached, wrong-slot, foreign-owner and rolled-back function content is rejected',()=>{
  const {unit,head,a}=owned(), next=heap.writeCell(unit,head,a,callable('123'));
  assert.throws(()=>effects(heap,head,{...next,cells:{...next.cells,cellFn:'unowned'}}),/unknown content version/);
  assert.throws(()=>effects(heap,head,{...next,cells:{...next.cells,cellFn:next.cells.cellTag}}),/wrong content slot/);
  assert.throws(()=>effects(heap,head,{...next,cells:{...next.cells,cellFn:head.cells.cellFn}}),/detached/);
  const foreign=owned();assert.throws(()=>heap.join(unit,'choose',next,foreign.head),/different heap owners/);
  const trial=heap.trial(unit), discarded=heap.writeCell(unit,next,a,callable('456'));
  trial.rollback();assert.throws(()=>effects(heap,head,discarded),/unknown content version/);
  assert.doesNotThrow(()=>effects(heap,head,next));
});

async function mutant(from,to,run,t){
  const dir=await mkdtemp(join(tmpdir(),'owned-cell-audit-'));
  try{
    await run(heap,(fn)=>assert.doesNotThrow(fn));
    let source=await readFile(new URL('../../verify/heap.mjs',import.meta.url),'utf8');
    assert.equal(source.split(from).length,2,`Mutation drift: ${from}`);
    source=source.replace(from,to);
    const sha256=createHash('sha256').update(source).digest('hex');
    source=source.replaceAll('"./error.mjs"',JSON.stringify(new URL('../../verify/error.mjs',import.meta.url).href))
      .replaceAll('"./data.mjs"',JSON.stringify(new URL('../../verify/data.mjs',import.meta.url).href));
    const path=join(dir,'heap.mjs');await writeFile(path,source);
    const h=await import(pathToFileURL(path).href);
    await run(h,(fn)=>assert.throws(fn,/Heap write audit: (missing ownership|ownership detached|missing write location)/));
    t.diagnostic(JSON.stringify({sha256,control:'passed',detected:true}));
  }finally{await rm(dir,{recursive:true,force:true});}
}

test('private omission of function-slot write log fails the audit on back edge and return',async(t)=>{
  await mutant('return logged(changed, [name]);\n}\n\nexport function allocCell',
    'return kind === "cellFn" && purpose === "write" ? changed : logged(changed, [name]);\n}\n\nexport function allocCell',
    (h,expect)=>{
      // No prior function write; allocation of cells remains audited normally.
      const unit={declarations:[]}, made=h.allocCell(unit,h.entryState(unit));
      const head=h.loopHead(unit,made.state,[]), next=h.writeCell(unit,head,made.ref,callable('123'));
      expect(()=>h.loopWrites(head,[next]));expect(()=>h.loopWrites(head,[],[next]));expect(()=>h.loopHead(unit,next,[]));
    },t);
});

test('private omission of one joined function log cannot hide either branch',async(t)=>{
  await mutant('mergeOwnership(a, b)','mergeOwnership(a, a)',(h,expect)=>{
    const {unit,head,a}=owned(h), yes=h.writeCell(unit,head,a,callable('123')), no=h.writeCell(unit,head,a,callable('456'));
    const next=h.join(unit,'choose',yes,no);expect(()=>h.loopWrites(head,[next]));
  },t);
});

test('private missing location in the new writer cannot construct a content version',async(t)=>{
  await mutant('locations: [{ref, key: slot.key, sort: CELL[kind].sort, kind: "cell"}]',
    'locations: []',(h,expect)=>{
      const unit={declarations:[]}, entry=h.entryState(unit);expect(()=>h.allocCell(unit,entry));
    },t);
});

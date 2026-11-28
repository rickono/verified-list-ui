import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {verify, verifyFile} from '../../verify/index.mjs';
import {parse, compile} from '../../verify/source.mjs';
import {obligation} from '../../verify/proofs.mjs';
import {cases, vertical} from './fixtures/owned-callable-cases.mjs';

const target = (source) => compile([parse('owned.js',source)]).targets[0];
const check = (source) => verify(source,{file:'owned.js',timeoutMs:30_000});
const sha = (s) => createHash('sha256').update(s).digest('hex');
for(const c of cases) test(`original source and native behavior: ${c.id}`, async()=>{
  const report=await check(c.source), o=report.outcomes[0];
  assert.equal(o.status,c.status??'verified',JSON.stringify(o));
  if(c.status==='counterexample'){assert.equal(o.confirmed,true);assert.equal(o.result,c.result);}
  const fn=Function(`${c.source}; return fixture;`)();
  assert.deepEqual(c.args.map(a=>fn(...a)),c.results);
});

test('body edits change actual postconditions, compiled writes, and replay tokens',()=>{
  const ts=['out=7;','','out=9;'].map(b=>target(vertical(b)));
  assert.equal(new Set(ts.map(t=>sha(JSON.stringify(t.postconditions)))).size,3);
  assert.ok(ts[0].declarations.includes('((_ to_fp 11 53) #x401c000000000000)'));
  assert.ok(ts[2].declarations.includes('((_ to_fp 11 53) #x4022000000000000)'));
  for(let i=0;i<ts.length;i++) assert.equal(ts[i].executable,vertical(['out=7;','','out=9;'][i]).slice(vertical().indexOf('function')));
  assert.ok(ts.every(t=>t.effects.kind==='writes' && t.allocates));
});

test('verifyFile compiles the exact ordinary JS fixture',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'owned-callables-'));
  try {const path=join(dir,'fixture.js');writeFileSync(path,vertical()); const r=await verifyFile(path,{timeoutMs:30_000});assert.equal(r.outcomes[0].status,'verified',JSON.stringify(r));}
  finally {rmSync(dir,{recursive:true,force:true});}
});

test('compiler unit allocates a fresh unbounded Int for each evaluation at one source site',()=>{
  const c=cases.find(c=>c.id==='identity-one-expression'), t=target(c.source);
  // Three evaluations: evaluate itself, then twice the same nested arrow.
  const allocations=[...t.declarations.matchAll(/\(define-fun (heap_next_v\d+) \(\) Int \(\+ (\S+) 1\)\)/g)];
  assert.ok(allocations.length>=6);
  const stores=[...t.declarations.matchAll(/\(define-fun heap_cellFn_\S+ \(\(r Int\)\) Int \(ite \(= r (\S+)\) (heap_next\S+) /g)];
  const sameCell=stores.filter(m=>m[1]==='heap_next0');
  assert.equal(sameCell.length,2,'the same nested expression writes the same source cell twice');
  assert.notEqual(sameCell[0][2],sameCell[1][2],'the two evaluations store distinct allocated Int terms');
  assert.match(t.declarations,/\(define-fun heap_cellFn_[^\n]+\) Int /);
  assert.match(t.executable,/slot=\(\)=>0/);
  const native=Function(`${c.source};return fixture;`)();assert.equal(native(),true);
  // Native controls for equal aliases and unequal same-site evaluations.
  const expression=()=>()=>0, a=expression(), b=expression();assert.notEqual(a,b);assert.equal(a,a);
  assert.equal(Number(9007199254740992n),Number(9007199254740993n));
});

test('undefined call and pre-declaration read cannot verify; obligations retain original spans',async()=>{
  for(const [source,kind,text] of [
    [vertical().replace('cancel=()=>{out=7;};',''),'owned-not-callable','cancel()'],
    ['// ensures true\nfunction fixture(){const read=()=>x; const out=read(); let x=7; return out;}','owned-cell-tdz','x;'],
  ]){
    const t=target(source), at=source.indexOf(text), label=t.obligations.find(o=>o.kind===kind && o.span.start===at);
    assert.ok(label,JSON.stringify(t.obligations));
    assert.notEqual((await check(source)).outcomes[0].status,'verified');
    const fn=Function(`${source};return fixture;`)();assert.throws(fn,kind==='owned-not-callable'?TypeError:ReferenceError);
  }
});

test('ordered original-body calls cannot borrow a later contradictory helper fact',async()=>{
  const source=`// @param {number} x
// requires x > 0
// ensures result === x
function positive(x){return x;}
// ensures false
function impossible(){return 0;}
// ensures true
function fixture(){const unsafe=()=>positive(0); const contradict=()=>impossible(); unsafe(); contradict(); return 0;}`;
  const t=compile([parse('owned.js',source)]).targets.find(t=>t.name==='fixture');
  const first=t.obligations.findIndex(o=>o.kind==='call');
  const query=obligation(t,'postcondition',first);
  const lastFact=[...t.declarations.matchAll(/\(define-fun (call_fact\d+)/g)].at(-1)[1];
  assert.ok(!query.assertions.join('\n').includes(lastFact));
  const r=await check(source), o=r.outcomes.find(o=>o.fn==='fixture');
  assert.equal(o.status,'counterexample',JSON.stringify(o));assert.equal(o.confirmed,true);assert.equal(o.call.callee,'positive');
});

test('requires-only feasibility excludes allocation, cells, and later helper facts',()=>{
  const t=target(vertical());
  const q=obligation(t,'feasibility');
  assert.deepEqual(q.assertions,[t.pre]);
  assert.ok(!q.assertions.some(a=>a.includes('call_fact')));
});

const rejected=[
  ['escape-return','const f=()=>0; return f;',/Function-valued returns/],
  ['function-arithmetic','const f=()=>0; return f+1;',/coercion|function|number/i],
  ['function-coercion','const f=()=>0; return +f;',/coercion/],
  ['function-array','const f=()=>0; const a=[f]; return 0;',/Function|function/],
  ['function-field','const f=()=>0; const a={f}; return 0;',/Function|function/],
  ['function-field-write','const f=()=>0; const a={x:0}; a.x=f; return 0;',/sort|primitive/],
  ['recursion','let f; f=()=>f(); f(); return 0;',/Recursive/],
  ['async','const f=async()=>0; return 0;',/synchronous/],
  ['bind','const f=()=>0; const g=f.bind(undefined); return 0;',/Unsupported CallExpression/],
  ['unsupported-called-body','const f=()=>{switch(0){case 0:return 0;}}; f(); return 0;',/Unsupported SwitchStatement/],
  ['pure-capture','let x=0; const owned=()=>0; const f=(n)=>n>x; return 0;',/only immutable const\/parameter/],
  ['mutable-sort','let x=0; const f=()=>{x=true;}; f(); return 0;',/preserve.*sort/],
  ['collection-capture','const a={x:0}; const f=()=>a.x; return f();',/collection captures/],
];
for(const [id,body,message] of rejected) test(`fails closed at an original span: ${id}`,async()=>{
  const source=`// ensures true\nfunction fixture(){${body}}`, r=await check(source), o=r.outcomes[0];
  assert.equal(o.status,'unsupported',JSON.stringify(o));assert.match(o.message,message);
  assert.ok(o.span.start>=source.indexOf(body) && o.span.end<=source.length,JSON.stringify(o.span));
});

test('owned closures cannot enter H pure callback parameters',async()=>{
  const source=`// @param {(x: number) => boolean} p
// ensures result === p(0)
function apply(p){return p(0);}
// ensures true
function fixture(){let x=0; const f=()=>{x=1;return true;}; return apply(f);}`;
  const r=await check(source), o=r.outcomes.find(o=>o.fn==='fixture')??r.outcomes[0];
  assert.equal(o.status,'unsupported',JSON.stringify(r));assert.match(o.message,/Owned stateful closures cannot be passed as pure callbacks/);
});

test('loops with owned allocation or invocation are explicitly unsupported at the source loop',async()=>{
  for(const body of ['const f=()=>0; f();','f();']){
    const source=`// ensures true\nfunction fixture(){const f=()=>0; let i=0; // invariant i>=0 && i<=1\n// decreases 1-i\nwhile(i<1){${body} i++;} return 0;}`;
    const o=(await check(source)).outcomes[0];assert.equal(o.status,'unsupported',JSON.stringify(o));assert.match(o.message,/new induction/);assert.equal(o.span.start,source.indexOf('while'));
  }
});

test('both unchanged pinned p-event modules remain unsupported at the strict directive',async()=>{
  const paths=['verify/reports/roadmap/p-event-regression/pins/p-event/before/index.js','verify/reports/roadmap/p-event-regression/pins/p-event/fixed/index.js'];
  for(const path of paths){
    const source=readFileSync(path,'utf8'), o=(await verifyFile(path)).outcomes[0];
    assert.equal(o.status,'unsupported',JSON.stringify(o));assert.deepEqual(o.span,{start:0,end:13});assert.ok(source.startsWith("'use strict';")||source.startsWith('"use strict";'));
  }
});


test('H immutable primitive snapshots still work beside owned stateful closures',async()=>{
  const source=`// @param {(x: number) => boolean} p
// @param {number} x
// ensures result === p(x)
function apply(p,x){return p(x);}
// ensures result
function fixture(){const threshold=7; const owned=()=>0; const pure=(n)=>n>threshold; owned(); return apply(pure,9);}`;
  const r=await check(source);assert.ok(r.outcomes.length);for(const o of r.outcomes)assert.equal(o.status,'verified',JSON.stringify(o));
  assert.equal(Function(`${source};return fixture;`)()(),true);
});

test('a named function expression cannot shadow a builtin or reserved name', async()=>{
  const r=await check(`// @param {boolean} choose
// ensures result
function fixture(choose) {
  const f = function Number() {
    return Number.MAX_SAFE_INTEGER === 9007199254740991;
  };
  return choose ? f() : true;
}`);
  assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
  // Native: inside the body Number names the function, so choose=true is false.
  assert.equal(Function(`return function(){const f=function Number(){return Number.MAX_SAFE_INTEGER===9007199254740991;};return f();}`)()(),false);
});

test('owned functions compare unequal to objects and arrays without invalid SMT', async()=>{
  const ne=await check(`// ensures result
function fixture() { const f = () => 0; const a = {x: 0}; const b = [0]; return f !== a && b !== f; }`);
  assert.equal(ne.outcomes[0].status,'verified',JSON.stringify(ne.outcomes[0]));
  const eq=await check(`// ensures result
function fixture() { const f = () => 0; const a = {x: 0}; return f === a; }`);
  assert.equal(eq.outcomes[0].status,'counterexample',JSON.stringify(eq.outcomes[0]));
});

test('direct calls of non-owned arrow functions are unsupported, not a crash', async()=>{
  const r=await check(`// ensures true
function fixture() { return ((x) => x > 0)(); }`);
  assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
});

for(const [label,body] of [['var','var x = 1; return x;'],['a loop','for (let i = 0; i < 1; i++) {} return 1;'],
  ['a function declaration','function g() { return 1; } return g();']])
  test(`an uninvoked owned body containing ${label} is unsupported`, async()=>{
    const r=await check(`// ensures result === 0
function fixture() { const f = () => { ${body} }; return 0; }`);
    assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
  });

test('an uninvoked named function expression that refers to itself is unsupported', async()=>{
  const r=await check(`// ensures result === 0
function fixture() { const f = function g() { return g(); }; return 0; }`);
  assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
});

for(const [label,decl] of [['through its enclosing binding','const f = function g() { return f(); };'],
  ['as an anonymous arrow','const f = () => f();'],['mutually through a let cell','let a; const b = () => a(); a = () => b();'],
  ['through an alias','let a; const b = () => a(); const c = b; a = () => c();']])
  test(`uninvoked owned recursion ${label} is unsupported`, async()=>{
    const r=await check(`// ensures result === 0
function fixture() { ${decl} return 0; }`);
    assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
    assert.match(r.outcomes[0].message,/Recursive owned-function calls/);
  });

for(const [label,decl] of [['async arrow','const nested = async () => 0;'],['generator','const nested = function* () { yield 0; };'],
  ['parameterized function expression','const nested = function (x) { return x; };']])
  test(`an uninvoked owned body containing a nested ${label} is unsupported`, async()=>{
    const r=await check(`// ensures result === 0
function fixture() { const f = () => { ${decl} return 0; }; return 0; }`);
    assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
  });

test('a nonrecursive chain of owned calls still verifies', async()=>{
  const r=await check(`// ensures result === 1
function fixture() { let out = 0; const a = () => { out = 1; }; const b = () => a(); b(); return out; }`);
  assert.equal(r.outcomes[0].status,'verified',JSON.stringify(r.outcomes[0]));
});

const dormant=(b)=>`// ensures result === 0
function fixture() { const dormant = () => { ${b} }; return 0; }`;
for(const [label,src] of [['a function field',dormant('const box = { next: undefined }; const f = () => box.next(); box.next = f; f();')],
  ['an array element',dormant('const box = [undefined]; const f = () => box[0](); box[0] = f; f();')],
  ['a callback parameter',dormant('const invoke = (p) => p(); const recur = () => invoke(recur); recur();')],
  ['destructuring',dormant('const [f] = [() => f()]; f();')],
  ['a constructor call',`// ensures result === 0
function fixture() { const f = function () { new f(); }; return 0; }`]])
  test(`uninvoked recursion through ${label} is unsupported`, async()=>{
    const r=await check(src);
    assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
  });

test('compiling an uninvoked body leaves no writes or queries behind', async()=>{
  const src=(post)=>`// ensures ${post}
function fixture() { let out = 0; const f = () => { out = 5; }; return out; }`;
  assert.equal((await check(src('result === 0'))).outcomes[0].status,'verified');
  const bad=(await check(src('result === 5'))).outcomes[0];
  assert.equal(bad.status,'counterexample',JSON.stringify(bad));
  assert.equal(bad.confirmed,true);
  const plain=`// ensures result === 0
function fixture() { let out = 0; const f = () => { out = 5; }; return out; }`;
  const withDormant=target(plain), baseline=target(plain.replace('const f = () => { out = 5; };','const f = () => { };'));
  assert.equal(JSON.stringify(withDormant.postconditions),JSON.stringify(baseline.postconditions));
});

for(const [label,src] of [
  ['a constructor in an unused callback',dormant('const f = function () { const cb = (n) => new f(); };')],
  ['a non-thrown constructor',dormant('const d = new Date(0);')],
  ['a destructuring declaration',dormant('const { a } = { a: 0 };')],
  ['a destructuring assignment',dormant('let a = 0; [a] = [1];')]])
  test(`an uninvoked owned body containing ${label} is unsupported`, async()=>{
    const r=await check(src);
    assert.equal(r.outcomes[0].status,'unsupported',JSON.stringify(r.outcomes[0]));
  });

for(const [label,body] of [
  ['scalar feedback through a call result','let x = 0; const step = () => Math.abs(x) + 1; x = step(); return x;'],
  ['a field that shares a function name','const f = () => g(); const g = () => 1; const box = { g: 0 }; box.g = f(); return box.g;'],
  ['an identity result assigned to captured state','let x = 0; const f = () => Math.abs(x); x = Object.is(f, f) ? 1 : 0; return f();'],
  ['an identity check of itself','const f = () => Object.is(f, f) ? 1 : 0; return f();'],
  ['a strict-equality result assigned to captured state','let x = 0; const f = () => Math.abs(x); x = f === f ? 1 : 0; return f();'],
  ['an Array.isArray check of itself','const f = () => Array.isArray(f) ? 0 : 1; return f();'],
  ['a Number predicate result assigned to captured state','let x = false; const f = () => Number.isFinite(x) ? 0 : 1; x = Number.isNaN(f); return f();']])
  test(`${label} is not mistaken for recursion`, async()=>{
    const src=`// ensures result === 1
function fixture() { ${body} }`;
    assert.equal(Function(`${src}; return fixture;`)()(),1);
    const r=await check(src);
    assert.equal(r.outcomes[0].status,'verified',JSON.stringify(r.outcomes[0]));
  });

test('an uninvoked body may still throw a literal Error', async()=>{
  const r=await check(dormant('throw new Error("never");'));
  assert.equal(r.outcomes[0].status,'verified',JSON.stringify(r.outcomes[0]));
});

test('an uninvoked body leaves later query names unchanged', ()=>{
  const src=(b)=>`// ensures result === 0
function helper() { return 0; }

// ensures result.every(x => x === 0)
function fixture() { const dormant = () => { ${b} }; return [0]; }`;
  const pc=(s)=>JSON.stringify(compile([parse('owned.js',s)]).targets.find(t=>t.name==='fixture').postconditions);
  assert.equal(pc(src('helper();')),pc(src('')));
});

export const vertical = (body = 'out=7;') => `// ensures result === 7
function fixture(){
  let out=0;
  let cancel;
  const handler=()=>cancel();
  cancel=()=>{${body}};
  handler();
  return out;
}`;
export const cases = [
  {id:'late-assignment', source:vertical(), args:[[]], results:[7]},
  {id:'empty-body', source:vertical(''), status:'counterexample', result:'0', args:[[]], results:[0]},
  {id:'changed-body', source:vertical('out=9;'), status:'counterexample', result:'9', args:[[]], results:[9]},
  {id:'early-assignment', source:vertical().replace('const handler=()=>cancel();\n  cancel=()=>{out=7;};','cancel=()=>{out=7;};\n  const handler=()=>cancel();'), args:[[]], results:[7]},
  {id:'branch-statements', source:`// @param {boolean} choose
// ensures result === (choose ? 7 : 9)
function fixture(choose){ let out=0; let cancel; const handler=()=>cancel();
  if(choose) cancel=()=>{out=7;}; else cancel=()=>{out=9;}; handler(); return out;
}`, args:[[true],[false]], results:[7,9]},
  {id:'branch-expression', source:`// @param {boolean} choose
// ensures result === (choose ? 7 : 9)
function fixture(choose){ let out=0; let cancel; const handler=()=>cancel();
  cancel=choose ? ()=>{out=7;} : ()=>{out=9;}; handler(); return out;
}`, args:[[true],[false]], results:[7,9]},
  {id:'optional-assignment', source:`// @param {boolean} choose
// requires choose
// ensures result === 7
function fixture(choose){let out=0; let cancel; const handler=()=>cancel(); if(choose) cancel=()=>{out=7;}; handler(); return out;}`, args:[[true]], results:[7]},
  {id:'declaration-is-undefined', source:`// ensures result
function fixture(){let cancel; const handler=()=>cancel; return cancel===undefined && handler()===undefined;}`, args:[[]], results:[true]},
  {id:'mixed-pure-callback', source:`// ensures result
function fixture(){const threshold=7; const owned=()=>0; const pure=(n)=>n>threshold; owned(); return threshold===7;}`, args:[[]], results:[true]},
  {id:'current-scalar', source:`// ensures result === 9
function fixture(){let out=0; let x=1; const read=()=>x; x=9; out=read(); return out;}`, args:[[]], results:[9]},
  {id:'function-expression', source:`// ensures result === 7
function fixture(){let out=0; let cancel; const handler=function(){return cancel();}; cancel=function(){out=7; return;}; handler(); return out;}`, args:[[]], results:[7]},
  {id:'per-invocation', source:`// ensures result
function fixture(){const invoke=()=>{let out=0; const inc=()=>{out+=1;}; inc(); return out;}; const a=invoke(); const b=invoke(); return a===1 && b===1;}`, args:[[]], results:[true]},
  {id:'shadowed-declaration', source:`// ensures result === 7
function fixture(){let out=0; let x=7; let read; {const handler=()=>x; let x=9; read=handler;} out=read(); return out-2;}`, args:[[]], results:[7]},
  {id:'function-local-shadow', source:`// ensures result === 7
function fixture(){let out=7; const local=()=>{let out=9; const read=()=>out; return read();}; const value=local(); return value-2;}`, args:[[]], results:[7]},
  {id:'shadowed-outer-write', source:`// ensures result === 3
function fixture(){let out=0; const handler=()=>{out=3;}; {let out=9; handler(); out=out+1;} return out;}`, args:[[]], results:[3]},
  {id:'reassignment', source:`// ensures result === 9
function fixture(){let out=0; let cancel=()=>{out=7;}; const handler=()=>cancel(); cancel=()=>{out=9;}; handler(); return out;}`, args:[[]], results:[9]},
  {id:'identity-one-expression', source:`// ensures result
function fixture(){let slot; let first; let second; const evaluate=()=>{slot=()=>0;}; evaluate(); first=slot; evaluate(); second=slot; return first !== second && first === first && Object.is(second,second);}`, args:[[]], results:[true]},
  {id:'identity-alias', source:`// ensures result
function fixture(){const a=()=>0; const b=a; const c=()=>0; return a===b && a!==c && a!==0 && a!==undefined;}`, args:[[]], results:[true]},
  {id:'fp64', source:`// ensures result
function fixture(){let n=9007199254740992; const inc=()=>{n+=1;}; inc(); let z=-0; const flip=()=>{z=-z;}; flip(); return n===9007199254740992 && Object.is(z,0);}`, args:[[]], results:[true]},
  {id:'undefined-scalar', source:`// ensures result
function fixture(){let n=1; const clear=()=>{n=undefined;}; clear(); return n===undefined && Number.isNaN(n+1);}`, args:[[]], results:[true]},
];

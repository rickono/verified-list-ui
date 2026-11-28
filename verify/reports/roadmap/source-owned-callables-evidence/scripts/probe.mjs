import {verify} from '../../../../index.mjs';
const fixture=(body)=>`// ensures result === 7\nfunction f(){ let out=0; let cancel; const handler=()=>cancel(); cancel=()=>{${body}}; handler(); return out; }`;
for(const body of ['out=7;','','out=9;']) console.log(JSON.stringify({body,report:await verify(fixture(body),{file:'owned.js',timeoutMs:30000})}));

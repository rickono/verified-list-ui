// @param {boolean} choose
// ensures result === (choose ? 7 : 9)
function fixture(choose){ let out=0; let cancel; const handler=()=>cancel();
  cancel=choose ? ()=>{out=7;} : ()=>{out=9;}; handler(); return out;
}
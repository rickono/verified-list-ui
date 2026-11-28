// @param {boolean} choose
// ensures result === (choose ? 7 : 9)
function fixture(choose){ let out=0; let cancel; const handler=()=>cancel();
  if(choose) cancel=()=>{out=7;}; else cancel=()=>{out=9;}; handler(); return out;
}
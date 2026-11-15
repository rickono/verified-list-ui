// ensures result
function fixture(){
  let slot; let first; let second;
  const create=()=>{let count=0; slot=()=>{count+=1; return count;};};
  create(); first=slot;
  create(); second=slot;
  const a=first(); const b=first(); const c=second();
  return a===1 && b===2 && c===1 && first!==second;
}
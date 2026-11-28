// ensures result === 7
function fixture(){
  let out=0;
  let cancel;
  cancel=()=>{out=7;};
  const handler=()=>cancel();
  handler();
  return out;
}
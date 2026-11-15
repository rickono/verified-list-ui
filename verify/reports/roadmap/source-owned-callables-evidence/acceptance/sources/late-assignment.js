// ensures result === 7
function fixture(){
  let out=0;
  let cancel;
  const handler=()=>cancel();
  cancel=()=>{out=7;};
  handler();
  return out;
}
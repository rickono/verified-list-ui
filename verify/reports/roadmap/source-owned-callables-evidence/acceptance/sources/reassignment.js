// ensures result === 9
function fixture(){let out=0; let cancel=()=>{out=7;}; const handler=()=>cancel(); cancel=()=>{out=9;}; handler(); return out;}
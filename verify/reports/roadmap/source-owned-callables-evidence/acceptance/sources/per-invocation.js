// ensures result
function fixture(){const invoke=()=>{let out=0; const inc=()=>{out+=1;}; inc(); return out;}; const a=invoke(); const b=invoke(); return a===1 && b===1;}
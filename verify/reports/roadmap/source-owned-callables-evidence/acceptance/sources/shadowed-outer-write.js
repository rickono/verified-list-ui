// ensures result === 3
function fixture(){let out=0; const handler=()=>{out=3;}; {let out=9; handler(); out=out+1;} return out;}
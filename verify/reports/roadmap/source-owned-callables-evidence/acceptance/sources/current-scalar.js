// ensures result === 9
function fixture(){let out=0; let x=1; const read=()=>x; x=9; out=read(); return out;}
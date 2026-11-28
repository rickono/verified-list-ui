// ensures result === 7
function fixture(){let out=0; let x=7; let read; {const handler=()=>x; let x=9; read=handler;} out=read(); return out-2;}
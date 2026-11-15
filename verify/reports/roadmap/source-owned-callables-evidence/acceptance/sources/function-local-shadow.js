// ensures result === 7
function fixture(){let out=7; const local=()=>{let out=9; const read=()=>out; return read();}; const value=local(); return value-2;}
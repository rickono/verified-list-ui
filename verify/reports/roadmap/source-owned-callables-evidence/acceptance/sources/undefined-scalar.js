// ensures result
function fixture(){let n=1; const clear=()=>{n=undefined;}; clear(); return n===undefined && Number.isNaN(n+1);}
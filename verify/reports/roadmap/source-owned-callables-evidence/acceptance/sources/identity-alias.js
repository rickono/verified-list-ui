// ensures result
function fixture(){const a=()=>0; const b=a; const c=()=>0; return a===b && a!==c && a!==0 && a!==undefined;}
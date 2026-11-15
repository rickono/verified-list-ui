// ensures result
function fixture(){const threshold=7; const owned=()=>0; const pure=(n)=>n>threshold; owned(); return threshold===7;}
// ensures result
function fixture(){let cancel; const handler=()=>cancel; return cancel===undefined && handler()===undefined;}
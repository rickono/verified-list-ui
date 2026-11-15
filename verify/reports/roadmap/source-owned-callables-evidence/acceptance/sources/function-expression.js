// ensures result === 7
function fixture(){let out=0; let cancel; const handler=function(){return cancel();}; cancel=function(){out=7; return;}; handler(); return out;}
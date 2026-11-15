// ensures result
function fixture(){let n=9007199254740992; const inc=()=>{n+=1;}; inc(); let z=-0; const flip=()=>{z=-z;}; flip(); return n===9007199254740992 && Object.is(z,0);}
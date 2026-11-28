// @param {boolean} choose
// requires choose
// ensures result === 7
function fixture(choose){let out=0; let cancel; const handler=()=>cancel(); if(choose) cancel=()=>{out=7;}; handler(); return out;}
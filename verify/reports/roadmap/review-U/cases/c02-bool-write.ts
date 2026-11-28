let x = 0;
let flag = false;
// state !flag
export function a() { x = true; }
export function b() { if (x === true) flag = true; }

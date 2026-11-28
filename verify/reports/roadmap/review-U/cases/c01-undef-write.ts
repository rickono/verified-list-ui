let x = 0;
let flag = false;
// state !flag
export function a() { x = undefined; }
export function b() { if (x === undefined) flag = true; }

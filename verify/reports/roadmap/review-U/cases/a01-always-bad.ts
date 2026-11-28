let x = 0;
// state x >= 0
// always x >= old(x)
export function inc() { x = x + 1; }
export function dec() { if (x > 0) { x = x - 1; } }

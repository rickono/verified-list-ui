// @environment
// resolves result >= 0
// rejects
declare function op(): Promise<number>;
let x = 0;
// state x >= 0
// always x >= old(x)
export async function inc() { x = x + 1; const r: number = await op(); x = x + r; }

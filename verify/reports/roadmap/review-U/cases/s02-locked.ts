// @environment
// resolves true
// rejects
declare function op(): Promise<number>;
let busy = false;
let n = 0;
// state busy || n === 0
// always !old(busy) || busy || n === 0 || old(n) === 0 || n === old(n)
export async function work() {
  if (busy) { return; }
  busy = true;
  n = 1;
  // pending busy && n === 1
  await op();
  n = 0;
  busy = false;
}

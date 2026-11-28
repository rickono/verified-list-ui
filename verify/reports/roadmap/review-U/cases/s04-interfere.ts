// @environment
// resolves true
declare function op(): Promise<number>;
let n = 0;
let ok = true;
// state ok
export async function work() {
  n = 1;
  // pending n === 1
  await op();
  if (n !== 1) ok = false;
}
export function poke() { n = 2; }

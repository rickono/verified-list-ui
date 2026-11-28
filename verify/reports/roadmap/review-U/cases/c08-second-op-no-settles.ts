// @environment
// resolves true
// settles eventually
declare function op(): Promise<number>;
// @environment
// resolves true
declare function op2(): Promise<number>;
let n = 0;
// state n >= 0
// fairness resumptions weak
// leads work completes
export async function work() {
  const a: number = await op();
  n = 1;
  const b: number = await op2();
  n = 2;
}

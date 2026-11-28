// @environment
// resolves result > a
// settles eventually
declare function op(a: number): Promise<number>;
let n = 0;
// state n >= 0
// fairness resumptions weak
// leads work completes
export async function work(a: number) {
  const r: number = await op(a);
  n = 1;
}

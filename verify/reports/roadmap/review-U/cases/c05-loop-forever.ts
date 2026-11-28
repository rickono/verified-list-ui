// @environment
// resolves Number.isFinite(result)
// settles eventually
declare function op(): Promise<number>;
let n = 0;
// state n >= 0
// fairness resumptions weak
// leads work completes
export async function work() {
  const a: number = await op();
  while (true) { n = 1; }
}

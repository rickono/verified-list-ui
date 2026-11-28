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
  if (a > 5) throw new Error("big");
  n = 1;
}

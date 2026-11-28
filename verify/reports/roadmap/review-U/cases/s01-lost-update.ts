// @environment
// resolves true
declare function op(): Promise<number>;
let n = 0;
// state n <= 1
export async function work() {
  const v: number = n;
  await op();
  n = v + 1;
}

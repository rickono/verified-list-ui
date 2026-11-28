// @environment
// resolves true
declare function op(): Promise<number>;
let n = 0;
// state n !== 5
export async function work(a: number) {
  a = 5;
  await op();
  n = a;
}

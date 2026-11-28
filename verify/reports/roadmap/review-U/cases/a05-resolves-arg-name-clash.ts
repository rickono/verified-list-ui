// @environment
// resolves result === k
declare function op(k: number): Promise<number>;
let n = 0;
// state n !== 7
export async function work() {
  const r: number = await op(7);
  n = r;
}

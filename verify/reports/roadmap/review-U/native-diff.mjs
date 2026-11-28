// Native-only differential: bounded BFS (no Z3) over stateful fixtures, including
// the seeded-bug control V8b, and verified review cases. A property violation in a module the verifier proves
// would be a soundness failure. Bounds here only limit discovery.
//   node verify/reports/roadmap/review-U/native-diff.mjs
import { readFileSync } from "node:fs";
import { machineOf } from "../../../stateful/machine.mjs";
import { searchWitness } from "../../../stateful/traces.mjs";
const fixtures = new URL("../../../../tests/verify/fixtures/stateful/", import.meta.url), cases = new URL("./cases/", import.meta.url);
const files = [
  ...["pilots/search.ts", "completion/one.ts", "completion/two.ts", "completion/zero.ts", "completion/saturation.ts", "variants/V18-two-awaits.ts", "variants/V8b-second-entry-reset.ts", "variants/V11-rejects.ts", "variants/V10-rejects-sometimes.ts"].map((f) => new URL(f, fixtures)),
  ...["s05-stale-pending-safe.ts", "a02-always-good.ts", "c11-no-fairness.ts", "c12-resolves-false-rejects.ts"].map((f) => new URL(f, cases)),
];
for (const url of files) {
  const name = url.pathname.split("/").slice(-2).join("/");
  let m; try { m = machineOf(url.pathname, readFileSync(url, "utf8")); } catch (e) { console.log(name, "frontend", e.message); continue; }
  const r = await searchWitness(m, { maxDepth: 5, seeds: [2, -1, 0.5, 9007199254740992] });
  console.log(name, r.status, r.reason ?? "", r.violation?.text ?? "", "executions", r.searched?.executions, "depth", r.searched?.depth ?? "all");
}

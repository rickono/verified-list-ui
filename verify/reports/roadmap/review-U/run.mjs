// Reruns the independent U review cases against this checkout and writes one
// JSON report per case to results/. Run from the repository root through the
// serial solver lane:
//   python3 .../serial-verify.py -- node verify/reports/roadmap/review-U/run.mjs [filter...]
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { checkStateful } from "../../../stateful/index.mjs";
const dir = new URL("./cases/", import.meta.url), out = new URL("./results/", import.meta.url);
mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
for (const f of readdirSync(dir).filter((f) => f.endsWith(".ts")).filter((f) => !only.length || only.some((o) => f.includes(o))).sort()) {
  const r = await checkStateful(f, readFileSync(new URL(f, dir), "utf8"), { timeoutMs: 60_000 });
  writeFileSync(new URL(f + ".json", out), JSON.stringify(r, null, 1) + "\n");
  const units = (r.units ?? []).filter((u) => !["verified", "vacuous"].includes(u.status)).map((u) => `${u.unit}:${u.status}`);
  console.log(f, "=>", r.status, r.reason ?? "", "| goals", JSON.stringify(r.completion?.goals?.map((g) => [g.entry, g.status, g.reason])),
    "| violated", r.violated?.text ?? "", "| badunits", units.join(","), r.searched ? "| searched " + JSON.stringify(r.searched) : "");
}

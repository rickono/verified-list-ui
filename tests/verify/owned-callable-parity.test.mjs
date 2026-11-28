import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { compile } from "../../verify/source.mjs";
import { load } from "../../verify/modules.mjs";
import { phases, obligation } from "../../verify/proofs.mjs";
import { machineOf } from "../../verify/stateful/machine.mjs";
import { transitionsOf } from "../../verify/stateful/transitions.mjs";
import { replayTrace, traceOf } from "../../verify/stateful/traces.mjs";
import { cases as heapCases } from "./fixtures/heap-write-cases.mjs";
const record = (_name, observed) => {
  if (process.env.OWNED_CALLABLE_EVIDENCE) writeFileSync(join(process.env.OWNED_CALLABLE_EVIDENCE, "compatibility.json"), JSON.stringify(observed,null,2)+"\n");
};

const root = fileURLToPath(new URL("../../", import.meta.url));
const published = "776fa71e9f8c8c7f83f60ac6a864a53cbb0b56b2";
for (const prepared of [published])
test(`owned-callable extension preserves ${prepared.slice(0, 7)} compile artifacts, every phase query, full reports and native cuts byte for byte`, async () => {
  const temporary = mkdtempSync(join(root, "verify/.owned-callable-parity-"));
  const observed = { prepared, defaults: [], stateful: [], reports: [], native: [] };
  try {
    const paths = execFileSync("git", ["ls-tree", "-r", "--name-only", prepared, "verify"], { cwd: root, encoding: "utf8" }).trim().split("\n")
      .filter((p) => /^verify\/(?:stateful\/)?[^/]+\.mjs$/.test(p));
    for (const path of paths) {
      const output = join(temporary, "old", path.slice("verify/".length));
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, execFileSync("git", ["show", `${prepared}:${path}`], { cwd: root }));
    }
    for (const folder of ["", "stateful/"]) for (const name of readdirSync(join(root, "verify", folder)).filter((p) => p.endsWith(".mjs"))) {
      const output = join(temporary, "current", folder, name);
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, readFileSync(join(root, "verify", folder, name)));
    }
    // Feasibility witnesses depend on worker history. Record real solver
    // responses once, then compare unchanged report assembly with those exact
    // inputs. This hook exists only in these disposable test copies.
    for (const folder of ["old", "current"]) {
      const path = join(temporary, folder, "proofs.mjs");
      const source = readFileSync(path, "utf8").replace("export async function solve(", "async function actualSolve(");
      writeFileSync(path, source + `\nexport async function solve(targets, timeoutMs, options) {
        const tape = globalThis.__completionParity;
        const queries = targets.map(t => phases(t).map(([p,i]) => obligation(t,p,i)));
        if (tape.mode === "record") {
          const outcomes = await actualSolve(targets, timeoutMs, options);
          tape.rows.push({queries, outcomes}); return outcomes;
        }
        const row = tape.rows.shift();
        if (!row || JSON.stringify(queries) !== JSON.stringify(row.queries)) throw new Error("Parity solver request changed");
        return row.outcomes;
      }\n`);
    }
    const previous = async (path) => import(pathToFileURL(join(temporary, "old", path)));
    const current = async (path) => import(pathToFileURL(join(temporary, "current", path)));
    const identicalReports = async (before, after, label) => {
      const tape = { mode: "record", rows: [] }; globalThis.__completionParity = tape;
      try {
        const actual = await after(); tape.mode = "replay";
        const expected = await before();
        assert.equal(JSON.stringify(actual), JSON.stringify(expected), `${label}: full report bytes with identical real solver outcomes`);
        assert.equal(tape.rows.length, 0); observed.reports.push(label);
      } finally { delete globalThis.__completionParity; }
    };
    const oldCompiler = await previous("source.mjs"), oldModules = await previous("modules.mjs"), oldProofs = await previous("proofs.mjs");
    const oldMachine = await previous("stateful/machine.mjs"), oldTransitions = await previous("stateful/transitions.mjs");
    const oldIndex = await previous("index.mjs"), oldStateful = await previous("stateful/index.mjs"), oldTraces = await previous("stateful/traces.mjs");
    const currentIndex = await current("index.mjs"), currentStateful = await current("stateful/index.mjs");
    const compareQueries = (before, after, label) => {
      assert.equal(JSON.stringify(after), JSON.stringify(before), `${label}: complete compiled target bytes`);
      for (let i = 0; i < before.length; i++) for (const [phase, index] of phases(after[i]))
        assert.equal(JSON.stringify(obligation(after[i], phase, index)), JSON.stringify(oldProofs.obligation(before[i], phase, index)), `${label}: ${phase}:${index}`);
    };
    for (const name of readdirSync(join(root, "verify/examples")).filter((p) => p.endsWith(".ts")).sort()) {
      const path = join(root, "verify/examples", name);
      compareQueries(oldCompiler.compile(oldModules.load(path).records).targets, compile(load(path).records).targets, name);
      observed.defaults.push(name);
    }
    for (const c of heapCases) {
      const file = `parity/${c.id}.js`;
      compareQueries(oldCompiler.compile([oldCompiler.parse(file,c.source)]).targets,
        compile([oldCompiler.parse(file,c.source)]).targets,c.id);
      await identicalReports(() => oldIndex.verify(c.source,{file,timeoutMs:30_000}),
        () => currentIndex.verify(c.source,{file,timeoutMs:30_000}),c.id);
    }
    for (const folder of ["pilots", "variants", ...(prepared === published ? ["protocols"] : [])]) for (const name of readdirSync(join(root, "tests/verify/fixtures/stateful", folder)).sort()) {
      const source = readFileSync(join(root, "tests/verify/fixtures/stateful", folder, name), "utf8");
      let original;
      try { original = oldTransitions.transitionsOf(oldMachine.machineOf(name, source)); }
      catch { continue; }
      const current = transitionsOf(machineOf(name, source));
      assert.equal(JSON.stringify(current), JSON.stringify(original), name);
      compareQueries(original.units.map((u) => u.target), current.units.map((u) => u.target), name);
      observed.stateful.push(`${folder}/${name}`);
    }
    for (const name of ["pilots/search.ts", "variants/V11-rejects.ts"]) {
      const source = readFileSync(join(root, "tests/verify/fixtures/stateful", name), "utf8");
      await identicalReports(() => oldStateful.checkStateful(name, source, { timeoutMs: 30_000 }),
        () => currentStateful.checkStateful(name, source, { timeoutMs: 30_000 }), name);
      const m = machineOf(name, source), actions = [{ kind: "call", entry: "search", args: [0] }, { kind: "resolve", request: 1, op: "lookup", value: 1 }];
      const trace = traceOf(m, actions);
      assert.equal(JSON.stringify(await replayTrace(name, source, trace)), JSON.stringify(await oldTraces.replayTrace(name, source, trace)), name);
      observed.native.push(name);
    }
    if (prepared === published) for (const name of ["protocols/listeners.ts", "protocols/advisory.ts"]) {
      const source = readFileSync(join(root, "tests/verify/fixtures/stateful", name), "utf8");
      await identicalReports(() => oldStateful.checkStateful(name, source, { timeoutMs: 30_000, maxDepth: 0 }),
        () => currentStateful.checkStateful(name, source, { timeoutMs: 30_000, maxDepth: 0 }), name);
    }
    for (const name of ["valid.ts", "bugs.ts"]) {
      const path = join(root, "verify/examples", name);
      await identicalReports(() => oldIndex.verifyFile(path, { timeoutMs: 30_000 }),
        () => currentIndex.verifyFile(path, { timeoutMs: 30_000 }), name);
    }
    for (const name of ["zero", "one", "two", "partial", "saturation", "false"]) {
      const path = join(root,"tests/verify/fixtures/stateful/completion",`${name}.ts`);
      // Completion fixtures retain their immutable frontend and compiled graph.
      try { readFileSync(path); } catch { continue; }
      const source=readFileSync(path,"utf8");
      const a=oldTransitions.transitionsOf(oldMachine.machineOf(path,source));
      const b=transitionsOf(machineOf(path,source));
      assert.equal(JSON.stringify(a),JSON.stringify(b),name);
      compareQueries(a.units.map(u=>u.target),b.units.map(u=>u.target),name);
      observed.stateful.push(`completion/${name}`);
    }
    record("parity", observed);
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});

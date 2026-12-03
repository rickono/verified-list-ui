# Verify contracts on existing JS/TS functions

This is the first source-verification slice of a JavaScript verifier modeled on [Verus](https://github.com/verus-lang/verus/blob/main/source/CODE.md). It reads ordinary functions, checks `requires` and `ensures` comments, and reports results against that source. It does not generate replacement application code.

The supported subset is deliberately small. The verifier trusts its frontend and Z3. Its verdicts are not Rocq-checked proof artifacts. The existing `.fold` authoring path continues to use Rocq.

## Run the examples

Start with the [executable example gallery](examples/README.md): floating-point failures, exact specifications, array-prefix bugs, helper contracts and local updates. Its snippets run directly from the README with `node verify/examples/check-readme.mjs`.

From the repository root, after `pnpm install --frozen-lockfile`:

```sh
pnpm verify verify/examples/valid.ts
pnpm verify verify/examples/bugs.ts
pnpm verify --timeout 60000 verify/examples/collections.ts
pnpm verify verify/examples/calls.ts
pnpm verify verify/examples/calls-bugs.ts
pnpm verify --timeout 60000 verify/examples/loops.ts
pnpm verify --timeout 60000 verify/examples/loop-gaps.ts
pnpm verify --timeout 60000 verify/examples/callbacks.ts
pnpm verify --timeout 60000 verify/examples/callback-bugs.ts
pnpm verify --timeout 60000 verify/examples/heap.ts
pnpm verify --timeout 60000 verify/examples/heap-bugs.ts
node verify/bin/jsverify.mjs --json verify/examples/bugs.ts
node verify/examples/remeda/check.mjs
node verify/examples/remeda/check-calls.mjs
node verify/examples/remeda/check-imports.mjs
node verify/examples/project/check-project.mjs
node verify/examples/lodash/check.mjs
node verify/examples/ramda/check.mjs
pnpm verify --timeout 60000 verify/examples/remeda/composed.js
make test-verify
```

The valid file verifies bounded doubling and a scalar clamp. The bugs file reports three counterexamples: `NaN` defeats an equality contract, a finite input doubles to infinity, and a broken clamp returns a value above the upper bound. Every reported counterexample is replayed against the actual function in Node.

The collections file verifies a nonempty first-element read, pair swapping, `take` via `slice`, a clamp with an object parameter, record copying, and an optional lower bound. Array index arithmetic can require a larger solver budget; a timeout remains `unknown`.

The Remeda check uses a pinned upstream `take` fixture. It verifies the unchanged eager body's prefix property for every numeric count. It also verifies exact length with a prefix under a safe nonnegative integer count. The check then shifts the slice by one and requires a replay-confirmed failure of the element contract while the length contract still holds. The check exits 0 when all these expected outcomes hold. Source hashes, provenance, and the MIT license are in `examples/remeda/`. It does not verify Remeda's wrapper dispatch or lazy pipelines.

The calls example verifies a clamp wrapper and a first-element wrapper through helper contracts. The calls-bugs example reports a real unmet helper precondition and an `unknown` caller whose helper contract is too weak. The Remeda calls check verifies `take(take(array, 3), 2)` through the pinned eager helper's contract, then confirms a shifted wrapper's content failure while its length stays correct. Both Remeda checks run offline and fail if the pinned source or extracted declaration changes.

The imports check uses separate helper and caller files. It verifies the composed prefix, confirms the shifted wrapper's content failure, then weakens the helper's length contract. The helper still verifies, but the unchanged caller loses its proof and the graph hash changes. The pinned declaration stays unchanged. `make test-verify` runs test files serially because concurrent quantified proofs can exhaust their solver budgets.

The command exits 0 only when every loaded function is verified. Other verification outcomes exit 1. Invalid invocation and entry-file I/O errors exit 2. Missing dependencies are `error` outcomes at the import. `--timeout MS` sets one wall-clock solver-process budget per entry and its dependencies, including solver initialization and any worker restarts. The default is 10000 ms. Compilation and JavaScript replay retain their separate limits. `--json` includes source and dependency SHA-256 hashes, input assumptions, and trusted components. Witnesses are arrays/records with string leaves, including `NaN`, `Infinity`, `-Infinity`, `-0`, and `undefined`, so JSON preserves those values. Missing record keys remain missing.

## Select targets, reuse proofs, and reproduce failures

`verify` and `verifyFile` check every loaded function by default. Optional
`targets` select entry-module names or exact compiler IDs, plus all transitive
callees. Compilation still checks every loaded source module. Unsupported source
remains unsupported even when its function is outside the selection.

```js
import { verifyFile, affected, reproduce } from "./verify/index.mjs";
const options = {
	targets: ["checkout"],
	cache: { dir: ".jsverify", mode: "readwrite" },
	evidence: true,
};
const report = await verifyFile("src/cart.ts", options);
const plan = await affected("src/cart.ts", options);
const replayed = reproduce("src/cart.ts", report.evidence);
```

`affected` and `{plan: true}` run no solver and execute no source. Their
`plan.targets` contain exact keys, provisional receipt hits, `needsSolve`, and
pending callee IDs in `waitingOn`. A provisional hit still needs current-source
replay and current callee verification. Plans create no cache files or directories.

A receipt holds a feasibility witness for a previously proved exact query set.
It has no final verdict. Only freshly solved, replay-confirmed, final `verified`
functions produce receipts. Counterexamples, vacuity, uncertainty, errors, and
unsupported source never do. Every hit replays the current original source and
waits for every callee's current post-replay status. A rejected or replay-failed
hit enters one fresh solve and is repaired after a successful readwrite run.

Receipt keys include every solver-input field in the authoritative query state
graph. This covers expanded types, inlined specifications, contracts, helper
result shapes, and resolved imports. Source paths and spans remain diagnostic.
Equivalent query sets can share a receipt across targets or relocated projects.
A byte change anywhere in the trusted semantic closure invalidates all receipts.
The Acorn manifest includes the index, cache policy, static and side-effect
imports, literal dynamic imports, re-exports, and worker URLs. Unresolved dynamic
dependencies disable caching with a reason. Identity also includes the whole
installed Z3 package, its declared dependencies, Node version, platform,
architecture, and protocol. Configuration and source hashes remain in the report.
A configuration edit that produces identical queries can reuse a receipt.

Cache modes are `readwrite`, `readonly`, and `audit`. Readonly and audit create no
cache files or directories. Audit re-solves every selected target, uses fresh
results, and reports validation, replay, and logical disagreements. CLI audit
exits 1 for any disagreement. Readwrite uses unique process-owned temporary files
and atomic rename. It removes only recognized local-host stale temporary files
whose writer process has ended. Active, foreign-host, and unrelated files remain.

Receipt integrity and trustworthy writers are explicit assumptions. A forged
receipt with a valid benign witness can bypass the solver for buggy source.
Readonly does not authenticate receipts. One native witness is not a proof.
Audit re-establishes results by solving again. Z3 supplies no independent proof
certificates here. The report names the cache trust assumption whenever a hit
contributes to a result.

`evidence: true` records confirmed bugs with their original witnesses, exact
source graph and model identities, query keys, and failure signatures. Supported
plain witnesses undergo greedy shrinking with at most 300 candidate replays.
Only a smaller witness that confirms the same failure is kept. This is a replay
work limit and no minimality claim. Heap, predicate-table, and callback-probe
witnesses retain their originals and explicitly skip shrinking. Every persisted
witness passes the production whole-witness validator before reproduction.

`reproduce(entry, evidence, {target?, tsconfig?, shrunk?})` runs native replay with
no solver. Its status is `reproduced`, `not-reproduced`, `stale`, `incompatible`, or
`invalid-evidence`. It refuses a changed graph, model, or key. An identical graph
can move to another directory. It validates all witnesses in the artifact before
replaying any selected target. To reproduce a proof, rerun verification without
cache or use audit. Bug evidence is not a proof certificate or an offline source
snapshot.

```sh
node verify/bin/jsverify.mjs --target checkout --cache .jsverify src/cart.ts
node verify/bin/jsverify.mjs --plan --cache .jsverify src/cart.ts
node verify/bin/jsverify.mjs --cache .jsverify --cache-mode audit src/cart.ts
node verify/bin/jsverify.mjs --evidence bugs.json src/cart.ts
node verify/bin/jsverify.mjs reproduce --json bugs.json src/cart.ts
```

`--target` is repeatable. `--evidence PATH` accepts one source entry and writes one
bug artifact. `replay` is an alias for `reproduce`. JSON reports expose cache hits,
misses, actual solver work, writes, rejection reasons, blocked callees, and audit
disagreements. The default report shape and uncached outcome policy are unchanged.

## Stateful safety foundation

`checkStateful` checks scalar module state across external entry calls and
top-level awaits under explicit environment contracts:

```js
import {readFileSync} from 'node:fs';
import {checkStateful} from './verify/stateful/index.mjs';

const file = 'tests/verify/fixtures/stateful/pilots/search.ts';
console.log(await checkStateful(file, readFileSync(file, 'utf8')));
```

The proof checks initialization, arbitrary steps and interference with every
other pending activation. Native trace replay confirms property failures.
Witness-search depth never bounds a proof. Number/boolean state, immutable
primitive captures and declared operation outcomes are supported. The scheduler
drains microtasks between external actions. General reference state remains
unsupported; settling assumptions are unused by safety. The restricted
protocol extension below adds listeners and advisory cancellation. This API has its own source subset and does not use P caching.

See [the safety foundation receipt](reports/roadmap/C1-landing.md) for scope,
assumptions, independent reviews and the final 371-test combined run.

## Conditional invocation completion

Scalar modules may add `// leads work completes` to require every invocation
of `work` to return normally or reach declared environment rejection. This does
not require a successful result, a published update or global draining. The
[one-await fixture](../tests/verify/fixtures/stateful/completion/one.ts) and
[two-await fixture](../tests/verify/fixtures/stateful/completion/two.ts) show the
syntax. Each reached operation must declare `// settles eventually`; a continuing
runtime and total declared calls are explicit premises. Safety uses none of
those progress premises. The source-control rank and outcome-existence checks
cover arbitrary modeled sequences, without a hidden event-count bound.

Reports separate `safety` from `completion.goals`. A missing settlement premise
is a symbolic `liveness-gap`; an impossible outcome domain leaves completion
unknown. Finite replay never confirms an infinite failure, and `nativeConfirmed`
is false for completion. An optional `// fairness resumptions weak` line is
recorded as `requested` and adds no premise or check: the fixed C1 profile
discharges weak resumption either way. That discharge needs every structural
plan obligation and every segment query to be proved. Each segment's
totality, progress, rank and outcome checks share one query, so when any of
them fails, or safety does not verify first, weak resumption is reported
`missing` alongside the cause. The goal's `reason` is then
`safety-prerequisite`, `outcome-viability` or `completion-obligation`.
Loops, Promise adoption, global leads-to, exact counts and protocol
completion remain unsupported. The [completion receipt](reports/roadmap/completion-ownership-integration.md)
records the source-bound compiler checks, trust, review limits and 535-test
hosted validation.

## Restricted listener and advisory protocols

The same `checkStateful` API admits two separate source subsets. The complete
[listener fixture](../tests/verify/fixtures/stateful/protocols/listeners.ts)
selects `// protocol node22-event-target-v1` on an ambient `EventTarget`.
Its registry starts empty and source-owned. Synchronous, parameterless arrows
capture immutable primitives. Repeated arrow evaluation creates distinct
closures; aliases preserve identity. Duplicate add is a no-op. A simple
expression-bodied returned remover supports idempotent cleanup.

The separate [advisory fixture](../tests/verify/fixtures/stateful/protocols/advisory.ts)
uses `// abort advisory signal` on a declared operation's signal parameter.
Compatible inputs may alias, and input signals may already be aborted.
Constructors allocate fresh controller/signal pairs. Abort changes signal
contents without settling or deleting requests. Legal late fulfillment and
already selected responses remain possible. Rejection requires `// rejects`.

Source aborts and their induction rules use the same persistent state update.
The checks bind changed signal contents and preserved request/invocation
membership to that update and to the original source action. Substituting a
matching rule name without its clauses is rejected. Private membership-deletion
mutants fail the abstract checks; native replay remains the check for individual
application failures. The protocol model and compiler remain trusted.

Proofs check creation, removal, unary and pairwise preservation, and both
registration index/occurrence directions over arbitrary representatives.
No finite identity pool or event limit enters the queries. Protocol dispatch
observes adjacent handler cuts and an empty-dispatch stutter. A nonempty
dispatch has no additional outer `always` endpoint check. C1 action cuts remain
unchanged.

Native replay uses Node v22.23.1, real closures, separate observer listeners,
strict timed realms, and killed/reaped worker processes. Version-2 traces bind
source, executable, assumptions, protocol, and schema hashes. Typed handle
identities travel separately from binary64 bit encodings. Every action suffix
is validated, even after an earlier property violation.

This first unit requires ambient targets, separate listener/advisory modules,
and at most one protocol await per entry. Scalar C1 entries retain multiple
awaits. Unsupported forms report original source spans: payload access,
options, EventEmitter, signal-as-target overlap, mutable captures, asynchronous
listeners, handler registration mutation, reentrancy, imports, general reference
stores, helper calls, protocol-reading pending clauses, stronger abort policies,
and count, uniqueness, or temporal clauses. General immutable capture
expressions may need stronger source invariants; the checker never assumes a
finite or safe captured number.

## Write a contract

Put one expression per contract line directly above a function declaration or a `const` function expression:

```ts
// requires Number.isFinite(x)
// requires Math.abs(x) <= Number.MAX_VALUE / 2
// ensures Number.isFinite(result)
// ensures x * 2 === result
export const double = (x: number): number => x * 2;
```

Parameter types are input assumptions. A `number` includes `NaN`, both infinities, signed zeros, and subnormals. The verifier does not silently assume finite numbers or safe integers. JavaScript files use JSDoc types instead:

```js
/** @param {number} x */
// ensures Object.is(result, x)
export function identity(x) {
	return x;
}
```

Every target needs an `ensures`. In `ensures`, `result` names the returned value, even when the body declares its own local `result`. `requires` and `ensures` can mention parameters, but not function-local variables. Parameter types and `requires` must hold at entry. The verifier checks calls within the analyzed source; external callers must meet those assumptions. A TypeScript annotation does not validate untyped runtime callers.

## Arrays and records

```ts
// requires values.length > 0
// ensures result !== undefined
// ensures Object.is(result, values[0])
export function first(values: readonly number[]) {
	return values[0];
}

// ensures Object.is(result.x, point.x)
export const copy = (point: { x: number; y: number }) => ({ ...point });
```

Array input types are `number[]`, `boolean[]`, their `readonly` forms, `Array<T>`, and `ReadonlyArray<T>`. Arrays are ordinary dense arrays with standard prototypes and no extra properties or species overrides. Every legal JavaScript length, from 0 through 2^32 − 1, is in the proof domain. Elements still include nonfinite numbers and signed zeros.

Supported operations are `.length`, numeric indexing, array literals, a single-array spread copy, and `.slice(start?, end?)`. Slice follows JavaScript's rules for negative, fractional, `NaN`, infinite, and undefined indices. Out-of-range element reads produce `undefined`. They are not arbitrary numbers or automatic safety failures. Constructed arrays can contain dense undefined elements, such as `[values[0]]` when the input is empty.

Records use inline types such as `{ min: number; max: number }`, nested required records/array fields, and optional primitive fields such as `{ min?: number }`. They have declared own enumerable data properties, ordinary prototypes, and no getters, proxies, or extra properties. Type and environment assumptions appear in the report. JSDoc accepts balanced inline shapes, for example `@param {{min: number, max: number}} bounds`.

Record literals, shorthand properties, property reads, and record spread are supported. Own-key presence is separate from the field's value: spreading `{min: undefined}` overwrites an earlier `min`, while spreading `{}` leaves it intact. Optional fields that could expose inherited `Object.prototype` names are rejected. Reference comparisons use identity, including shared arguments and nested references; the [heap rules](design/heap.md) describe copies and mutation frames.

Witness replay materializes at most 256 elements per input array. When a model is too large, a separate witness search tries those smaller lengths. These constraints are never added to a proof query. If no manageable witness is found, the result is `unknown`, not `vacuous` or `verified`. This also applies to precondition witnesses.

## Array contents in contracts

`every` states a property about every element of a dense array:

```ts
// ensures result.length <= values.length
// ensures result.every((value, index) => Object.is(value, values[index]))
export const take = (values: number[], n: number) => n < 0 ? [] : values.slice(0, n);
```

The element contract preserves values and order, including `NaN` and signed zero. It does not specify how many elements to return. A length contract states that part separately. Numeric `===` instead of `Object.is` fails when a copied element is `NaN`.

`every` is accepted in `requires` and `ensures`, including nested callbacks and Boolean expressions such as negation, conditionals, and equality. It is unsupported in function bodies. The callback must be a non-async, expression-bodied arrow with zero, one, or two simple parameters. The first receives the element and the second receives its numeric index. Parameter names cannot shadow an existing binding or a verifier builtin. The third array parameter, `thisArg`, block bodies, destructuring, defaults, rest parameters, mutation, and unmodeled calls are unsupported. Predicates return booleans or `undefined`; `undefined` is false. Other JavaScript truthiness conversions are unsupported.

An empty array satisfies `every` without visiting an element. A dense array containing `undefined` visits that value. Sparse arrays remain outside the input domain. Replay evaluates the original contract text with JavaScript's native `every`.

The proof covers every valid index at every native array length. A guarded 32-bit universal quantifier represents the contract, including when it appears under negation or in a precondition. This is a universal property, not a check of selected indices. Quantifiers can make the solver return `unknown`. Adding offsets to callback indices can also require more solver time; the verifier retains binary64 arithmetic and does not replace it with wrapping index arithmetic.

The source-string API checks one module without reading files:

```js
import { verify } from "./verify/index.mjs";

const report = await verify(source, { file: "existing.ts", timeoutMs: 10000 });
for (const outcome of report.outcomes) {
	console.log(outcome.fn, outcome.status);
}
```

## Calls between functions

A function can call another named top-level function in the same source file:

```ts
// ensures Object.is(result, value)
export const caller = (value: number) => identity(value);

// ensures Object.is(result, value)
export const identity = (value: number) => value;
```

Forward references work because all supported top-level statements are function bindings. Every function needs an `ensures` contract and a supported body. Calls take exactly the declared number of arguments. Recursion, dependency cycles, unresolved callees, spread arguments, and ordinary source calls inside contracts are unsupported. Local bindings take precedence over top-level names; typed predicate bindings use the callback rules below.

A caller must establish the helper's parameter domain and `requires` on every path where the call executes. Optional values need proof of definedness before entering required parameters. Records must meet the helper's own-field requirements and contain no extra fields. Arrays passed to dense-array parameters must have defined elements of the right type. Statically incompatible data shapes are unsupported; symbolic domain failures become call obligations.

The caller receives a fresh value constrained by the helper's `ensures`. The helper's body supplies its return shape but is not inlined into the caller's proof. Return shapes include optional fields, optional scalars, and dense arrays containing `undefined`. Length and value properties belong in `ensures`. A helper with `ensures true` gives its caller no additional value guarantee, even if the actual body returns its input.

Calls follow JavaScript evaluation order, including receiver-before-arguments evaluation, branches, and short circuits. A call can use facts from earlier executed calls, never its own postcondition or a later call's postcondition. Helper facts stay out of caller feasibility checks. An impossible helper postcondition cannot make its caller look vacuous.

Replay runs the original function bodies with monitored module bindings. The monitor checks actual helper arguments, preconditions, result shapes, and postconditions. Contract parameters are lexical arguments rather than VM globals. Every source execution and contract evaluation retains a replay time limit.

A reproduced violation made directly by the caller is a `counterexample` with a `call` field containing the real callee, actual arguments, and violated parameter domains or clauses. Its location is the caller's function span; the verifier does not claim to identify the individual call site. A failure inside a helper is `unknown` with reason `dependency-violation`.

An abstract counterexample that does not reproduce is `unknown` with reason `contract-gap`. Strengthening a helper's `ensures` may make the caller prove. Each helper is checked independently, and a caller becomes `verified` only if every dependency's final status remains `verified` after replay. Dependency checks are conservative: a syntactically present call to an unverified helper blocks a verified verdict even when its branch never executes. Unrelated functions can still verify.

The solver budget applies to the whole entry and its dependencies. Long call chains and repeated quantified contracts can exhaust it and return `unknown`.

## Pure callbacks and captured values

Generic helpers can take `(x: number) => boolean` predicates. The type states an
explicit input-domain assumption: pure total predicates on every binary64 number,
including NaN, infinities and both zeros, with present Boolean results and no NaN
payload inspection. Reports expose this assumption. Concrete source callbacks
must establish it; arbitrary JavaScript callbacks are not implicitly trusted.

```ts
// ensures result === predicate(value)
function apply(predicate: (x: number) => boolean, value: number) {
  return predicate(value);
}

// ensures result === (value > threshold)
function above(value: number, threshold: number) {
  const matches = (x: number): boolean => x > threshold;
  return apply(matches, value);
}
```

Expression arrows may capture immutable primitive parameters and `const` values.
Named callbacks use independently checked contracts and dependency gating.
Callback admission checks the full numeric domain before assuming its summary;
a callback requiring only positive arguments fails admission even when passed to
a search over an empty list. Applications also work inside `every` contracts.

The pinned [Ramda pilot](examples/ramda/README.md) proves the unchanged eager
`findIndex` function, then composes its generic contract with captured thresholds,
NaN tests and a named negative-zero predicate. Two seeded implementation bugs
produce confirmed counterexamples. Reports serialize predicates as SameValue
lookup tables with constant fallbacks, preserving NaN and signed zero.

The first slice supports only unary numeric-to-Boolean predicates. Mutable or
reference captures, effects, function storage/returns/identity, and higher-order
calls inside closures remain unsupported. Complex quantified queries and
unreplayable model tables remain unknown. See [the callback design](design/callbacks.md)
and [validation](reports/callbacks.md).

## Imports between local files

`verifyFile` and the CLI load named imports from local files:

```ts
// helper.ts
// ensures Object.is(result, value)
const identity = (value: number) => value;
export { identity as same };
```

```ts
// caller.ts
import { same as helper } from "./helper.ts";
// ensures Object.is(result, value)
export const caller = (value: number) => helper(value);
```

```js
import { verifyFile } from "./verify/index.mjs";
const report = await verifyFile("caller.ts", { timeoutMs: 10000 });
console.log(report.modules, report.graphSha256, report.outcomes);
```

Relative imports specify the exact `.js`, `.mjs`, `.ts`, or `.mts` filename. There is no extension guessing, JavaScript-to-TypeScript substitution, or directory lookup. Named function exports, local export lists, imported binding exports, named re-exports, and star barrels preserve aliases and defining function identity. Named default function declarations and default exports of existing function bindings are supported. Explicit exports override star exports. Conflicting star exports fail when imported, and stars exclude default exports. Namespace, anonymous default, side-effect, empty, dynamic, and absolute imports, URLs, and module cycles remain unsupported.

`verifyFile(entry, {tsconfig: "project/tsconfig.json"})`, or CLI `--project project/tsconfig.json`, opts into config paths. The config is strict JSON with only `compilerOptions.baseUrl` and `compilerOptions.paths`. Exact keys and keys with one wildcard map to exactly one target with an explicit supported extension. Exact keys win, then the longest prefix. Tied prefixes, fallback arrays, inheritance, JSONC, and other compiler options are rejected. There is no config discovery or baseUrl-only fallback.

Bare imports search ancestor `node_modules` directories. Packages need explicit `exports`, with a root target, exact subpath map, or `types`, `import`, and `default` conditions. Runtime imports select the first active import/default condition in JSON order. Type imports prefer types. Targets stay inside the canonical package directory. Packages require `type: module` for JavaScript/TypeScript sources. Wildcard exports, fallback arrays, unknown conditions, CommonJS, Node builtins, package self-references, main fallback, nested package scopes, symlinked package metadata, and package-relative escapes are unsupported. A package is analyzed source, never a trusted stub.

Local aliases, exported type bindings, and concrete generic aliases describe the same plain-data shapes as inline annotations. For example, `type Box<T> = {value: T}` and `type Vector<T> = readonly T[]` support `Box<number>` and `Vector<boolean>`. Aliases expand in their defining module's type scope, with exact generic arity and no recursion or unresolved parameters. Generic parameters have no constraints or defaults. Every alias is validated, including unused declarations. Generic templates are validated with primitive placeholders; each concrete instantiation is checked again against the supported data domain.

All explicit type imports and exports resolve, even when unused. Mixed imports and all-type named imports work. This replaces the earlier erase-without-resolution behavior. Missing type files or exports are errors. Source-string verification rejects type imports and re-exports without reading files. Parameter assumptions include expanded shapes and defining alias files/spans. Return and local annotations are validated but do not override inferred runtime values or add trusted facts.

Every canonical file is read once per run. The snapshot supplies proof source, replay source, raw-byte hashes, and diagnostic positions. Invalid UTF-8 is an `error`. `modules` lists source paths, SHA-256 hashes, and import edges, with the entry first. `dependencies` lists configuration and package metadata, including the nearest local package scope for `.js` and `.ts` sources. An explicit CommonJS scope is rejected. `graphSha256` covers entry-relative paths, source hashes, edges, and metadata hashes. Every new call reads the files again, so helper changes invalidate the graph hash without a cache.

Outcomes carry `file`, `span`, `line`, and `column`. Contract clauses retain their defining file. A call violation includes `callerFile` and `calleeFile`, alongside the declared function names. The CLI uses captured positions and does not reread source files.

Two modules can declare the same private name. Imports bind aliases to the defining function; export aliases create no local binding. Data locals and private function-expression self names take precedence over imports. Import aliases cannot use reserved builtin names. Each module replays in its own VM context, with monitored wrappers under its local names.

All functions in every loaded module need supported bodies and contracts and are checked, even when unused by the entry. Any unsupported construct aborts the run with its defining file and span. An unused failing helper is reported and causes a nonzero CLI exit; it does not block an otherwise independent function's `verified` status. Syntactic call dependencies do block callers until every callee's final status is `verified`.

Dependencies enter the solver queue before importers, with source order preserved within each module. Scheduling can defer a costly dependency while independent targets run. Reports retain the original order. One solver budget covers the graph. Large graphs can return `unknown`. The [import design](design/imports.md) records identity, replay, and snapshot ownership.

## Proof scheduling and backend capabilities

Each request uses at most two isolated workers, with one active query per worker. A target's turn receives the remaining wall-clock budget divided by the number of rounds needed to serve unfinished targets in two slots. With two targets, both can run up to the original deadline, so a costly proof does not need an artificial interruption to give a cheap target an opportunity. A timeout yields to a queued target. The unfinished target returns at the end of the queue with completed phase evidence retained. Initialization and restarts consume the same original deadline. Very small budgets can expire before every target gets a turn.

This policy explicitly permits two workers' CPU and memory use. The worker cap is fixed, independent of graph size. `timeoutMs` remains one wall-clock request budget, not a fresh budget per worker or target. All workers stop at the original deadline and are reaped before the request returns.

`verify` and `verifyFile` accept an integer `timeoutMs` from 1 through 180,000 ms, with a default of 10,000 ms. CLI `--timeout MS` uses the same range and default. The solver budget includes worker initialization, all query phases, and restarts across the selected graph. Source loading, compilation, and JavaScript replay remain outside that solver deadline. Native replay keeps its separate 100 ms limit, and replay-witness materialization limits stay unchanged. A larger requested budget gives costly obligations more time but does not guarantee a proof. Exhaustion remains `unknown`, and an unverified dependency still blocks its callers.

The parent retains completed query evidence and outcomes. A worker crash or hard timeout cannot erase unrelated completed results. A hard timeout kills and reaps the worker, and a later target can use a replacement if time remains. A caller still needs every callee's final post-replay status to be verified.

`backend.mjs` exposes the internal worker boundary: `start(remainingMs)`, `check(obligation, turnRemainingMs)`, and `close()`. Z3 advertises SMT-LIB 2, binary64, bitvectors, uninterpreted functions, quantifiers, and model extraction. The current frontend requires that conservative capability profile. The worker returns only `sat`, `unsat`, or `unknown`; the parent combines those answers and replays witnesses. The public API has no backend override or additional budget option.

Queries identify their target, phase, and domain. Full-domain phases are `feasibility` and `postcondition`. Separate `feasibility-witness` and `counterexample-witness` phases may limit array lengths solely to obtain replayable inputs after a full-domain sat result. An unsat bounded witness query never establishes a proof or vacuity.

The compiler emits separate call-safety obligations and individual ensures under the same callee facts as the combined formula. Every full-domain conjunct must prove unsat before a target can verify. A sat conjunct supplies a candidate for source replay. Completed conjuncts survive retries; each remaining conjunct still uses the original turn and request deadline. A bounded counterexample search negates only the same failing conjunct. Splitting these queries adds no assumptions or trusted axioms.

Resource and backend diagnostics include an `obligation` object with `target`, `phase`, `domain`, and `backend`, plus the number of attempted queries. Postcondition phases also include one-based `postcondition` and `postconditionCount` fields, including call-safety conjuncts. `request-timeout` identifies the pending phase when the original deadline expires. `solver-unknown` includes `solverReason`. `worker-error`, `invalid-response`, and `backend-capability` are errors. Missing capabilities, malformed witnesses, and invalid query results fail closed. The CLI prints this attribution. See the [backend design](design/proof-backends.md) for the policy and test commands.

## Interpret the outcomes

- `verified`: the preconditions are satisfiable, and Z3 finds the negated postcondition unsatisfiable under the source encoding.
- `counterexample`: Z3 finds inputs, and replay confirms a postcondition failure, an unmet call requirement, an undefined specification operation, or an observed frame/store violation. Native bodies run in a fresh Node VM; exact contracts use rational replay. The report contains inputs and failed clauses, with a return value or failed call when execution reaches one.
- `vacuous`: the preconditions contradict each other. This is not reported as verified.
- `unknown`: a resource limit, solver uncertainty, or disagreement between the encoding and JavaScript replay prevents a verdict.
- `unsupported`: the source or contract uses a construct the verifier cannot faithfully interpret.
- `error`: invalid syntax, a missing postcondition, or a solver failure prevents checking.

`unknown` reasons include `request-timeout`, `solver-unknown`, `witness-too-large`, `contract-gap`, `dependency`, `dependency-violation`, `replay-timeout`, `replay-mismatch`, `witness-invalid`, `frame-write`, `frame-inclusion`, and `store-domain`. The CLI prints the reason and explains a call violation separately from a returned-value counterexample.

## JavaScript number semantics

Ordinary source and contract arithmetic use IEEE-754 binary64 with round-to-nearest, ties-to-even. Explicit `real(...)` expressions select exact specification arithmetic.

Numeric `==` and `===` use `fp.eq`: `NaN` is unequal to itself and positive zero equals negative zero. Numeric `Object.is` equates NaNs and distinguishes zero signs; reference comparisons use identity. Strict equality preserves type differences. Loose equality requires compatible primitive types, with explicit undefined handling.

Undefined values retain their own tag. For example, an empty `values[0]` is undefined and `Number.isNaN(values[0])` is false, but `values[0] + 1` produces NaN. Nullish coalescing (`??`) can supply a fallback. Optional booleans preserve undefined through `&&`, `||`, and conditionals. Other implicit coercions remain unsupported.

Consequently, `ensures x * 2 == result` fails on `NaN` but allows infinity after overflow. Add `Number.isFinite(result)` when a finite result is required. `Number.isSafeInteger` is available when that is the desired property; exact representability and safe-integer status are different requirements.

## Exact contracts, entry values, and checked specifications

`real(numberExpression)` embeds the exact rational value of a binary64 number.
The verifier must prove that the value is present and finite wherever the
expression executes. `real("0.1")` constructs the exact decimal 1/10;
`real("1/3")` constructs a fraction. String literals have at most 1024
characters and decimal exponents between -1000 and 1000.

Real values support `+ - * /`, unary signs, comparisons, equality, and
conditionals. Both operands must be real. Division adds a nonzero-divisor
obligation. Real zero has no sign. JavaScript `Object.is` still distinguishes
signed zeros on native values. Real values cannot enter runtime bodies,
parameters, arrays, records, or JavaScript builtins. There is no implicit
conversion or mathematical-to-JavaScript cast.

```ts
// requires x === 0.5
// ensures real(result) === real(old(x)) + real("1/2")
const addHalf = (x: number) => x + 0.5;
```

The bridge on `result` checks finiteness; the equality checks exactness of the
runtime operation. With unrestricted finite `x`, this example can round or
overflow and the exact contract fails. `real(0.1 + 0.2)` embeds a rounded
JavaScript addition, while `real(0.1) + real(0.2)` adds the exact binary64
operands. Neither equals the exact decimal `real("0.3")`.

Requires clauses are ordered. Earlier true clauses can establish a bridge's
domain, as can short-circuit guards within a clause. `requires real(x) >
real("0")` alone has a definedness counterexample on nonfinite inputs. It
cannot silently exclude those inputs. Such outcomes carry
`phase: "requires-definedness"`. Postcondition definedness is checked under
the explicit requires. Quantified callbacks require definedness for every
element, independently of Boolean polarity.

`old(expression)` in ensures, loop invariants and decreases evaluates over function-entry parameters. It cannot read
`result`, body locals (including one named `result`), or callback locals. Each invocation captures a recursive
snapshot of supported plain data, preserving absent keys, explicit undefined,
NaN, and signed zero. The [heap rules](design/heap.md) extend this to shared identity and selected primitive writes.

An exact `// @spec` marker selects a specification-only expression-bodied
function. It accepts existing JavaScript data types and can return a native
data value or a real scalar. Its body uses the contract expression language.
Every specification needs ensures and is checked independently:

```ts
// @spec
// requires Number.isFinite(x)
// ensures result
const reflexive = (x: number) => real(x) + real("0") === real(x);

// requires Number.isFinite(x)
// ensures reflexive(old(x))
const identity = (x: number) => x;
```

Calls in contracts and specification bodies can name only marked functions,
including named local imports. Each call proves its parameter domain and
requires. Definitions are expanded; their postconditions are never assumed.
Final dependency gating still requires every used specification to verify,
including inactive syntactic calls. False, vacuous, unknown, recursive, and
circular lemmas cannot justify a verified consumer. Runtime bodies cannot call
specification functions, and specifications cannot call runtime functions.

Mathematical replay uses reduced BigInt fractions and exact binary64 bit
decomposition. Native operations keep their JavaScript behavior. The exact
interpreter is an added trusted component; successful checks are not Rocq
certificates. The [specification design](design/specifications.md) records the
proof rules and limits.

## Shared references and mutation frames

Objects and arrays have identity. Input references may alias across parameters
and nested fields; literals, spreads and slices create fresh shallow copies.
Write permissions are explicit:

```ts
// modifies left.value
// ensures Object.is(result, left === right ? 1 : old(right.value))
function setAndRead(left: { value: number }, right: { value: number }) {
  left.value = 1;
  return right.value;
}
```

A record path grants permission for one required primitive field. An array path,
such as `modifies values` or `modifies box.values`, grants permission for its
existing elements. No clause means an empty input footprint. Fresh local storage
is writable. Permission applies to attempted writes, including no-ops and writes
later restored; helper footprints must fit the caller's permission.

`old(a.x)` reads entry contents; `old(a)` retains its identity, so `old(a).x`
reads the current field. Reports add `aliases` groups, and replay reconstructs
shared storage. A write monitor confirms input-graph frame violations. Unobserved
abstract frame violations stay unknown. Length/shape changes, reference stores
and optional-field writes remain unsupported. Loops can change existing
primitive contents under the induction rules below.

See [heap.ts](examples/heap.ts), [deliberate failures](examples/heap-bugs.ts),
[the design and replay limits](design/heap.md), and
[validation](reports/heap.md). Run `node verify/conformance/heap.mjs --mutations`
for independent alias replay and four heap-specific verifier mutants.

## Loops with induction

Use `invariant` and `decreases` comments immediately above a `while` or C-style `for` loop:

```ts
// ensures result === values.length
function scan(values: readonly number[]) {
	let i = 0;
	// invariant Number.isInteger(i) && 0 <= i && i <= values.length
	// decreases real(values.length) - real(i)
	while (i < values.length) { i++; }
	return i;
}
```

The verifier checks initialization, preservation and each back-edge's rank. The measure must be defined, nonnegative and drop by at least one exact unit. Normal exits and early returns must establish ensures. Proofs cover all native array lengths without unrolling. `break` and `continue` preserve JavaScript scope and update order. Loop contracts may use checked specifications and the locals visible at the loop head; `old` reads function-entry parameters. A body local named `result` is such a local: an invariant reads its live value, while `result` in `ensures` still means the returned value.

Native measure arithmetic stays rounded: `n - i` means `real(n - i)`. Use `real(n) - real(i)` to request an exact difference. A stalled binary64 increment cannot establish termination.

A weak or wrong invariant can produce `unknown/induction-gap`, with its phase, source location and candidate input. Only replay of the unchanged source can confirm a contract bug. Witness searches prefer arrays and entry measures at most 256; these limits never enter proof queries. A timeout or unavailable small witness remains `unknown`.

Loops can write existing primitive array elements and required record fields,
including through scalar-returning helpers. `modifies` checks each attempted
write and helper footprint. The loop head forgets only the locations derived
from audited back edges, including fresh pre-loop storage and aliases.
Whole-array havoc requires invariants to describe unchanged elements too.
Initialization uses the actual pre-loop heap; test, update, `continue`, `break`
and return effects retain their JavaScript order. Invariants can name entry
elements with `old(values.slice())[k]`.

The [loop examples](examples/loops.ts) prove first-match search and counting bounds. The [loop design](design/loops.md) describes the scalar proof rules. The [mutating-loop receipt](reports/roadmap/K-implementation.md) records the compiler, rollback controls and the separate GPL-3.0 report pilot. Nested loops, labeled jumps, `do`, `for-in`, `for-of`, `var` declarations inside a loop, runtime allocation in repeated loop parts, reference-returning or runtime-allocating helpers, and targets chosen from changing loop values remain unsupported.

The [gap examples](examples/loop-gaps.ts) contain correct implementations with an incorrect invariant and a constant measure. Both return `unknown/induction-gap`, and the CLI exits 1. Correcting an annotation can close a proof gap without changing the function body.

The [pinned Lodash search fixture](examples/lodash/README.md) proves an unchanged upstream `strictIndexOf` body: integer result, bounds, first match, absence and termination. It covers dense numeric arrays of every native length and valid integer starting indices. Both an off-by-one return and a skipped first match produce replay-confirmed counterexamples. Run `node verify/examples/lodash/check.mjs` for the offline proof, provenance checks and native comparisons.

The [pinned es-toolkit fixture](examples/es-toolkit/README.md) proves only the documented empty-array results of unchanged `sum` and `mean`: `+0` and NaN. `mean` composes through its original `./sum.ts` import. Wrong signed-zero and NaN claims and a seeded return bug produce native-confirmed counterexamples. No nonempty or real-number property is claimed. Run `node verify/examples/es-toolkit/check.mjs`.

The [pinned harmonicMean fixture](examples/simple-statistics/README.md) checks
the unchanged simple-statistics 8.0.0 implementation over every dense singleton
with a finite positive element. It proves total return and termination, then
replays a failure of `result > 0`: reciprocal overflow makes the result `+0`.
Both goals use the same requires and invariant. The checker also exercises P's
evidence/reproduce roundtrip and refuses stale source and model identities.

## Supported source

This section describes `verify`, `verifyFile` and the CLI. The
[stateful safety API](#stateful-safety-foundation) has its own source subset.

Supported functions take the primitive or collection data types above and return a compatible data shape on every syntactic path. Primitive `| undefined` types are also accepted. Bodies can use initialized local `const`, `let`, and `var` bindings with simple names outside the builtin and verifier set, multiple declarators, blocks, `if`/`else`, expression statements, and `return`. Expressions include numeric, boolean, and undefined values, arithmetic `+ - * /`, unary `+ - !`, comparisons, primitive equality, `&&`/`||`/`??`, conditional and sequence expressions, and the collection operations above.

An unshadowed `throw new Error("literal")` with exactly one string literal
argument is admitted only when its path can be proved unreachable under
requires and preceding helper facts. The compiler adds an ordered
`throw-unreachable` check and drops that continuation without adding a return.
An always-throwing function still lacks a supported return. Computed messages,
shadowed constructors, other thrown values, and `try`/`catch` are unsupported,
even on dead paths. This syntax rule does not model Error construction.
Reachable native exceptions remain `unknown/replay-mismatch`, without confirmed
throw attribution. Unconfirmed abstract candidates inside or after a loop are
`unknown/induction-gap`. See the [guarded-throw contract](design/guarded-throws.md).

Local scalar bindings support `=`, numeric `+=`, `-=`, `*=`, `/=`, and numeric prefix/postfix `++` and `--`. Operands and arguments evaluate left to right. Short circuits suppress both writes and calls. Branch joins retain writes, and leaving a block restores shadowed names while preserving writes to outer bindings. Local `let` and `const` bindings have block scope; `var` bindings have function scope. Parameters cannot be written, so contracts always describe entry arguments. Reference bindings retain their identity; selected primitive cells may be written under the explicit heap/frame rules.

An ordinary body-local `let`, `const` or `var`, including a block or `for` initializer declaration, may be named `result`. Parameters, callback and `every` parameters, function names, imports, module bindings and type aliases still reject `result`, as every local still rejects the other reserved names.

Assignments preserve a binding's primitive scalar type. Number and boolean bindings can receive undefined and later regain a value of their original type. A binding initialized with only undefined cannot change to another type. Uninitialized declarations, reads or writes before declaration, repeated `var` declarations, and `var` redeclarations of parameters are rejected explicitly. A later declaration still masks an outer name, so a read before a local declaration cannot accidentally resolve a module function. Assignments and updates are unsupported in contracts. The [scalar-state design](design/scalar-state.md) records the scope and evaluation rules.

The builtin allowlist is `Math.abs`, `Number.isFinite`, `Number.isNaN`, `Number.isInteger`, `Number.isSafeInteger`, `Object.is` on admitted data, `Array.isArray`, and the standard numeric constants. Direct calls to supported top-level functions and named imports use their contracts. Conditions accept booleans or undefined; numeric/object truthiness is unsupported. Unknown calls, shape-changing heap operations, reference assignments, logical/bitwise compound assignments, async functions, generators, and optional/default/rest/destructured parameters are unsupported. Sparse arrays, nested array elements, array concatenation/spread appends, methods/getters and optional reference fields are unsupported. Runtime generic functions/calls, recursive aliases, interfaces, ambient declarations, namespaces, type assertions, non-null assertions, local type declarations, conditional/mapped types, and unresolved types are rejected explicitly. `%` is rejected because IEEE remainder would not implement JavaScript remainder correctly. An analysis has a limit of 128 source paths.

Runtime top-level statements are supported function declarations, `const` function expressions, named imports, and local named exports. TypeScript uses Node's experimental `stripTypeScriptTypes` in offset-preserving mode, followed by Acorn; Node may emit an experimental-feature warning. A small type grammar reads runtime parameter annotations from the original source, including nested field separators that stripping erased.

The pinned Remeda checks verify an extracted eager declaration after type stripping, with numeric-array JSDoc assumptions and contracts. Higher-order helpers such as `purry` and runtime generic specialization need further work before an entire Remeda module can be verified. The offline project fixture combines the unchanged eager declaration with a complete pinned D3 identity module, adding only specification comments to D3. It checks concrete aliases, barrels, runtime aliases, package exports, and config paths. See [project frontend policy](design/project-frontend.md).

## Architecture and trust

`modules.mjs` owns file resolution and source snapshots. `types.mjs` reads erased type declarations and module bindings. `source.mjs` owns syntax, contract parsing, lexical scope, linking, control flow, function headers, dependency checks, and call obligations. `heap.mjs` owns reference identity, shapes and persistent heap versions; `heap-witness.mjs` owns graph validation, shared materialization and native write observation. `data.mjs` owns data types, value views, JavaScript operation semantics, joins, parameter-domain checks, symbolic declarations, and primitive replay data conversion. `specifications.mjs` owns exact real operations, rational replay, entry snapshots, and contract replay generation. `proofs.mjs` owns obligations, proof evidence, and scheduling. `backend.mjs` owns the worker protocol, capability checks, response validation, and hard deadlines. `solver.mjs` owns Z3 execution and witness extraction in a subprocess. `predicate-witness.mjs` owns predicate table validation, bit-level keys and SameValue lookup. `index.mjs` owns replay outcome policy, monitored source replay, diagnostic positions, and final dependency gating. The CLI handles presentation. The [call-contract design](design/calls.md) records the proof-composition rule and its limits.

Number inputs are raw 64-bit bitvectors reinterpreted as binary64. This covers all JavaScript numbers and preserves signed zero without decoding the unspecified IEEE-bit conversion of a solver NaN. NaN payloads cannot be observed by this subset. Every arithmetic operation has explicit floating-point semantics, and numeric equality uses `fp.eq` rather than SMT structural equality.

Array references use identity-indexed functions with a 32-bit immutable length and versioned primitive contents. Focused compiler views expose a length and indexed value function. Literals, slices, and conditionals build these views directly, without SMT array or datatype theories; copies also receive fresh identities. An `every` contract adds a universal quantifier guarded by the array length. Callback indices are present unsigned integers that binary64 represents exactly, so indexed reads reuse the exact unsigned view. Optional values carry presence separately from payloads; records additionally carry own-key presence. These flags must guard every fast path, including array indices with cached integer payloads.

The model describes these operations with adequate runtime resources; allocation failures and out-of-memory behavior are outside its guarantees.

Each verification request owns its solver subprocesses, so concurrent API calls do not share Z3 state. Each distinct obligation has its own solver, and all targets and workers in one request share a deadline. The parent kills a process that exceeds its turn budget. Initialization errors and killed workers cannot produce new verified verdicts. Completed evidence remains available. A satisfiable precondition also gets a JavaScript witness check; a counterexample requires an actual failing source execution.

Trusted components are Acorn, Node's type stripping, local module resolution and snapshots, our source translation, exact rational specification replay, Z3 and its WASM bindings, standard unmodified `Number`/`Math`/`Object`/`Array` builtins and prototypes, the heap witness/write monitor, and the JavaScript runtime. Tests check this connection but do not formally prove the translation correct. Successful verification is not an independently checkable Rocq certificate. Predicate witnesses are replayed as pure total JavaScript functions backed by solver tables with `Object.is` keys. Reports name that additional trust when it is used, for feasible-witness checks as well as counterexamples.

Two design candidates and an independent cross-judge selected this split over a single verifier module using the TypeScript compiler API. The installed native TypeScript 7 package has no stable `createSourceFile` API. The synthesis retains explicit missing-contract and vacuity outcomes, JSON-safe witnesses, and per-file solver isolation. The initial slice deferred mathematical specification arithmetic.

The exact specification layer adds explicit bridges and definedness checks to
that initial design. It keeps runtime arithmetic unchanged and expands checked
pure definitions rather than trusting user-supplied axioms.

The collections design selected structural views over bounded tuples or SMT aggregate datatypes. It retains native undefined behavior instead of adding out-of-bounds obligations. The independent design review identified key presence during spread and inherited optional names as necessary distinctions. The [prefix-contract design](design/prefix.md) adds native `every` contracts over those views. The [heap model](design/heap.md) adds shared identity and persistent content versions; focused value views retain the collection operation semantics.

`tests/verify/source.test.mjs` exercises the public API and CLI. It compares source verification with V8 on numerical edge cases for each supported binary operator and numeric builtin, checks branch behavior, confirms failing executions, and exercises rejection, vacuity, original-source spans, and resource exhaustion.

`tests/verify/scalar-state.test.mjs` covers local updates, captured reads, assignment values, binary64 edge cases, branch joins, early returns, block scope, shadowing, short circuits, ordered call facts and arguments, and fail-closed effects. Incorrect update contracts produce replay-confirmed counterexamples.

`tests/verify/collections.test.mjs` covers array/object examples, V8 slice edge cases, structured counterexamples, key presence, undefined coercions, large-witness handling, reference identity and confirmed unpermitted writes, and rejection of sparse arrays and exotic objects.

`tests/verify/predicates.test.mjs` and `predicate-models.test.mjs` cover callback admission, captures, identities, quantifier scope, native probe replay, table limits and numeric keys. `ramda-find-index.test.mjs` checks the pinned generic search and seeded bugs.

`tests/verify/prefix.test.mjs` covers universal array contracts, nesting and Boolean polarity, callback scopes, native value semantics, unsupported syntax, and witness limits. `tests/verify/remeda-take.test.mjs` checks the pinned upstream eager body, a mutation that changes contents while preserving length, and fixture drift.

`tests/verify/calls.test.mjs` covers modular calls, evaluation order, short circuits, opaque summaries, optional results, replay namespaces, dependency failures, and unsupported calls. The domain table checks symbolic call requirements against concrete replay conformance. CLI tests cover call diagnostics, replay budgets, and transitive gating after replay. `tests/verify/remeda-calls.test.mjs` checks real prefix composition and a shifted wrapper.

`tests/verify/imports.test.mjs` and `imports-cli.test.mjs` cover aliases, module scopes, canonical diamonds, helper edits, opaque contracts, dependency positions, post-replay gating, exact resolution, UTF-8 and BOM handling, and rejected import forms. `remeda-imports.test.mjs` checks the pinned helper across actual files and confirms that weakening its contract removes the unchanged caller's proof.

`tests/verify/proof-backends.test.mjs` uses a controlled clock and backend to check scheduling in both target orders, retained evidence, one shared budget, and fail-closed witness policy. `backend-process.test.mjs` checks actual process interruption, worker/protocol failures, capability rejection, real Z3 assertion isolation, and independent concurrent source requests. Deadline tests trigger the timer directly instead of asserting machine speed.

`tests/verify/project-frontend.test.mjs` checks concrete aliases, type provenance, barrels, default bindings, package/config policy, metadata invalidation, read-once snapshots, unsupported erased syntax, and the pinned offline project.

`tests/verify/local-result.test.mjs` covers body-local `result` declarations: return-value meaning in ensures, live loop invariants, closure and `every` namespaces, TDZ, scope exit, native-confirmed wrong claims and the binders that still reject the name. `tests/verify/es-toolkit-sum-mean.test.mjs` checks the pinned es-toolkit empty-array proof.

`tests/verify/specifications.test.mjs` covers exact rational replay, finite
bridges and ordered requires, fractional and rounded operands, overflow,
entry snapshots, checked lemma reuse, imported specifications, recursive and
false lemmas, and scoped obligations under quantified and negated contracts.

## Run the independent conformance corpus

`make test-verify-conformance` runs native V8 comparisons and twelve semantic or
verdict-policy mutants in temporary verifier copies. `make test-verify` includes
these tests. The corpus covers the current supported subset with explicit edge
cases, small seeded binary64 samples, and original JavaScript execution.

To capture source, assumption, provenance, witness-replay, and mutation evidence:

```sh
node verify/conformance/run.mjs --seed 1592643597 --mutations > conformance.json
```

The corpus command exits 0 when expected outcomes and mutation detections match,
including the deliberate bad programs.

The default seed is `0x5eedd00d`. Each reported counterexample must reproduce in
an independent native execution. Call failures use separate native domain and
precondition checks. Mutation controls must pass before a changed verifier can
count as detected. Crashes and exhausted solver budgets do not count as mutation
detections. The [corpus design](design/conformance-corpus.md) describes the
supported fixtures and extension points. These finite checks provide conformance
evidence; the translator and solver remain trusted.

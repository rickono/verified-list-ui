# U landing receipt

U's `doneWhen` is: "Source-linked state properties and counterexample traces
are supported without a hidden event-count bound." The plan adds that U needs
"safety over arbitrary modeled sequences and explicit fairness for liveness."
Both hold within the first-layer C1/C2a domain documented in the
[verifier README](../../README.md). Neither predicate has been changed.

## What landed

| PR | Merge commit | Contribution |
| --- | --- | --- |
| [#16](https://github.com/rickono/verified-list-ui/pull/16) | `a60ae39` | C2a listener, cancellation and environment protocols over the C1 safety induction |
| [#18](https://github.com/rickono/verified-list-ui/pull/18) | `5fa3109` | Conditional completion with producer-owned compiled plans |
| [#19](https://github.com/rickono/verified-list-ui/pull/19) | `15782b1` | Local closures that own mutable state |
| [#20](https://github.com/rickono/verified-list-ui/pull/20) | `6cfbb0c` | Totality obligation rows follow their solver query; completion fairness and reasons documented |

The R/S/T receipt left U open because a compiled check could be changed and its
plan rebuilt. PR #18 corrected that at the producer and records it in the
[completion receipt](completion-ownership-integration.md).

## How the predicate is met

- **Safety over arbitrary sequences.** Stateful safety is an induction, not a
  bounded search. It has an `$init` unit, one step per entry segment, a
  `$reject` stutter when an operation declares `rejects`, and one keeps unit per step and pending site against an
  arbitrary other activation. No depth, pool or execution count enters a
  proof target. `verified` requires every unit to be verified or vacuous.
- **Source-linked properties.** `// state`, `// always` (with `old`) and
  `// pending` clauses are parsed from the source. Failures carry their
  original spans.
- **Counterexample traces.** A counterexample is reported only after native
  replay of the unchanged, type-stripped source confirms it. The trace is
  hash-bound, and environment outcomes are checked against declared premises.
  Replay faults give `unknown`, never a counterexample. Native search bounds
  limit discovery only, and are disclosed in `searched` on results that do
  not verify.
- **Explicit fairness for liveness.** Completion is conditional on
  per-request `// settles eventually` premises, a continuing runtime and total
  declared environment calls. Each is reported as an assumption with a use
  classification. A missing settlement
  premise is a symbolic `liveness-gap`. An impossible outcome domain leaves
  the goal `unknown`. The weak-resumption premise is discharged by the fixed C1
  profile, and `// fairness resumptions weak` is recorded as `requested`.
  `nativeConfirmed` is false for completion: a finite trace never confirms an
  infinite failure.

## Independent review

A fresh-context reviewer examined PR #19's head `f2638e4`, whose tree is main's at `15782b1`, for soundness on
the proof axis. Its verdict was PASS: no verified safety or completion result
that the admitted source fails, and no bound entering a proof. Its 22 cases are
retained in [review-U](review-U/README.md), with reports regenerated on this
tree. Its findings and their dispositions:

1. Totality rows ignored solver results: fixed in PR #20, and a second
   independent review passed that fix.
2. Weak resumption reads `missing` when a sibling check fails: the checks share
   one solver query, so this is documented rather than split.
3. `// fairness resumptions weak` changes no check: documented as informational.
   The historical implementation report's wording is left as written.
4. Entry arguments are sampled only from {0, 1} during counterexample search,
   so `a03-nan-arg` stays `unknown/induction-gap`. This is a disclosed discovery
   limit, not a false proof. It is a follow-up.
5. Nit: `throw new Error(...)` in completion mode is rejected with an
   adoption/allocation message. It fails closed. Follow-up.

Sol review delegates were rejected twice by automatic safety review on this
material and were not retried. Both reviews above used Claude subagents.

## Validation

- Main's tree after PR #19 (commit `15782b1`, tree `23c1e45`, run
  [46172202033](https://github.com/rickono/verified-list-ui/actions/runs/46172202033)
  attempt 2 on `f2638e4`, which has the same tree): 621/621 tests, 4/4 loop controls and 10/10
  numerical campaign stages. Attempt 1 failed only the recurring N21 solver
  timeout. Its compiled target hash is unchanged across `b5b801a`, `6215a62` and
  `f2638e4`, and it was rerun rather than relaxed.
- PR #20 head (`862b484`, run
  [46180173088](https://github.com/rickono/verified-list-ui/actions/runs/46180173088)
  attempt 4): 621/621 tests, 4/4 loop controls and 10/10 campaign stages.
  Attempts 1 to 3 failed only the `alias-inc-into` mutating-loop pilot, which
  ran out of its 60-second request budget. Earlier main runs proved it in
  25 to 38 seconds, and attempt 4 proved it in 53.9 seconds. Its proof key,
  which covers every solver query and the trusted-code identity, is
  byte-identical on main and on the PR head. A fresh run of main at `15782b1`,
  the PR's base
  ([46186806923](https://github.com/rickono/verified-list-ui/actions/runs/46186806923))
  passed it in 27.4 seconds. In a local Linux container it times out on both
  trees. The budget was not changed. This solver sensitivity is a follow-up.
- Locally, the focused completion and stateful batch passes 99/100 with the fix.
  The failure is a replay-containment timeout in stateful-boundaries. It fails
  the same way on unmodified main under the same load and passes alone and in
  CI. That is a follow-up.

## Limits

These are outside U's landed subset. The [verifier README](../../README.md)
has the full list.

- general reference state, parameter writes and cell type changes;
- loops without a parsed contract in stateful entries;
- a return before a later await;
- protocol-module completion;
- loops in completion entries;
- general Promise adoption;
- global leads-to;
- exact counts;
- wall-clock guarantees;
- checked infinite-word realizability.

Parser, frontend, compiler, the finite-control correspondence rule and Z3
remain trusted.

V and W remain open. V needs a real lifecycle or async bug reproduced from a
source-linked trace, with corrected code that satisfies the stated property.
PR #19 admits source-owned local closures in ordinary functions, but the
unchanged pinned p-event modules are still unsupported at their top-level
`'use strict';` directive. Module-level CommonJS and Promise admission are
still needed.

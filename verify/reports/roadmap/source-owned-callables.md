# Source-owned local callables

Status: **ISSUES**. The ordinary-source unit is implemented at `b7e82d1`.
Its admission was then tightened after independent review (see "Review
fixes"). Unit acceptance, focused regressions, and the complete-report
compatibility check pass. The broader final suite recorded below is not green.
This report makes no U, V, W, factory, or cleanup completion claim.

The prepared parent was exactly `776fa71e9f8c8c7f83f60ac6a864a53cbb0b56b2`.
Baseline `32bd5b260aa116ca88642a1479bed8d3fc447f4b` is an ancestor, and `verify/`
exists. [Input hashes](source-owned-callables-evidence/inputs.json) identify the
selection, independent judgment `56527cf`, and candidate A `69b1eedf` documents.
The prototype was a reference. Its synthetic probe is not evidence for this unit.

## Implemented semantics

`verify()` and `verifyFile()` compile ordinary local zero-argument arrow and
function expressions. Their called original bodies use `source.mjs`'s existing
`statements` and `expression` compiler. No application-facing allocation, effect,
or planning argument was added. There is no source digest admission gate.

A function containing these expressions allocates lexical cells at scope entry.
Bindings and captured environments retain declaration identities and cell
references. Each call reads the current heap. `let cancel;` initializes undefined
at its declaration, ending TDZ. Reads generate ordered initialization checks at
the original read span. Calls generate a separate ordered callability and target
selection check before body facts. Assignment can occur before or after handler
creation. Block locals and function locals can shadow captured declarations.

G's `contentVersion` writer owns initialization, tag, binary64 number, boolean,
and Int function slots. The same writer derives each write location. Joins and
return audits traverse their actual content roots and private ownership logs.
Cell reads substitute the writer-owned SMT definitions, so a changed body payload
changes the actual postcondition term. This substitution does not interpret
JavaScript bodies.

Function evaluation takes one identity from G's persistent Int allocator and
advances it by integer addition. The JavaScript version counter names SMT terms;
it does not supply reference identity. Each function value retains original code,
captured cells, and its allocation guard. Mutually exclusive allocations can
share an allocator term, so dispatch also retains those guards. Multiple possible
bodies compile under their selection paths. A sole body is usable after its
ordered callability check. Requires-only feasibility remains unchanged.

Owned functions have `kind: "owned"` and no H purity certificate. Passing even a
constant owned function as a pure callback fails closed. H keeps its unary
predicate signature and immutable scalar capture restrictions. Owned local
equality uses native reference equality, including aliases and distinct repeated
evaluations. Arithmetic, coercion, and function escape remain unsupported.

## Executed acceptance

[The acceptance receipt](source-owned-callables-evidence/acceptance/results.json)
contains complete public reports and independent native observations for 20
ordinary-source fixtures. The directory contains their exact source bytes and
all phase queries. Expected verdicts are asserted before the receipt is written.
The two original-body controls complete normally in native JavaScript.

| Original assigned body | Verifier result | Native result | Postcondition SHA-256 |
| --- | --- | --- | --- |
| `out=7;` | verified | 7 | `285dd19d511ac047790f210afdc2b6486ea3da116c5a18fcd3dbc4565104e57e` |
| empty | confirmed counterexample | 0 | `45db9cfe611dea8dd09dff6b04e4f94beea8c8f770f1b68f17a5e37ae5ada7c6` |
| `out=9;` | confirmed counterexample | 9 | `12d9b9bfec1566c6d4d48d80a475f89f5e087e89da3a2b8ba3a70057d2caa929` |

The remaining fixtures cover assignment before handler creation, Boolean-selected
bodies through statements and expressions, reassignment, declaration-time
undefined, current scalar reads, ordinary function expressions, invocation
isolation, declaration shadowing, native function equality, binary64 rounding,
signed zero, and scalar undefined.

One compiler unit evaluates the same nested function expression twice through
two calls to a local function. The compiler stores different allocated Int terms
in the same source cell, and proves that the retained values differ. Independent
native equality controls agree. This finite source unit is not a complete factory
proof or a claim about escaping closures.

[A stronger local isolation control](source-owned-callables-evidence/isolation.json)
also verifies. Two calls to one local `create` body retain different closures in
root-local cells. The first closure returns 1 and then 2, while the second returns
1. Native execution agrees on repeated root calls. No function is returned from
the root, passed as an input, or placed in an object or array.

Undefined-call and pre-declaration-read checks do not verify. Their public reports
are honest `unknown` with `replay-mismatch`: unchanged native replay throws the
expected TypeError or ReferenceError, but the existing replay reporter does not
classify these new abrupt failures as confirmed counterexamples. Compiled checks
retain the original `cancel` and `x` spans. Separate native controls record the
exception classes and messages.

Both unchanged pinned p-event modules remain `unsupported` at `[0,13)` through
`verifyFile()`. Their hashes remain
`ce6a001c40f13395cdb87a322c16e3a19f086498d74adadc4e89167f59a5affd` and
`5a8c58248377106a9591233c97c17a521812c742ded80e22f2842ccf141364d4`.

## Regression and write ownership evidence

The final focused run passes 134 tests. It covers the new unit, G writer controls,
H predicates, ordinary calls and scalar semantics, call domains, K audit
mutations, and loop trial rollback. New private-copy controls detect missing
function-slot write logs, a missing joined branch log, and missing location data.
Unknown, detached, wrong-slot, foreign-owner, and rolled-back function content
also fail the audit. The tests derive the exact new slot locations from writes.
A [private compiler-copy control](source-owned-callables-evidence/private-source-audit.json)
compiles the exact vertical fixture normally, then omits only the function-slot
write log. Ordinary source compilation rejects that mutation at its final return
audit. The original body and its writes remain present in both copies.

[The compatibility receipt](source-owned-callables-evidence/compatibility.json)
records comparisons with exact parent `776fa71`. Eleven existing example modules,
13 heap scenarios, 14 C1/C2a stateful fixtures, and six completion fixtures retain
complete compiled targets and every phase query. Nineteen complete reports use
the established real-solver-tape method. The comparator records actual solver
responses once, checks the entire replay request, and compares full report JSON.
It deletes no fields. Native stateful cuts also match. The final full suite reruns
that comparator and the existing completion ownership and frontend snapshot tests.

The final full verifier suite ran once after the code settled, at exact commit
`b7e82d1`. It completed all 580 tests with 562 passed, 18 failed, and no skipped or
cancelled tests. All 49 new tests passed, including the complete-report comparator
against prepared parent `776fa71`. [The failure summary](source-owned-callables-evidence/full-suite-summary.json)
identifies every failed assertion in the older tests. Raw output retains solver
budget exhaustion, native replay failures, conformance CLI failures, and historical
report comparison failures. Those historical comparisons were not weakened.
This receipt does not establish a green combined regression suite or establish
the cause of every failure. The final code stayed frozen throughout the run.

The subsequent [direct conformance run](source-owned-callables-evidence/conformance-summary.json)
passes at that same code commit: 58 fixtures, 574 functions, 667 native samples,
20 confirmed counterexamples, and all 12 mutation controls detected. Its full
stdout is retained. This separate pass does not replace the failed full-suite
receipt.


## Review fixes

Independent review with gpt-6.2-sol found admission gaps but no false
postcondition proof. The fixes are:

- Named function expressions reject builtin and reserved names.
- Comparing an owned function with an object or array is false, not invalid SMT.
- A direct call of a non-owned arrow function fails closed and does not crash.
- Every owned body is checked syntactically at allocation, even when no call
  selects it. It must not contain `var`, loops, function declarations, nested
  async, generator or parameterized functions, destructuring, or any `new`
  except a thrown one.
- Recursion is rejected before any call by a name-based graph. Each name bound
  by a declaration pattern, or at the root of an assignment target, may hold
  any function the assigned value carries. Operator operands, conditional
  tests and property names carry nothing.
  A call or construction may invoke anything its callee or arguments may
  carry, except static calls on `Number`, `Math`, `Object` and `Array`. The
  supported ones only read their arguments and return a boolean or number.
  Compiling any other static call, such as `Array.from([1], f)`, is
  unsupported, so in a body that no call selects the graph also skips
  recursion through it.
- The graph assumes a call's result carries no function, because compiled code
  rejects function-valued returns. In a body that no call selects, recursion
  through a call result, such as `const f = (() => () => f())();`, is
  therefore not detected. That body never runs, so it cannot affect a verdict.

A trial that compiled bodies no call selects was removed. It changed query
names, crashed the final heap audit on dead-branch cells, lost false-branch
payload sorts, and recompiled exponentially. This follows the README's rule
for thrown values, which rejects excluded syntax on dead paths without
modeling those paths. Here, too, dead bodies get syntax checks only.

## Explicit limits

Restrictions that depend on payload sorts, and storing owned functions in
fields, arrays, or callbacks, are checked only where a call compiles the body.
A body that no call selects never runs, so it cannot affect a verdict. The
syntax and recursion checks above still apply to it.

The body of an unused pure callback is also unchecked. This predates this
unit: `const cb = (n) => new Foo(); return 0;` verifies at `b5b801a`. It is a
separate follow-up.

This unit supports primitive local state and internal nonescaping callable cells.
Payload sorts remain stable after the first non-undefined assignment. Incompatible
payload sorts at a join fail closed at an original source span. `var` with owned
cells, local function declarations, collection captures, and every loop in a body
that uses owned cells remain unsupported. That loop restriction is deliberately
broader than just function allocation or invocation. It avoids freezing a written
captured cell without the missing induction rules.

Function inputs and returns do not acquire new support. General mutable function
fields and arrays, recursion, async functions, Promise reactions, CommonJS,
directives, EventEmitter, `p-timeout`, and cleanup verdicts are outside this unit.
`bind` is a later unit. Imported generic helpers do not gain a new admission rule.
No completion graph, frontend snapshot ownership, or canonical roadmap criterion
was changed.

The compiler, parser, heap translation, solver, and existing native replay remain
trusted. The solver proves only the admitted ordinary-source programs and their
contracts. Native observations confirm concrete executions separately.

## Retained experiments

Every solver-heavy command uses `serial-verify.py`. Numbered logs and JSON
receipts in [the evidence directory](source-owned-callables-evidence/) record
commands, code hashes, tested HEAD, exit status, and raw output. Existing reports,
source pins, lockfiles, dependency targets, and canonical audit files were not
edited.

The initial dependency link lacked Acorn. It was replaced with a temporary link
to the repository root's existing dependencies, without an install. Run 02 caught
unchanged raw postcondition text and an unsupported diagnostic at `[0,0)` for a
function field. The writer-owned term substitution and source-span rejection
correct those issues. Its two other failures were incorrect test assertions about
fact numbering and the feasibility query shape. Run 04 caught an ambiguous old
record-writer mutation anchor. The new writer now has its own anchor, preserving
the old controls. Runs 04, 05, and 06 also retain worker or native replay timeout
failures in old programs. The final focused run passes without changing those
programs, queries, budgets, or assertions.

Cleanup and final artifact hashes are in the evidence directory. The root owns
independent review, integration, and any combined campaign after this unit.

# Judgment: historical p-event 1.3.0 cleanup architectures

Status: **ISSUES**. Review checkout `1f326fdf2d1fcae58961b76ab1f90eee92e653f5`. Baseline `32bd5b260aa116ca88642a1479bed8d3fc447f4b` is an ancestor, and `verify/` exists. No candidate edit is applied. No roadmap node is delivered. `20ff20556fe19a72f73ccf3708d7bd7329ec2bc0` is not an ancestor. Commit `1f326fd` seals completion graphs before planning. It leaves U unlanded, and it leaves the factory unsupported.

Candidates, checksums matched at their commits. Codex A `69b1eedf990a894395618d69154a69bdeadbf5fc`, 108 files. Grok B `d2c646ed1665d9b65109601316dd97e78a5f88b2`, 19 files. Both were prepared at `73e0b4db939a9fdb42c3bfdb1aa388213a9261c2`. A reports ISSUES for its package. B reports PASS for its package and denies a factory proof. Candid issue reporting is not scored as a source failure. Neither package proves the original factory.

Pins, rehashed here: old `index.js` `ce6a001c40f13395cdb87a322c16e3a19f086498d74adadc4e89167f59a5affd` (`1674bd43fe7602d2f048d3d199be12d4ef16787c`), fixed `5a8c58248377106a9591233c97c17a521812c742ded80e22f2842ccf141364d4` (`da59143760a36bcf9e3f309609c2ddf33c27c8bd`), `p-timeout@1.1.1` `e256785c427c6de7f49d7a7f96899627b831b2226c038fce1df73887e49111ed`. The property is terminal cleanup of managed listeners after the returned promise settles. It is a safety fact about that state.

## Scores

Scale: 0 missing or contradicted, 1 major gaps, 2 viable with required fixes, 3 executed support for the proposed slice. Maximum 18.

| Criterion | A | B |
| --- | ---: | ---: |
| Whole-source fidelity and source-producer ownership | 2 | 1 |
| Identity and mutable binding fidelity | 2 | 1 |
| Promise and EventEmitter boundary fidelity | 2 | 1 |
| Proof and replay integrity | 2 | 1 |
| Coherent ownership and caller interface | 2 | 1 |
| Executed evidence | 2 | 2 |

A totals 12. B totals 7. Base is A, after the corrections below. B is not a viable proof base. Its environment boundary and its separation of native confirmation from the solver are grafts.

## Binding, measured

`let cancel;` is the first statement of the factory arrow. Its declarator has no initializer. In this Node, the binding is undefined once that statement has run. Calling it then throws `TypeError: cancel is not a function`. A function created before the declaration, and invoked before the declaration runs, throws `ReferenceError`. TDZ ends at the declaration. The handlers are created later, while the binding holds undefined. `logs/bindings.txt`.

Two evaluations of one function expression in one activation are different objects. Two `.bind` results on one emitter method are different objects. Node's `EventEmitter` keeps duplicate registrations, `removeListener` drops the most recent matching occurrence, and `emit` still runs a listener that an earlier listener has already removed from the live list. Those three laws are from this run.

## What A executed

A's design puts the cell and a fresh function identity on every evaluation in G's one content writer, compiles the original body with `source.mjs`, and treats EventEmitter as an occurrence list. The safety cut is the returned promise. Inner `ret` may stay pending, and `ret.cancel` stays on that inner object. Default-option branches stay in the coverage record.

The prototype does a narrower thing. `produce` accepts only the two pin digests. It builds `$cellProbe_current`, with owned-cell nodes anchored at the original spans, and compiles that function. This rerun, on a scratch copy of `73e0b4d` plus A's patch, gives the fixed probe 33 postconditions, post SHA-256 `32f8772a845dfd92948d17a08cc292da9ddba0299547f106f5e014f24673a59b`, and the old probe 25, `8f6382b15585243c5c1d65072f4a88deacaa546bcb300c51cc4266aa4d1f9173`. The serialized targets contain `$cellProbe` and do not contain `removeListener` or `resolveHandler`. A's own solver row for this fragment is `verified`, with `factoryVerdict: "unsupported"`. That solve was not repeated. The post text is a ref-equality lemma across two synthetic cells and an unrestricted boolean order.

The snapshot mutant in A's evidence fails `owned-cell-callable` at `[866, 874)`. Creation-time `present` is false while `initialized` is true, so the failing check is callability of undefined. The separate `tdz` probe sets `initialized` false at allocation, which is a different state from `let cancel;`. This rerun of `auditProbe` retains one `function` field through `loopWrites`, rejects an unknown content version, and declares the ref sort as `Int`. That write is the direct API call, and the compiled target contained no `Map`. Clone rejection remains A's recorded producer control.

Emptying the cleanup arrow, so it no longer calls `removeListener`, leaves the fixed post hash unchanged. Deleting `cancel()` from the timeout catch changes the post hash to the old probe's hash, because a call site disappeared. The resulting lemma still does not mention removal. A's hash gate rejects both mutated files before that bypass. The bypass existed only in this scratch copy.

## What B executed

B's design allocates an environment per call, reads cells at the call, and asks `compileAstUnit` for statements. Closure identity is the source function paired with that environment. The public sketch accepts one domain and one dependency digest, and the contract answers every other source hash with `unsupported`.

The executed walker emits `tdz:cancel` first, labels the handlers `before-assign`, and labels the timeout catch `after-assign`. `obligations` returns 0 when the list contains `closure:timeoutCatch:after-assign`, and 2 otherwise. A hand-built list with that string and no assignment seals as 0, while `runCase` leaves 2 registrations.

On the real fixed bytes, deleting `cancel()` inside the `TimeoutError` branch keeps the same operation list, and both the interpreter and the obligation still say remaining 0. Emptying the cleanup body does the same. Adding a second `addListener(event, resolveHandler)` does not change the list. Moving the cleanup assignment above the handlers changes the labels to `after-assign`, and the interpreter still applies `assign:cancel` when it sees `rejectHandler`, which is after those closure operations. The success snapshot therefore stays at 2 managed entries. The phase label and the capture order disagree. `return:` is stored and ignored. Removal in the interpreter assigns `regs = []`.

B's seal drops a `cleaned` field and rejects a `structuredClone` with the same JSON hash. That part of the recorded probe holds. The scalar heap rows show a pre-write focus distinct from a post-write focus, and they reject function storage. Those rows are about `heap.mjs` as it stands. They do not compile the factory.

## Native terminality, measured

Unchanged pins and the real dependency, 20 ms timeout, one caller `error` listener. Old: returned promise rejects with `TimeoutError` and `Promise timed out after 20 milliseconds`, event listeners 1, error listeners 2, caller still present. Fixed: same rejection text, event listeners 0, error listeners 1, caller still present. In both timeout runs the object that carries `cancel` is a different object from the returned promise, and the returned promise's `cancel` is absent. With no timeout and no event, the returned object is that inner promise, it still has `cancel`, and both managed listeners are still present. A second fixed call made while the first is in flight keeps a distinct returned promise; after the first times out, one event listener remains.

The same fixed bytes with `cancel()` removed from the catch, and the same bytes with the cleanup body emptied, both reject and both leave event 1 and error 2. Those are ordinary source edits. They change the real cleanup fact. B's model still reports 0. A's body-empty post hash does not change.

Parent `verifyFile` and `checkStateful` on the fixed pin, at this checkout, are `unsupported` at `[0, 13)`, the directive. Messages are the ordinary top-level rejection and the stateful expression rejection.

The harness marker race on an already settled promise is unused. Pending inner state on the timeout path is inferred from the pinned dependency, which settles only its wrapper, plus the measured object split.

## Recommendation

Use A's single content writer for the lexical cell and for one new function identity per evaluation. The original body compiler is the meaning of those bodies. When EventEmitter is compiled, use A's occurrence law. The safety cut is the returned promise, and inner `ret` may stay pending.

From B, keep the explicit pin boundary, the refusal of caller-supplied effects, and a native confirmation bit beside the solver. A fresh invocation owns its cells. Function objects inside it stay per evaluation, because a source-site and environment pair would alias two evaluations and the measured objects differ.

Both factories stay `unsupported` until the body compiler, the domain checks, and the occurrence correspondence are in the sealed artifact. A finite native pass is a confirmation bit.

## Required corrections

The declaration initializes undefined. A later call, before the assignment, is a not-callable failure. A TDZ failure is reserved for a read whose execution happens before that declaration statement.

Function identity is one new unbounded integer per evaluation. The same source site in one environment, including a loop and including `bind`, allocates again. The stored value is an `Int` reference in the G cell. Binary64 stays the numeric domain. `2^53` collisions remain a numeric fact and are not an identity allocator.

The compiled postcondition has to change when the called body changes. Emptying the cleanup arrow must change the artifact. A digest allowlist of the two `index.js` files must not admit or discharge the goal. Sealing `$cellProbe_current` would freeze the wrong obligation.

EventEmitter remains an occurrence list under a checked precondition: pristine Node methods, no `newListener` or `removeListener` hooks, no overrides, no foreign mutation, no reentry in the first domain. Duplicates stay. Removal deletes one most recent match. Dispatch uses the list copied at `emit`. A unique managed set, and a wipe of every managed registration, are outside that law. Caller listeners stay.

The timeout obligation talks about the returned wrapper, or the fixed `catch` promise, at a quiescent cut. It has a discharged guard for the default options and retains the original branches in the coverage record. `multiArgs`, filters, custom `rejectionEvents`, thenables, and non-numeric payloads stay `unsupported` at their spans. `p-timeout@1.1.1` with digest `e256785c427c6de7f49d7a7f96899627b831b2226c038fce1df73887e49111ed` is a boundary contract. The real module is what native runs. A disagreement is `unknown`.

The producer seals the compiler output of the original bodies. The obligation is recomputed from that sealed output. A rebuilt check, a JSON hash of caller data, or a search for an operation name cannot verify. `1f326fd` already seals completion graphs and checks footprints from compiled fields. This work does not reopen that seal and does not land U. Parser, compiler, and solver stay trusted. A finite native trace does not certify the universal property. Conditional liveness stays unsupported.

## Grafts and rejects

Graft A's cell, its `Int` reference slot, its single `contentVersion` writer, and its returned-versus-inner cut. Graft B's private seal against a cloned effect list, a distinct invocation for a second call, and the refusal to treat EventTarget duplicate-add as this law. Graft the native shape already used by both packages: unchanged bytes, the real emitter, the pinned dependency, recorded callback identities, a deadline, and reap.

Reject B's entry that understands only two source digests, one domain, and one pin. Reject the operation-list interpreter and `obligations` as a proof. Reject `tdz:cancel` as this declaration, `(source-site, environment)` identity, and `regs = []`. Reject A's `$cellProbe` lemma as factory evidence, and reject `initialized: false` as the model of this `let`. A handwritten transition relation is not a V proof.

## First production contract

One reviewable unit on `1f326fd`. It compiles invocation-time cells. It does not verify terminal cleanup.

In `verify/source.mjs`, a `let` declarator with no initializer creates a cell whose value at that statement is undefined. A read that executes before the declarator is a TDZ obligation when the compiler can see it, and otherwise `unsupported` at that read. A call whose current cell value is undefined is a not-callable obligation.

A function expression allocates a fresh `Int` identity on every evaluation and stores it through the existing heap writer, extended with A's reference sort for this cell only. The call reads the cell and then compiles that function's original body with the current body compiler. An unsupported statement fails at its own span. `verify/heap.mjs` keeps number and boolean content on binary64 and boolean sorts. The new reference slot uses `Int` and the existing write audit.

Tests, under `tests/verify/`, use a small fixture with `let cancel`, a handler created after the declaration, an assignment, and a call. One ensures-level goal is whatever effect the assigned body has, and only where that body is already in the supported statement subset. Emptying or replacing that body must change the compiled post text. Two evaluations of one nested function expression must receive two ref identities in a compiler unit test. `verifyFile` on both pinned `index.js` files must remain `unsupported` at `[0, 13)`. This unit adds no CommonJS loader, no `checkTerminalCleanup`, no effect argument, and no hash allowlist.

Acceptance for this unit is those tests plus the existing focused verifier tests that cover heap writes and ordinary functions. A `verified` row is allowed only for the fixture whose body was compiled. Both historical factories stay `unsupported`. Native listener counts are out of this unit. EventEmitter, Promise reactions, `p-timeout`, option pruning, and the cleanup verdict wait for a later unit that consumes this cell. That later unit may return `verified` only after the corrections above are in the sealed artifact, with `nativeConfirmed` recorded separately. Solver uncertainty stays `unknown`.

## Commands and limits

`commands.txt` has the exact commands. Bindings exited 0. The lane run exited 0 on the fourth attempt. The first three failures are retained under `logs/`. Node `v22.23.1`. Parent admission used Acorn 8.19.0 through the module hook. The scratch tree and any dependency link are gone. Candidate worktrees were not written. No full suite was run or inspected.

Actual: the binding and EventEmitter laws, B's operation lists on the pins and on the edits, A's post hashes and audit API result, the native listener counts, and parent admission. Inherited: A's solver status for `$cellProbe`, A's clone rejection, B's recorded scalar `verified` rows, and the pilot's 50 ms listener counts. Inferred: the timeout inner promise stays pending because the pinned dependency never settles its input. Predicted and not run here: a second full native matrix, a re-solve of `$cellProbe`, and any universal certificate.

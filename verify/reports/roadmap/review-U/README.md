# Independent U review cases

These 22 modules come from the independent proof-axis review of temporal
verification (U) on merged tree `f2638e4`. They probe admission, safety
counterexamples and completion premises. `results/` holds one report per case,
regenerated on merged main `6cfbb0c`. Every status matches the table below.

From the repository root:

```sh
python3 scripts/serial-verify.py -- node verify/reports/roadmap/review-U/run.mjs
node verify/reports/roadmap/review-U/native-diff.mjs
```

`native-diff.mjs` runs a bounded native search with no solver over stateful
fixtures and the verified cases here. A violation in a module the verifier
proves would be a soundness failure; none occurs. The only violation found is
in `V8b-second-entry-reset`, a seeded-bug control that the verifier reports as
a counterexample. `V10-rejects-sometimes` is rejected by the frontend and is not
searched. The search bounds limit discovery only.

| Case | Result | What it shows |
| --- | --- | --- |
| a01 always-bad | counterexample | `always x >= old(x)` broken by a decrement |
| a02 always-good | verified | monotone `old` property |
| a03 nan-arg | unknown, induction-gap | NaN argument not reached; entry arguments are sampled from {0, 1} (follow-up) |
| a04 param-reassign | unsupported | parameter writes rejected |
| a05 resolves-arg-name-clash | counterexample | resolution value 7 found from solver seeds |
| c01 / c02 undef / bool write | unsupported | cell type changes rejected |
| c03 no-settles | liveness-gap | missing settlement premise |
| c04 resolves-false | unknown, outcome-viability | empty outcome domain; that unit's totality row is `unresolved` |
| c05 loop-forever / c06 throw | unsupported | non-returning entries rejected |
| c07 arg-viability | unknown, outcome-viability | domain empty for some argument |
| c08 second-op-no-settles | liveness-gap | only the second operation lacks settlement |
| c09 deep-counter | unknown, induction-gap | violation needs more than the search depth; bounds disclosed |
| c10 loop-safety | unsupported | loop without a parsed contract rejected |
| c11 no-fairness | verified | completion verifies without a fairness line (`requested: false`) |
| c12 resolves-false-rejects | verified | rejection counts as completion |
| s01 lost-update | counterexample | 4-action interleaving violates `n <= 1` |
| s02 locked | unsupported | an early return before a later await is outside C1 |
| s03 shallow | counterexample | `x < 3` broken |
| s04 interfere | counterexample | keeps unit fails under interference |
| s05 stale-pending-safe | verified | stale pending response is safe |

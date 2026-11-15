# Rerun the source-owned callable unit

Run commands from the repository root. Use existing dependencies. The implementation
was tested with Node v22.23.1, Acorn 8.19.0, and z3-solver 5.3.3. A temporary
`node_modules` link to `/Users/rick/verification-vibes/verified-list-ui/node_modules`
was used in the isolated checkout. Remove any link you create after the commands.

The runner refuses to overwrite an existing experiment label. Use a new label for
each rerun. Every command it starts goes through the shared serial verifier lane.
Exact expanded commands, hashes, and exit codes are in `logs/*.json`.

1. Run the behavior and private writer controls.

```sh
python3 verify/reports/roadmap/source-owned-callables-evidence/scripts/run.py review-unit node --test --test-concurrency=1 tests/verify/owned-callables.test.mjs tests/verify/owned-cell-audit.test.mjs
```

2. Compare complete targets, all phase queries, and full reports with exact parent `776fa71`.

```sh
python3 verify/reports/roadmap/source-owned-callables-evidence/scripts/run.py review-parity node --test --test-concurrency=1 tests/verify/owned-callable-parity.test.mjs
```

3. Rebuild the ordinary-source receipt and independent native observations.

```sh
python3 verify/reports/roadmap/source-owned-callables-evidence/scripts/run.py review-source node verify/reports/roadmap/source-owned-callables-evidence/scripts/acceptance.mjs
```

The acceptance script writes `acceptance/`. Copy that directory first if you need
to keep an earlier rerun. The committed frozen queries and sources have hashes in
`SHA256SUMS`.

4. Run the full verifier suite.

```sh
python3 verify/reports/roadmap/source-owned-callables-evidence/scripts/run.py review-full node --test --test-concurrency=1 tests/verify/*.test.mjs
```

The original final run is `10-full-final`. Earlier failed experiments remain in
`logs/`. Compressed queries, sources, logs, and patches retain their raw bytes. Use `gzip -dc` to
inspect them. The test comparator uses real solver outcomes and complete JSON.
It does not normalize or delete report fields. `compression.json` records raw and stored hashes.

5. Run the retained local capture isolation and source-return audit controls.

```sh
python3 verify/reports/roadmap/source-owned-callables-evidence/scripts/run.py review-isolation node verify/reports/roadmap/source-owned-callables-evidence/scripts/isolation.mjs
python3 verify/reports/roadmap/source-owned-callables-evidence/scripts/run.py review-audit node verify/reports/roadmap/source-owned-callables-evidence/scripts/private-source-audit.mjs
```

Run 13 repeats the old conformance CLI directly after the broad suite, so its
complete stdout is available rather than only the outer test assertion.

```sh
python3 verify/reports/roadmap/source-owned-callables-evidence/scripts/run.py review-conformance node verify/conformance/run.mjs --mutations
```

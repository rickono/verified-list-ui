"""Capture an immutable numbered experiment, always through the shared CPU lane."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import time

root = Path(__file__).resolve().parents[5]
evidence = Path(__file__).resolve().parents[1]
name, *command = sys.argv[1:]
log = evidence / 'logs' / (name + '.log')
receipt = evidence / 'logs' / (name + '.json')
if log.exists() or receipt.exists():
    raise SystemExit('Refusing to overwrite an experiment')
files = ['verify/source.mjs', 'verify/heap.mjs', 'verify/data.mjs', 'pnpm-lock.yaml']
files += [str(p.relative_to(root)) for p in sorted((root / 'tests/verify').glob('*owned*'))]
hashes = {p: hashlib.sha256((root / p).read_bytes()).hexdigest() for p in files}
(evidence / 'logs' / (name + '.patch')).write_bytes(subprocess.check_output(['git', 'diff', 'HEAD', '--', 'verify/source.mjs', 'verify/heap.mjs', 'verify/data.mjs'], cwd=root))
args = ['python3', '/Users/rick/verification-vibes/artifacts/ready-now/serial-verify.py', '--', *command]
start = time.time()
with log.open('w') as output:
    result = subprocess.run(args, cwd=root, stdout=output, stderr=subprocess.STDOUT)
receipt.write_text(json.dumps({'command': args, 'head': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip(), 'hashes': hashes, 'elapsedSeconds': time.time()-start, 'exit': result.returncode}, indent=2)+'\n')
print(json.dumps({'log': str(log), 'exit': result.returncode}), flush=True)
raise SystemExit(result.returncode)

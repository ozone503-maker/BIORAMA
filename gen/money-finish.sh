#!/usr/bin/env bash
# Pull the 10 generated images into gen/money-src, convert to WebP, then re-verify and redeploy a PREVIEW (never --prod)
set -e
A=/home/box/agent-data/agents/9a0c84af-ae16-4217-96a3-06f2805c17f5/assets; S=/workspace/biorama/gen/money-src
grep -E '^[0-9]{2} ' $S/SOURCES.txt | while read k f rest; do [ -f "$A/$f" ] && cp "$A/$f" "$S/money-$k.jpg"; done
python3 /workspace/biorama/gen/money-import.py
/workspace/.venv-pw/bin/python /workspace/biorama/gen/money-verify.py
cd /workspace/biorama/site && npx -y vercel deploy --yes 2>&1 | tail -3

#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
nohup .venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 4520 > .server.log 2>&1 </dev/null &

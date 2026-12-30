#!/bin/bash
# Mac: starts Pulse and opens it in your browser.
cd "$(dirname "$0")" || exit 1
if ! python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' 2>/dev/null; then
  echo "Pulse needs Python 3.9 or newer. Get it from python.org, then open this again."
  exit 1
fi
nohup python3 server.py >/dev/null 2>&1 &
sleep 2
open http://localhost:4870

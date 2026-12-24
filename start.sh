#!/bin/sh
# Run on macOS or Linux: sh start.sh   Uses Node.js, or Python when Node.js is not installed.
cd "$(dirname "$0")" || exit 1
if command -v node >/dev/null 2>&1; then
  exec node server.mjs
elif command -v python3 >/dev/null 2>&1; then
  echo "Open http://localhost:8080/ in Chrome or Edge"
  exec python3 -m http.server 8080 --bind 127.0.0.1
else
  echo "Install Node.js from https://nodejs.org and run this again."
  exit 1
fi

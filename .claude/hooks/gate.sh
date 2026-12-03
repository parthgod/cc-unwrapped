#!/usr/bin/env bash
# Gate: syntax-check the node file, then run the suite. --all and --since <sha> both run everything.
set -euo pipefail
cd "$(dirname "$0")/../.."
case "${1:-}" in
  ""|--all) ;;
  --since) shift ;;
  *) echo "usage: gate.sh [--all | --since <sha>]" >&2; exit 2 ;;
esac
node --check bin/cc-unwrapped.js
node --test

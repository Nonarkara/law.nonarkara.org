#!/usr/bin/env bash
# Run against a local export and a loopback desk already started by the operator.
set -euo pipefail
public="${1:?public origin}"
desk="${2:?desk origin}"
entry="${3:?Playwright entry}"
browser="${4:?Chrome executable}"
cd "$(dirname "$0")/.."
node scripts/verify-directory.mjs "$public" "$entry" "$browser"
node scripts/verify-directory.mjs "$desk" "$entry" "$browser"
node scripts/verify-question.mjs "$desk" "$entry" "$browser"

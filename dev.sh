#!/usr/bin/env bash
# Starts the Koje dev stack (API, queue worker, Next.js frontend).
#
# Convenience wrapper so the stack can be started from the repo root: artisan
# lives in backend/, so `php artisan dev:start` from the root fails with
# "Could not open input file: artisan".
#
# All arguments are forwarded, e.g. ./dev.sh --no-web --api-port=8080
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
backend="$root/backend"

if [ ! -f "$backend/artisan" ]; then
    echo "Could not find backend/artisan next to this script ($root)." >&2
    exit 1
fi

cd "$backend"
exec php artisan dev:start "$@"

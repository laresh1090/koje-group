<#
.SYNOPSIS
    Starts the Koje dev stack (API, queue worker, Next.js frontend).

.DESCRIPTION
    A convenience wrapper so the stack can be started from the repo root.
    `artisan` lives in backend/, so running `php artisan dev:start` from the
    root fails with "Could not open input file: artisan".

    All arguments are forwarded to the artisan command, e.g.
        .\dev.ps1 -no-web
        .\dev.ps1 --api-port=8080

.EXAMPLE
    .\dev.ps1
    Starts the API on :1000, the frontend on :3000, and the queue worker.
#>

$backend = Join-Path $PSScriptRoot 'backend'

if (-not (Test-Path (Join-Path $backend 'artisan'))) {
    Write-Error "Could not find backend/artisan next to this script ($PSScriptRoot)."
    exit 1
}

Push-Location $backend
try {
    # $args is forwarded verbatim so every dev:start option still works.
    & php artisan dev:start @args
    exit $LASTEXITCODE
}
finally {
    Pop-Location
}

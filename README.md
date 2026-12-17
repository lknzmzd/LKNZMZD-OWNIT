# LKNZMZD OWNIT
Manage everything you own.

A local-first household inventory prototype, v0.1.0.

## Run
With Python installed, run `python -m http.server 8000 --bind 127.0.0.1` from the repository root and open http://127.0.0.1:8000. Alternatively use VS Code Live Server. Modern browser required. No runtime dependencies.

## Features
Asset creation, editing and deletion; category, room, serial number, purchase date and price (EUR), warranty deadline, maintenance notes, search, dashboard, JSON backup and validated replacement restore.

## Test
With Node.js 20+ run `npm test`.

## Privacy
Records remain in this browser profile's localStorage. They are not encrypted; anyone with access to the profile may read them. Clearing site data or changing origin can make records unavailable. Export backups regularly and protect the plaintext JSON files. No authentication, sync, receipt uploads, AI, or insurance claim submission yet. Never commit personal inventory or backups to this public repository.

See [roadmap](docs/ROADMAP.md). Early prototype, not production-ready.

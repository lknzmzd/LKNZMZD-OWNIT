# OWNIT — Cloudflare Workers static hosting

Existing Cloudflare Workers Git integration: lknzmzd/LKNZMZD-OWNIT, main, project lknzmzd-ownit.
Build command: npm run build. Deploy command: npx wrangler deploy --assets=./dist.
Custom domain: ownit.lknzmzd.com. No VPS or SSH required. Preserve existing domain and settings.
Build runs tests and publishes only allowlisted static assets. GitHub CI checks output.
Verify live version footer, /healthz.txt, HTTP security headers, browser console, CRUD, attachments, backup/restore and migration with synthetic data. Cloudflare deployment status is separate from GitHub CI. Rollback to v0.1 is not data-compatible with v0.2; export v2 backup first.
Legacy Docker files are retained but no longer used or verified.

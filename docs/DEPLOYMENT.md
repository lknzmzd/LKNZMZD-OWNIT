# Public Cloudflare Pages deployment

Cloudflare Pages is the primary hosting target. No VPS, Docker, SSH or server port is required. The former Docker configuration remains in the repository as an optional, unverified alternative; its prior HTTP smoke test failed and it is not the deployment path.

## One-time setup
1. Open Cloudflare dashboard > Workers & Pages > Create application > Pages > Import an existing Git repository.
2. Select lknzmzd/LKNZMZD-OWNIT. Grant Cloudflare access to this repository if necessary.
3. Project name: lknzmzd-ownit (or available name).
4. Production branch: main. Framework preset: None. Root directory: repository root. Build command: npm run build. Build output directory: dist. Set NODE_VERSION=22 if needed.
5. Save and deploy. Open the assigned pages.dev URL and test.
6. In the Pages project > Custom domains > Set up a custom domain, enter ownit.lknzmzd.com. If a previous A record for ownit points to the VPS, replace only that record via the Pages domain setup; do not modify any other hostnames. Verify the resulting DNS and HTTPS.
7. Subsequent main pushes trigger automatic builds. The build runs tests and checks JS syntax before copying a strict allowlist into dist. Do not publish the repository root.

## Validation
Check /healthz.txt, homepage, security headers, browser console, and asset CRUD/search/backup/restore with synthetic data. Review Cloudflare deployment status and commit SHA. Use Pages deployment history to roll back a bad deployment. Unit tests do not replace browser testing.

## Privacy and limitations
This is a public application shell, not public inventory data. Records stay in localStorage and are not encrypted at rest; do not use on shared devices. There is no authentication or cross-device sync. Export and protect backups. A new hostname is a new storage origin. Never commit personal inventory or receipts. Cloudflare hosting free-plan limits apply.

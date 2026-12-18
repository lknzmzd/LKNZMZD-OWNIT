# OWNIT deployment

Open [ownit.lknzmzd.com](https://ownit.lknzmzd.com/) after the GitHub check turns green. The footer shows the release version. [version.json](https://ownit.lknzmzd.com/version.json) identifies the exact build.

## Production

Cloudflare Workers hosts static assets for the existing Git-connected project `lknzmzd-ownit`. A push to `main` of `lknzmzd/LKNZMZD-OWNIT` triggers the configured build and deploy. Keep the existing worker, domain and DNS settings.

| Setting | Value |
| --- | --- |
| Root | Repository root |
| Production branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Domain | `ownit.lknzmzd.com` |

The repository’s `wrangler.jsonc` declares the existing worker name and `./dist` as the static assets directory. A deploy command with the explicit `--assets=./dist` flag points to the same output. Keep the custom domain managed in the Cloudflare dashboard.

The build runs Node tests and syntax checks, then creates a fresh allowlisted `dist/`. Its build ID comes from the paths and contents of the static inputs. Keep backups, credentials, private receipts and runtime data out of Git. No Cloudflare credentials are needed in GitHub Actions.

## Release verification

[OWNIT CI](https://github.com/lknzmzd/LKNZMZD-OWNIT/actions) runs independently of the Cloudflare deployment.

- `test` builds the app, verifies the output and runs Chrome on a temporary loopback server using the project's response headers. Synthetic records exercise migration, restoration, conflicting edits, reports, labels and small screens.
- `verify-live` runs on pushes to `main`. It checks the public build ID, homepage version, content security policy, health response and the exact bytes of the published JavaScript, CSS and SVGs. It allows up to about four minutes for propagation. A newer push cancels an older check on that branch.

If verification fails, compare the CI log with the Cloudflare build for the same commit, public `version.json` and `healthz.txt`. A failed check does not roll back Cloudflare. A public HTTP denial can also prevent verification. Preserve browser data during troubleshooting.

## Local development and recovery

For development use Node 22, run `npm run build` and serve `dist/` over localhost. For the browser suite use Python 3.12 with `playwright==1.56.0` and Google Chrome, then run `python scripts/browser_test.py`. The optional Docker and Caddy files serve the same static build and are outside the production path.

Test upgrades with synthetic v1, v2 and v3 backups. Confirm that validated replacement requires a second step and invalid files leave the original inventory intact. The v2 IndexedDB name is intentionally unchanged. Legacy snapshots above 40 MiB in UTF-8 can remain in v2 format under the old character cap until reduced. Changes with saved plans require a v3 snapshot of at most 40 MiB.

For a regression, prefer a forward fix compatible with the newest stored format. Deploying v0.2 or earlier over v3 data makes that data inaccessible in the older app. Never clear site data to force a downgrade.

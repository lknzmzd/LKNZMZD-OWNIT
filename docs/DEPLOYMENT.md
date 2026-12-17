# OWNIT preview deployment

This is a static local-first preview. All inventory is stored unencrypted in the browser, not the VPS. HTTPS does not encrypt browser localStorage at rest. Do not enter sensitive receipts, serial numbers or personal records on shared devices. No cloud synchronization, accounts or authentication exist. A new hostname is a new browser storage origin.

## DNS
Create an A record for ownit.lknzmzd.com pointing to the existing VPS, DNS-only. Do not alter unrelated records.

## Server
Identify the running public Caddy container, its exact host-side configuration mount and Docker networks using read-only Docker inspect. Select an existing trusted edge network (do not expose a new host port). Do not use a network shared with unrelated untrusted workloads. If no suitable network exists, stop and design isolation first.

Clone the public repository into a dedicated location such as /opt/lknzmzd-ownit. Run npm test with Node.js 20+ before deployment. Review changes and pin the commit you intend to deploy.

Run from repository root:
    CADDY_NETWORK=<verified-network-name> docker compose config
    CADDY_NETWORK=<verified-network-name> docker compose up -d --build
    CADDY_NETWORK=<verified-network-name> docker compose ps

The container exposes port 8080 only on the chosen Docker network; there is no published host port. Test the service from the edge proxy container with wget if available.

Back up the active Caddy configuration, confirm ownit.lknzmzd.com is not already configured, and add ONLY the site block in deploy/edge.Caddyfile.example to the effective config (respect existing imports). Validate using the actual running container and its config path before a graceful Caddy reload. Do not restart or replace the existing proxy stack. If validation or smoke checks fail, restore the previous file and reload the validated prior configuration.

Verify https://ownit.lknzmzd.com/ and /healthz, certificate and expected headers. Verify existing sites still respond as before. Test asset creation, reload, search, backup and restore with synthetic records in a browser. Do not treat successful HTTP responses as proof of browser functionality.

## Updates and rollback
Record the deployed commit SHA. Export user backups before updating. Fetch and review new commits, run tests, build/recreate OWNIT only, verify health and browser behavior. Roll back to the recorded known-good commit and rebuild OWNIT if necessary. Never use docker compose down on the shared proxy project. The upstream Caddy image uses a moving major tag for this preview; pin a reviewed digest before production.

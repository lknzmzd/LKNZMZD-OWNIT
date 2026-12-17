# LKNZMZD OWNIT
Your belongings. Organized.

v0.2.0 local-first ownership vault. Public application at https://ownit.lknzmzd.com (Cloudflare Workers static assets with Git integration).

## Features
Asset inventory, category/room filters, warranty calendar, product photographs, receipt/manual/warranty attachments, maintenance history, document-inclusive JSON backups. PDF/JPEG/PNG/WebP only; 2 MiB per attachment, 20 MiB total. File signatures are checked but this is not malware scanning.

## Data migration and privacy
v0.1 localStorage is read once into IndexedDB on the same origin; old localStorage is left intact as a recovery copy. v1 and v2 backups can be restored. Export before updating; v0.1 cannot read new IndexedDB edits or v2 backups. Records and backups are not encrypted; no user accounts or sync. Do not use shared browsers for sensitive records. Clearing browser data deletes local records. Storage failure leaves changes unsaved; reload if another tab changed the vault.

## Development
Node 20+: npm run build (tests and static build). Serve dist locally with Python HTTP server. See docs/DEPLOYMENT.md. Prototype; browser integration tests still required.

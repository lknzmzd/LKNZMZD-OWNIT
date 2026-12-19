# LKNZMZD OWNIT

[Open OWNIT](https://ownit.lknzmzd.com/) · [Build and deployment checks](https://github.com/lknzmzd/LKNZMZD-OWNIT/actions)

OWNIT v0.3.1 is a home inventory with purchase records, warranties, receipts and maintenance history. Open the public site in a modern browser. Choose **Explore demo** in an empty inventory to try eight fictional items. Demo edits disappear when you leave it or reload.

## Using OWNIT

- **Inventory** lets you add an asset, then attach receipts, photos, manuals and warranty files. Find assets by room, category, serial number, file name, service notes, box or destination. Switch between list and grid or select a light or dark theme.
- **Rooms** groups your assets by their current locations and shows recorded purchase costs. **Warranties** lists deadlines including the next 30 days.
- **Insights** totals known maintenance costs by asset, year and month. Under **Depreciation**, set the useful life in months and residual value. The estimate uses whole months from purchase with a month-end adjustment and stops at the residual value. Use it for planning. Market values can differ.
- **Moving** tracks boxes, destination rooms and packing stages. Download a packing CSV. To update the recorded room, open the saved plan and select **Finish move**.
- **Reports** exports the whole inventory, a room or the current inventory filters. **Export record** on an asset limits the report to that item. Print or save a PDF, download a CSV or bundle selected evidence into a ZIP. Serial numbers and original files are opt-in. Review selected files for personal details, including filenames and metadata. Your insurer decides which evidence it accepts.
- **QR labels** open the corresponding item in a browser with the same inventory. Each code contains the OWNIT address and an opaque reference in its URL fragment. Printing names is optional. Restore a backup before using a second device. Demo codes will only match the temporary sample inventory.
- **Prepare listing** builds a resale draft using the asset name, condition, asking price and public description. Review the text before copying or downloading it. The app does not post listings.

## Protect your inventory

**The website is public. Each browser holds its own inventory.** There is no account, cloud sync or automatic backup. Records, attachments, downloads and backups are unencrypted. Anyone who can access that browser profile may see them. Avoid shared profiles. Clearing site data, private browsing and browser storage limits can cause data loss.

Use **Backups → Download full backup** regularly and before changing browsers. Keep JSON files private. A report or evidence ZIP cannot restore the vault. To restore, choose the JSON, review the counts and confirm replacement. A stale tab cannot overwrite a newer revision. Reload it to see the saved changes.

The original v1 localStorage data is read once on first use of IndexedDB and remains available as a recovery copy. v0.3 reads existing v2 snapshots and accepts v1, v2 and v3 backups. New plans require v3. Older releases cannot open v3 snapshots. Keep a pre-upgrade backup if rollback matters.

The limits are 5,000 assets, 200 service entries and 20 files per asset, 2 MiB per file, 20 MiB in files in total and 40 MiB per v3 backup. Files may be PDF, JPEG, PNG or WebP. File signatures are checked. Only attach or import files you trust. All amounts use EUR.

## Development

Use Node.js 22 and `npm run build` to run the test suite and build the static site in `dist/`. The app has no runtime package dependencies. The repository includes a Chrome integration suite for GitHub Actions. See [deployment and testing](docs/DEPLOYMENT.md) and the [roadmap](docs/ROADMAP.md).

## v0.3.1

Open an asset and select **Duplicate asset** to review a new record with the same name, category and room. Saving creates a new ID. Enter separate purchase details, serial numbers, documents and service history for the new item. Cancelling leaves the inventory unchanged.

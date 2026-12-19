# CBF-957 Parts Portal · R09

Private source distribution from commit `d9504ce` with catalog R06-1.2. Includes the 3D equipment model, 156 manual drawings, catalogs, ordering interface, cross-device sync, Worker, SQL migrations, lockfile and tests. The local development server in this copy initializes both SQL migrations. Production credentials, Git history, account snapshots, orders and uploads are excluded.

## Import into GitHub

Create an **empty private repository** without a README or license. Extract the ZIP and run these commands inside the extracted folder. Replace OWNER and REPO with the repository details.

```sh
git init -b main
git add .
git status --short
git commit -m "Import CBF-957 R09"
git remote add origin https://github.com/OWNER/REPO.git
git push -u origin main
```

Keep the repository private. GitHub Pages cannot run the authenticated Worker or protect these documents. Do not upload the ZIP as a single repository file. Git from the extracted folder includes the hidden configuration files and avoids web upload limits.

## Get started

Install Node.js 24 and Python 3.11+ with the python command available. Run `npm ci`, then `npm run dev` and open the loopback URL. Use synthetic data only. For a production installation, configure the private Site ID in `.openai/hosting.json` and follow the owner-only deployment instructions. Both migrations in `drizzle/` must be applied in order. No live account is connected to this copy.


Private React and TypeScript application for identifying CBF-957 C9 ACERT components in the Rev 06 Three.js model, checking manual references and preparing internal requests. The Worker stores records in D1 and attachments and protected release files in private R2. Keep this package, its source documents, generated assets and exports private.

Read `public/Field-guide.md` for the technician and planner workflow and `public/Admin-guide.md` for access, backups and recovery. The production Site admits only its configured owner. Another account cannot access protected data through an invitation. The owner can submit and review requests but cannot approve their own submission. The portal has no live inventory, purchasing, SAP or outbound email connection.

## Catalog scope

R06-1.2 contains 500 parts rows and 258 schedule rows. Repeated references in different assemblies count separately. The portal accepts internal requests for 716 rows once any listed conditions are met.

| Scope | Manual match | Select supplier | Confirm fit | Reference only | On hold | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Latest review of outstanding holds | 3 | 1 | 22 | 7 | 28 | 61 |
| Related safety checks | 0 | 0 | 10 | 0 | 7 | 17 |
| Other rows | 523 | 112 | 45 | 0 | 0 | 680 |
| **Catalog** | **526** | **113** | **77** | **7** | **35** | **758** |

The 61 are a subset of the 344 original holds. The 17 related checks cover other rows affected by the findings. The reports overlap. Each HTML report has a matching CSV register. The two PDF checklists cover 51 outstanding field checks from the 61 and all 17 related rows. A completed checklist cannot release a held row.

All 77 fit confirmations and two supplier choices (rim 553981000 and gauge FIT-H-23) require evidence. See `src/inspection.ts` for structured checks and the field guide for entry formats. Reference rows point to separately evaluated listings. No SAP materials are mapped.

The model covers 15 assemblies, 106 hose tags and 27 valve tags. Use catalog and manual evidence to identify a replacement. Inferred positions and rendered hose lengths cannot establish fit, installed quantities, fabrication dimensions or substitution authority.

## Local development

Use Node.js 24 with npm, Python 3.11 or later available as `python`, and the supplied lockfile. Extract the entire R09 ZIP. Keep the `public/` folder, including the GLB, drawings and images, beside `src/`. The smaller source archive on its own omits binary resources which the portal collects during download.

```sh
npm ci
npm run dev
```

The development server listens on loopback. Its synthetic administrator, in-memory SQLite database and in-memory object store are for private local use. Stopping the process clears the test service. Browser drafts can persist. Use a dedicated browser profile and never expose this server to a network. WebGL 2 is required for the model. The standalone catalog view remains usable without it.

Run the release checks from the project root with the normal owner-only build configuration.

```sh
npm run typecheck
npm run build
npm test
```

The local tests use synthetic identities and storage. They cannot demonstrate production ownership, access control or recovery of the deployed records. Keep test outputs outside the release bundle.

## Maintaining the catalog

1. Save a records backup, attachments, the matching source release and catalog revision before changes. Preserve original references and historical request IDs.
2. Review the proposed change against the actual variant, Parts Manual v1.1, Maintenance Manual v1.3 and relevant supplier documentation. Maintain the source records in `data/parts.json` and `data/hoses.json`, review decisions in `data/reviews/`, and model references in `data/mapping.json`, `data/maintenance.json` and `data/r6/`. Keep the original 344 decisions and evidence. Maintain later findings in `data/reviews/followup.json` and `data/reviews/adjacent.json`.
3. Rebuild the client catalog, server validation list, registers, reports and checklists together. Install Pandoc for guide HTML and ReportLab 4.x for the PDFs. These scripts run from the application root.

```sh
python scripts/catalog.py
python scripts/review.py public/Review-344.html
python scripts/review.py public/Review-61.html
python scripts/review.py public/Related-checks.html
python scripts/field_pdf.py
python scripts/docs.py
```

4. Refresh the master catalog workbook and review row counts, evidence fields, selected manufacturer codes and links. For a new catalog revision, update the application, service, export and recovery version checks and the release-specific assertions. Preserve compatibility for archived requests. Repeat the build and release checks.
5. If an approved material cross-reference is available, apply `python scripts/materials.py approved.csv` after catalog generation and before the final workbook and build. Use text columns `id,pn,mpn,uom,sap`. The script requires direct matches with consistent part numbers, units and material IDs. Catalog regeneration replaces this mapping. Retain the approved file outside the source package.

For optional manual-page regeneration, install PyMuPDF and Pillow and run `python scripts/pages.py /private/manuals` with `parts.pdf` and `maintenance.pdf`. It skips existing images. Use a clean staging copy for revised manuals and check the original PDF page numbering before replacing assets. The extraction helpers in `scripts/extraction/` require the original private inputs. The rendering helper `scripts/thumbnails.py` uses the separate Rev 06 Blender authoring file. The supplied catalog build uses the maintained JSON and does not require these original inputs.

## Owner-only production

Keep the original private Site, its trusted authentication gateway, the `DB` and `BUCKET` bindings and the independently verified, site-scoped `CBF_OWNER_ID`. Keep credentials and deployment secrets outside source and generated archives. The live Worker checks owner identity before API and protected asset access and disables role changes. The client shell alone gives no access to business data.

The build creates `dist/client` for the shell and application code, `dist/server/index.js` for the Worker, `dist/.openai/hosting.json` and `dist/drizzle`. **Never serve `outputs/full` or `public/` as static production folders.** They contain private documents, catalog data, model files and application source. `outputs/manifest.json` records the protected files, content hashes, types and sizes. The Worker reads private release objects from `BUCKET` using the `cbf-r06/` prefix.

Use the authorized Sites release process to stage the exact manifest assets, check private storage and verify the owner against the existing registry. A preparation build is temporary. Keep provisioning credentials out of the live runtime, return to the owner-only build and verify that every manifest entry matches the staged bytes before reopening. Back up the protected release inventory separately from uploaded request attachments and the D1 records export.

The deployed offline kit requires a private browser, HTTPS and sufficient local storage. Refresh it after a release. Work offline only on drafts. Reconnect, review the current catalog and confirm a server-issued request ID before relying on a submission.

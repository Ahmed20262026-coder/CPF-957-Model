# CBF-957 Parts Portal administrator guide

Catalog **R06-1.2** · Owner-only production deployment

## Access and release checks

Only the designated Site owner can use this deployment. **Inviting another account does not grant access.** Team grants are locked. Existing member and role records may remain in backups for historical accountability.

1. Keep the original Site private and behind the authenticated Sites gateway. Use its site-scoped owner ID for the server binding `CBF_OWNER_ID`. Verify the value independently in the deployment record. An email address, the requester field or the first visitor cannot establish ownership.
2. Verify the D1 binding `DB`, the private R2 binding `BUCKET` and the migrations in `drizzle/0000_requests.sql` and `drizzle/0001_sync.sql`. Keep the release's protected files in private storage and serve them through the owner check. Never expose the source folder, development server, bucket or a parallel static copy of the protected files.
3. Confirm the designated account already exists in the original member registry. The owner-repair routine requires a matching account. If it repairs the role, it records the transition and moves any other administrators to pending. The audit marker `deployment-owner-repair@cbf-957.invalid` identifies that deployment action.
4. Sign in as the owner and check **Account & settings** for the expected account and administrator role. Open the catalog, a drawing, a request and the review report. Confirm another account cannot retrieve protected assets, requests or attachments. Keep access restricted if the owner binding or member record cannot be established. Ask the authorized deployment operator to reconcile the identity and registry.

The Worker depends on trusted gateway identity headers. Never accept caller-provided identity headers through an independent public endpoint. Protect all exported copies under the same access rules as the Site.

## Request lifecycle

**Self-approval is blocked.** The service checks the signed-in submitter ID. Editing the requester name cannot change it. The owner can submit and mark a new request reviewed. While owner-only access is active, no second approver can sign in, so the owner's new requests cannot reach Approved. Use an authorized external approval and purchasing process. An exported file cannot change portal status.

| Stage | Meaning |
| --- | --- |
| Submitted | The server has assigned a request ID. Check codes, quantities, locations and any fit evidence. |
| Reviewed | Review is recorded. Approval requires a different authorized person. |
| Approved | Independent approval is recorded. Existing approved records can proceed to allocation. |
| Allocated | Allocation is recorded. Record ordering only after an actual purchase through the approved process. |
| Ordered | Order placement is recorded. Confirm issue before marking fulfilled. |
| Fulfilled | The workflow is complete. |
| Returned or Rejected | A reason is required at submission review or approval. Both outcomes close the record. Reference its ID in a corrected request. |

**History** shows the action, actor, time and review note. Supplier selections and fit evidence remain with the submitted lines. After an interruption, check **Requests** by work order and ID before retrying.

## Catalog and export controls

The 758 rows comprise 526 manual matches, 113 supplier choices, 77 fit confirmations, 7 reference links and 35 holds. The last two groups are blocked. **Manuals & help** provides the review reports and registers. The latest review of 61 outstanding holds is part of the original 344. The two printable checklists cover 51 of the 61 plus 17 related components. They document findings and cannot change catalog status.

- Require one exact listed supplier and code for each choice. Rim 553981000 and gauge FIT-H-23 also require evidence. With the 77 fit confirmations, 79 rows need a single line of 4–120 meaningful characters.
- Compare every entry to the installed equipment and its photo or approval record. Check the structured formats in the field guide and `src/inspection.ts`. Validation checks syntax and selected values. It cannot verify a physical marking, document authenticity or safe fit.
- Follow each reference link to its own listing. Check applicability and the destination's conditions. Never submit a held row using a printed reference code.
- Use one line per selected part and one supplier per row. Include every relevant location. The server rejects duplicate keys and a listed assembly with its component. Quantities must be positive and at most 1,000,000 per line. Counted units require whole numbers. Measured units accept up to three decimal places. A controlled cut length must equal its line quantity.
- Preserve historical decisions and manual references. Rebuild the client catalog, server validation list, registers, reports and checklists together. Retain each prior release for historical requests. Recheck older drafts and workbooks against the current rules.

There is no live inventory, purchasing or SAP connection. **SAP CSV** requires a current request at Approved or later, an approved mapping and unit for every line, plant and storage location. This release contains **zero SAP material mappings**. Requisition files also need a delivery date. Work-order files require an operation and a stock or non-stock category. Validate any future mapping and layout against the organization's importer before use.

## Device and file safety

The private order_sync table stores current basket, attachment, favorites and personal kit snapshots by account. It is separate from the submitted request backup. Use a managed, private browser profile. Cached documents, local drafts and selected files may persist after service access ends. Before reassigning a device, preserve needed work, select **Clear local data**, sign out, remove downloads and clear the browser's site storage. Access changes cannot recall existing copies.

The portal accepts one optional PDF, PNG or JPEG up to 2 MiB per request. Treat attachments as untrusted files and scan them under your organization's file-handling policy. Signature checks alone cannot establish safety.

## Back up the service

Use the recovery schedule approved for the Site. Take a fresh snapshot before changing the catalog, schema, protected assets or owner configuration.

1. Pause writes. Sign in as the owner and use **Account & settings → Back up records**. Save `CBF-957-records.json` in encrypted, access-controlled storage outside the application tree.
2. Check the export time, catalog version, users, access history, requests and events. Archive the matching application release, catalog, schema and protected asset inventory. Preserve the release's private assets separately from request files. Keep the authoritative owner ID in a separately controlled deployment record.
3. **Save each attachment separately.** For every request with an attachment, download its original bytes from that request. Store them under `attachments/` as the exact request ID plus `.bin`, for example `CBF-20261219-AB12CD34.bin`. Record the original name, size and SHA-256 digest.
4. Check counts and sizes against the JSON. Maintain a separately protected digest inventory. The records backup omits attachment bytes, private release assets, credentials, runtime configuration and unsent local carts.

## Rehearse recovery offline

Use Node.js 24 and the matching source tree with `api.ts`, `owner.ts` and the schema present. Supply `CBF_OWNER_ID` to the recovery process from the independently verified Site configuration. The utility checks this ID when the history includes a deployment owner repair. Never infer it from a backup being validated.

Use the archived `public/catalog.json` or `data/server.json` from the matching release. Pass the path to the staged attachments directory and a new output directory. Adjust the paths below to the private recovery workspace.

```sh
node scripts/restore.mjs CBF-957-records.json public/catalog.json attachments recovery-output
```

The utility accepts R06-1.0, R06-1.1 and R06-1.2 backup formats. It checks historical access changes, approval separation, line selections, evidence, quantities, kit conflicts and attachment metadata. It rehearses inserts in an empty in-memory SQLite database and checks counts, foreign keys and integrity. It makes no hosted changes.

| Output | Purpose |
| --- | --- |
| `orders.sql` | Ordered inserts for an empty, matching schema |
| `R2-manifest.json` | Staged filenames, fresh private keys, types, sizes and computed SHA-256 digests |
| `counts.json` | Expected nonempty table counts, file count and source export time |

Keep each run's three outputs together because keys and concurrency tokens change. Compare digests with the protected capture inventory. Passing this check cannot prove the provenance of the backup.

## Authorized restoration

Coordinate the recovery with the Site owner and the authorized storage operator. There is no browser restore endpoint.

1. Confirm the original Site, owner binding and matching application release. A new Site needs a reviewed identity migration because Site IDs scope user identities.
2. Pause all traffic, preserve a rollback snapshot and prepare a clean D1 schema. Check that all four request tables are empty. Keep the Worker closed to requests until the records are restored.
3. Restore or verify the release's protected assets in private `BUCKET` storage. Upload each staged attachment under its exact key from the matching R2 manifest. Check every retrieved file against its digest.
4. Import `orders.sql` through the authorized D1 recovery channel. Stop on any failure. Do not merge into populated tables or replay over a partial import.
5. Reconcile counts, event histories, ownership, selected manufacturers and fit evidence. Verify owner access, denial to other accounts, manual pages and a protected attachment download. Reopen only after resolving discrepancies and recording the outcome. Retain the previous protected objects until the rollback window closes.

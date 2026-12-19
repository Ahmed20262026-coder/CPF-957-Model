# CBF-957 Parts Portal
## Account sync · R09

Open the app online with the same owner account on every device, including devices with saved parts from an earlier version. Wait for **Synced** before switching devices. **Account sync** in the top bar and **Sync now** in the cart let you check immediately. The app also checks when it opens, regains focus, reconnects and every 12 seconds while visible.

Your cart includes quantities, fit evidence, notes, request fields and its attachment. The first sync combines existing favorites and compatible personal kits. If copies differ, **Resolve sync** shows both versions. Compare them and choose **Keep this device** or **Use account copy** for that list. This replaces the other copy. Save any details you need from both before choosing.

You can edit offline after installing the offline kit. Return online with the app open to send changes. A successful submission clears the synced cart. Favorites and personal kits remain available.

## Ordering · Catalog R06-1.2

Open **Quick order**. Paste one part number or equipment tag per line. Use tabs between number, quantity, supplier code and evidence. A number alone requests one unit. Select **Review lines**.

For **Bulk Excel upload**, download **Template** and fill the Order sheet with up to 500 rows. Use an .xlsx file under 8 MiB. Keep part numbers as text. Use values only. Part number and Quantity are required. Enter Supplier code, Evidence and Unit where applicable. Portal exports use their saved data. Use the template for edits.

Choose the exact position for ambiguous numbers. Correct or remove flagged rows before **Add to cart**. Matching entries combine. A complete kit and a component covered by that kit cannot be requested together. Held records stay blocked.

Use **Favorite** on a part or cart line. Select **Save as kit** in the cart for a reusable list. Personal kits and favorites sync across your devices. Catalog kits are individual parts. **Repeat order** and personal kits require fresh fit checks. Check quantities, line notes and any open request warnings before submitting. The review list is temporary until added to the cart.

## Field guide for technicians and planners

Use the portal to identify parts on the C9 ACERT machine and prepare an internal request. This deployment is **owner-only**. The owner can submit and review a request, but a different person must approve it. An invitation cannot enable that second account. For approval or purchase, follow your organization’s authorized process outside this portal. The portal has no live stock check or automatic purchasing connection.

### Find a part

1. In **3D Explorer**, choose an assembly, **Hoses** or **Valves**. Drag to rotate, right-drag to pan and scroll or pinch to zoom. Select a component and use **Focus** or **Isolate**. Choose **Show context** to restore its surroundings.
2. In **Parts catalog**, press **/** and enter a tag, catalog ID, part number, manufacturer or description. To search the entire machine, choose **All assemblies** and **All parts**. The catalog works without 3D. Scanning a QR code starting with CBF-957 updates the equipment tag in the cart.
3. Match **Location** to the installed component. Open **Manual references** to compare the drawing and table. For a reviewed item, expand **Evidence from both manuals** for the decision, maintenance pages and original hold. If an individual mesh has no confirmed match, use **Browse assembly**.

### Read the decision

The 758 catalog rows include repeated parts in different assemblies. In **Parts catalog**, use **Latest 61 reviews** to see the rechecked holds, **Related safety checks** for 17 other components or **Field checks** for all 68 rows on the two checklists. Open **Manufacturer and manual findings** on a rechecked part. **Manuals & help** contains the review reports and printable checklists for 51 and 17 checks.

| Part status | Rows | What to do |
| --- | ---: | --- |
| Manual match | 526 | Check machine variant, location and quantity. |
| Select supplier | 113 | Choose one listed maker and exact code. The rim and gauge also need evidence. |
| Confirm fit | 77 | Enter the actual marking, measurement or document reference requested. |
| Reference only | 7 | Open the linked listing and check its own conditions. The original row is closed. |
| On hold | 35 | Stop and obtain the evidence requested for technical review. Filling a checklist cannot open the row. |

### Record a field check

Use one line of 4–120 characters. Follow the displayed field order and separate structured values with a vertical bar (`|`). Enter real readings and traceable IDs. A generic answer or attachment alone cannot satisfy this check. Stop if markings are missing or disagree with the listing.

- **H25–H32** — Enter `tag | length in | valve port ID | cylinder port ID | photo ID`. Verify both distinct ports and measure the installed overall length. H25, H26, H29 and H30 require 120 in. H27, H28, H31 and H32 require 36 in.
- **WIKA gauge FIT-H-23** — Select the matching article and enter `article | dry or filled | photo ID`. Article 9768610 is dry and 9833485 is filled.
- **Flare adapters** — Enter `45 | approved mating end code | approval reference` only for a verified 45° fit, including a certified compatible dual seat. Stop for a 37°-only or unknown seat.
- **Controlled cable or tube cuts** — Enter `numeric feet | approved measurement reference`. Set quantity to exactly that footage.
- **Other record checks** — Enter `observed value | photo or record ID` where requested. Include the exact marking if specified. For a plain marking field, follow the part prompt.

### Examples at the machine

| Need | Identification and action |
| --- | --- |
| V02 valve body | Search **554851000**, select **V02** and check forward pump suction. The 6 in Model 12N body is FMC **3258464**. Compare drawing p. 23 with Table 1-6 item 040 on p. 24. Five are listed in the parent assembly. For one replacement, request **1 EA**. |
| V02 actuator only | Open **Related parts** or search **445585000**. Confirm the Model 200 HD vane actuator, FMC **3258068**, item 080. Request one actuator and record V02 in the comments. |
| S01 brake air hose | Compare pp. 18–19. Check the 3/8 in bore, 156 in length and end fittings. Choose the complete documented Parker or Aeroquip assembly code that matches the installation. |
| Steel rim 553981000 | This row requires **both** a supplier selection and evidence. Read the installed maker, stamp and dimensions. If none of the three listed references matches, stop and confirm the correct rim. |
| BPW damper, item 1300 | Two variants have the same 326 mm minimum length. Read the damper code, select the matching row and enter the marking and axle position. The manual review calls for two matching units per axle. |
| H07 drive hose | **On hold.** Routing p. 30 and schedule p. 32 identify the hose. The length column gives **456 in** and both supplier codes indicate **480 in**. Obtain a corrected schedule or approved drawing. Never use the 3D route as a cut length. |

### Create and track a request

1. Set **Request quantity** and select **Add to cart**. **In parent** and **Per axle** give reference quantities. Use whole units for pieces, kits and sets. Lengths in feet accept up to three decimals. Choose either an assembly or its listed components.
2. Review the supplier code, fit evidence, locations and quantity in **Order cart**. Matching additions can combine. To change a supplier or correct evidence, remove the existing line and add it again. Preserve other locations and quantities when rebuilding a combined line.
3. Fill **Equipment tag**, **Requester**, **Work order**, **Site or base** and **Priority**. Add the serial number, cost center, required date and comments as needed. You can attach one JPEG, PNG or PDF up to 2 MiB.
4. Choose **Submit for review**, then **Confirm submission**. Save the server-issued ID in **Requests**. If the connection drops, refresh and search by work order before retrying.

**Submitted** records can be marked **Reviewed**. A new request from the owner cannot advance to **Approved** under owner-only access. **Allocated**, **Ordered** and **Fulfilled** are subsequent tracking stages for independently approved records. **Returned** and **Rejected** close the record. Read **History** for the reason. **Repeat order** opens the lines for review without carrying over past evidence, notes or attachments. Recheck them and quote the old request ID in comments.

### Work offline and export

On a private device, open **Account & settings → Save offline kit** while online. Wait for **Offline kit ready**. Refresh the kit after each release and recheck old draft lines. Reconnect before submitting or updating requests. Local copies remain in this browser even after syncing. **Clear local data** removes the local cart, cached kit and preferences. Account copies will download again when online. Sync first to preserve local changes.

**Excel** in the cart saves a request workbook with a line audit. **Restore workbook** reads saved portal data. Previous requests and lines with evidence open in Quick order for a new check. Edits to visible cells do not update that saved data. Recheck the imported quantities and reattach any file. **Export Excel** in the catalog produces a separate master catalog.

**PDF**, **Picking list** and **Email draft** save local files. Review copies do not authorize issue. **SAP CSV** needs a current, approved request, confirmed material mappings and plant settings. No SAP materials are mapped in this release.

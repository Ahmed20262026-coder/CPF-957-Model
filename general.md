# CBF-957 general parts review

Reviewed all 41 held parts outside the scanned BPW tables. The decisions cover individual catalog rows, including repeated items under different assemblies. Eleven can be requested directly, 13 require selection of a listed supplier code, nine require installation or controlled-list evidence, and eight remain on hold. One of the 13 selections also requires the installed rim stamp.

Four held rows are zero-quantity references. Their linked rows identify the same part in a wiring assembly, power pack or spare list. The other four need clarification.

| Source | Unresolved point |
|---|---|
| Parts 43–44 | The C48 drawing totals 45 ft. Table 1-12 lists zero feet. |
| Parts 52, 55 and Maintenance 72 | The reference bill lists 60 ft of tubing. Table 1-17 lists 130 ft. The pressure rating is 130 psi. |
| Parts 55 and Maintenance 72–73 | The 6 mm SMC bulkhead shares supplier fields with a different JIC adapter. Obtain the corrected cross-reference. |
| Parts 103, Maintenance 38, 117 and CAT C9 374 | CAT identifies 256-9754 as a crankshaft pulley group. Obtain the actual alternator plate and serial-specific CAT reference. |

Page numbers are one-based PDF pages. The review used CBF-957 Parts v1.1 and Maintenance v1.3, CAT SEBP4132-03 and typical electrical schematics, the BPW manual and the June 2025 CBF-957 specification. The 2025 C9.3B and original C9 ACERT require separate configuration checks. CAT references establish component identity only. For discrete supplier components with a count but a blank unit column, EA means one identified item or complete group. One Sunflex hose is a 6 m piece.

To reproduce the source audit in its separate original workspace, use Python 3 with PyMuPDF. Set MANUALS to the folder containing parts.pdf and maintenance.pdf, VENDORS to the folder tree of original vendor PDFs with supplied filenames, and CATALOG to the original parts.json path. Run `python source.py` followed by `python review.py` in a scratch folder containing both scripts. The scripts index text and check source references, supplier options, identifiers, linked part numbers and row coverage. The decisions include visual readings of Parts figures on PDF pages 39, 43, 47, 58, 97 and 98 and Maintenance figures on 72–73 and 76. No live stock, supersession or serial-number lookup was available.

## Rebuilding the portal report

The R06-1.1 application uses `data/reviews/general.json` as its maintained decision record. From the application root run `python scripts/catalog.py` and `python scripts/review.py public/Review-344.html`. The latter renders the combined review report. The separate original audit scripts described above are unnecessary for this build.

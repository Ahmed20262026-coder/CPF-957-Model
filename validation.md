# Hose and fitting schedules · original extraction

**Historical checks.** These figures describe the initial source data and mapping. See the [R06-1.2 review of 61 records](/Review-61), [related checks](/Related-checks) and [35 current holds](/Review.csv). Order eligibility and 3D matching are separate checks.

# CBF-957 hose and fitting schedule review

The catalogue contains 258 distinct records from nine parts drawings. Exactly 106 records use the R06 register IDs, group numbers and full mesh names. The 141 additional fitting and component positions and 11 supplemental hose listings have empty mesh fields. A shared assembly group does not establish an individual mesh match.

| Parts figure | PDF page | Parent reference | Hose rows | Fitting and component rows | Single source verified | Review required |
|---|---:|---|---:|---:|---:|---:|
| 1-4 | 19 | 100601527 | 24 | 19 | 12 | 31 |
| 1-13 | 32 | 100567909 | 32 | 24 | 5 | 51 |
| 1-16 | 37 | 00596966D | 30 | 6 | 0 | 36 |
| 1-30 | 62 | 100594789 | 4 | 12 | 1 | 15 |
| 3-4 | 86 | 100433048 | 2 | 10 | 10 | 2 |
| 3-6 | 90 | 100558500 | 3 | 12 | 14 | 1 |
| 3-15 | 106 | 100519278 | 7 | 28 | 7 | 28 |
| 3-17 | 111 | 100514040 | 6 | 30 | 36 | 0 |
| 3-24 | 124 | 100356278 | 9 | 0 | 0 | 9 |

**85 records have one clear supplier reference. 173 require review.** Manual verification covers source identity only. It does not confirm current availability, pressure suitability, serial applicability, or installation dimensions. Every internal part number field is empty. The kit reference lives only in the parent field.

## Evidence and checks

- Matched all 106 names against Hose-register.csv and Mesh-index.csv and compared their nominal inches to the printed hose schedules. The catalogue contains no lengths measured from R06 geometry. The published H sequence omits H19 and H20.
- Read 99 tagged hose rows from the PDF text layer. Inspected all seven air hose rows on the image-only Fig. 3-15. The two engine oil hoses and nine panel rows are additional drawing references outside the tagged register.
- Matched the complete normalized text of 102 fitting rows to the PDF, including reversed CAD text. Checked manufacturer codes again with punctuation preserved. Visually transcribed the 10 oil fittings, 28 compressor air fittings, and one separately drawn fuel pipe. Letter spacing, capitalization and degree symbols are normalized.
- An EA count of one denotes one line tag or numbered position when no quantity column is present. The 28 air fittings in Fig. 3-15 and fuel pipe item 12 have no explicit quantities and remain on hold. Repeated fitting codes stay separate by drawing position.
- Rows with multiple options retain all manufacturer codes and any specified ends. No alternative is selected. The 129 two-option rows require a supplier choice. The hydraulic and pneumatic drawing notes describe these as suggestions.

## Source discrepancies

- S06 on p. 19 shows 3/4 in and Aeroquip FC300-06 with 401-12B ends. Check size compatibility. A plug callout on p. 18 appears as 77, outside the fitting schedule.
- H07 and H08 on p. 32 specify 456 in while both supplier codes give 480. H12 specifies 684 in and the Aeroquip code gives 456. H34 specifies 324 in while both codes give 504.
- Figure 1-12 on p. 31 places H25/26 and H29/30 on the valve side. R06 routes those 120 in pairs across the frame because the 36 in pairs cannot cross. Maintenance Fig. 5-2 on PDF p. 62 identifies the valve circuit without assigning hose numbers. The catalogue preserves the printed lengths and flags all eight assignments.
- Figures 1-15 and 1-16 captions show 00596966D. The drawing title gives 100596966D. Table 1-9 item 070 on p. 35 gives 100596966. The R06 reference is retained for matching. Pneumatic fitting 2 conflicts on reducer size, fitting 3 calls equal ends reducing and fitting 4 prints A/4.
- Figure 3-15 mixes MJIC and SAE flare descriptions. Inspect seats before substitution. Its hose rows omit pressure, so no fitting rating is transferred to them.
- Figure 3-24 on p. 124 identifies Parker, but omits complete hose assembly codes and uses BPE in rows 6–9. No code is inferred from hose series or kit number.

## Reproduction

Run `python generate.py` beside this report with PyMuPDF available. The script reads Parts Manual v1.1 and Maintenance Manual v1.3 via the orderprompt directory and the two register CSV files via cbf/r6/site. Image-only entries are preserved as checked transcriptions in the script.

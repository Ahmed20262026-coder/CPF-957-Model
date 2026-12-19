# CBF-957 schedule review

All 173 held IDs are covered once. The recommendation is 112 manufacturer choices, 22 releases, two installed-marking confirmations and 37 holds.

In the separate original schedule audit workspace, run `python read_sources.py`, `python render.py`, `python inspect_rows.py` and `python review.py` with the original hoses.json and both original manuals in place. PDF pages use one-based file numbering. The Parts Manual is v1.1 and the Maintenance Manual is v1.3.

- All 133 rows on pp. 19, 32, 37 and 62 matched the normalized complete table row, including reversed CAD text. All 262 cited supplier codes also matched with punctuation preserved and whitespace ignored. Bore codes, lengths and end size suffixes were compared with all 90 dual-source hose specs. Select the complete code including both-end terms. A choice means the manual lists each option. It gives no guarantee of current supplier availability or fit on a modified unit.
- The other 40 records were reviewed against the illustrations and schedules on pp. 86, 90, 106 and 124. The items on p. 106 have no printed fitting quantity column. One each is supported per distinct numbered position. Maintenance p. 133 gives the kit reference. Its 150 psi relief setting and p. 132 storage pressure conflict with the 125 psi check valve.
- The second fitting column reads Aeroquip/Eaton. Use the listed Aeroquip brand and exact option code. No third alternative was inferred. Exclusions on S06, H12 and hydraulic fitting 19 leave the supported Parker code only.
- Parts p. 18 distinctly shows plugs 17 and 18 at the modulator. The independent reservoir callouts 77 are unresolved. H07, H08 and H34 length conflicts and H25–H32 side assignments remain held. Maintenance schematics provide circuit context without correcting these orders.
- P fitting 3 also appears as an Aeroquip 3/8 nipple on p. 59. Item 10 on p. 62 repeats the codes of P fitting 4 for a 1/4 × 1/4 fitting. Page 37 still says reducing and A/4 respectively. Those rows remain held pending resolution for the target installation.

## Rebuilding the portal report

The R06-1.1 application uses `data/reviews/schedules.json` as its maintained decision record. From the application root run `python scripts/catalog.py` and `python scripts/review.py public/Review-344.html`. The latter renders the combined review report. The separate original audit scripts described above are unnecessary for this build.

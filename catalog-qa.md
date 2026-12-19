# BOM, axle and spares · original extraction

**Historical checks.** These figures describe the initial source data and mapping. See the [R06-1.2 review of 61 records](/Review-61), [related checks](/Related-checks) and [35 current holds](/Review.csv). Order eligibility and 3D matching are separate checks.

# CBF-957 parts catalog checks

The source is Parts Manual v1.1, InTouch 4936695, 133 PDF pages. Its SHA-256 is `808d2a9aecba7f995376c3271687204b3e3d8cddc077f88e92bb881ae0bd93a7`.

The catalog contains **500 unique source records** and 302 distinct internal part numbers. 329 records pass the source checks and 171 are marked for review. The verified flag concerns identification in this manual. It does not verify fit on a particular trailer, in-stock status, current supersessions or a 3D mesh match.

| Scope | Records |
| --- | ---: |
| Chapter 1, tables 1-1 to 1-24 | 178 |
| Fuel transfer kit 100616933D | 4 |
| BPW supplier lists | 130 |
| Chapter 3, tables 3-1 to 3-18 | 167 |
| Recommended spares, table 3-21 | 21 |

## Reading the records

- Each row refers to one source occurrence. Quantities apply to the listed parent assembly or kit. Spares, parent kits and alternate versions must stay separate from installed totals.
- PDF pages are one-based. Drawing links may identify an assembly overview. A group is a navigation hint. Both mixer positions can share parts assigned to group 04.
- Display names are edited for clarity. The raw field retains source wording with line wrapping normalized. Manufacturer dashes become empty values. Column overflow on the fan and Denison motor is reconciled with the matching spares rows.
- BPW source pages 69, 71, 72, 74, 75 and 76 were transcribed from scan images. Their local table labels incorporate the PDF page. Repeated numbers have separate row IDs. BPW quantities follow the individual list, with EA used for a count. Item 350 is only supplied via kit 349. Confirm the axle type and code from its plate.
- The unnumbered axle reference and three unnumbered Caterpillar subparts have local labels AXLE and 1-A through 1-C. The latter have no printed unit. All 137 manufacturer-only rows retain an empty internal part number.
- Zero quantities are preserved and flagged. Cross-check table 1-17 tubing quantity, connector references and the descriptions of alternative suppliers. The manual foreword directs readers to check for newer releases.
- Fluid and filter specifications in tables 3-19 and 3-20 have no itemized BOM. Hose and fitting schedules are handled separately. Embedded drawing repeats are not counted again.

## Reproduction

Run `python extract_parts.py path/to/parts.pdf` with Python 3.10 or later and PyMuPDF 1.26.6. The script checks source count, expected row counts, unique IDs, units, nonnegative quantities, reference pages and the valve body and actuator examples.

| Source | PDF pages | Rows | Review |
| --- | --- | ---: | ---: |
| 1-1 | 14 | 8 | 0 |
| 1-2 | 16 | 14 | 2 |
| 1-3 | 16, 17 | 9 | 0 |
| 1-4 | 20 | 2 | 1 |
| 1-5 | 20 | 9 | 0 |
| 1-6 | 24 | 16 | 0 |
| 1-7 | 26 | 3 | 0 |
| 1-8 | 29 | 6 | 0 |
| 1-9 | 35 | 7 | 0 |
| 1-10 | 40 | 5 | 1 |
| 1-11 | 42 | 10 | 3 |
| 1-12 | 44 | 3 | 1 |
| 1-13 | 46 | 6 | 3 |
| 1-14 | 48 | 3 | 1 |
| 1-15 | 51 | 9 | 2 |
| 1-16 | 51 | 1 | 0 |
| 1-17 | 55 | 17 | 6 |
| 1-18 | 57 | 2 | 0 |
| 1-19 | 59 | 8 | 3 |
| 1-20 | 61 | 6 | 0 |
| 1-21 | 63 | 13 | 0 |
| 1-22 | 63 | 5 | 0 |
| 1-23 | 64 | 5 | 0 |
| 1-24 | 64, 65 | 11 | 0 |
| 100616933D | 66 | 4 | 4 |
| BPW-69 | 69 | 8 | 8 |
| BPW-71 | 71 | 19 | 19 |
| BPW-72 | 72 | 6 | 6 |
| BPW-74 | 74 | 28 | 28 |
| BPW-75 | 75 | 31 | 31 |
| BPW-76 | 76 | 38 | 38 |
| 3-1 | 81 | 4 | 0 |
| 3-2 | 83 | 8 | 0 |
| 3-3 | 85 | 7 | 0 |
| 3-4 | 89 | 4 | 1 |
| 3-5 | 93 | 5 | 0 |
| 3-6 | 95 | 8 | 0 |
| 3-7 | 99 | 2 | 2 |
| 3-8 | 101 | 13 | 0 |
| 3-9 | 103 | 10 | 4 |
| 3-10 | 105 | 4 | 0 |
| 3-11 | 109 | 18 | 0 |
| 3-12 | 114 | 2 | 0 |
| 3-13 | 116 | 3 | 0 |
| 3-14 | 120, 121 | 31 | 2 |
| 3-15 | 123 | 14 | 0 |
| 3-16 | 127 | 17 | 2 |
| 3-17 | 130 | 14 | 1 |
| 3-18 | 130 | 3 | 1 |
| 3-21 | 132, 133 | 21 | 1 |

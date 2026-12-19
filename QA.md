# 3D mesh mapping · original extraction

**Historical checks.** These figures describe the initial source data and mapping. See the [R06-1.2 review of 61 records](/Review-61), [related checks](/Related-checks) and [35 current holds](/Review.csv). Order eligibility and 3D matching are separate checks.

# Mesh crosswalk validation

Compared 1,630 mesh names from Mesh-index.csv with both Revision 06 GLBs. All names match. The mapping covers 935 meshes, including 210 direct matches. It excludes all 106 scheduled hose meshes. The remaining 589 meshes are unassigned. These include fasteners, graphic details, supports and components without a reliable part reference.

All primary and related numbers resolve to the parts catalog. Blank internal part numbers use the printed manufacturer code as a lookup key and require review. A direct match means that the documented part is identifiable in the model. It does not establish field compatibility. Review-marked matches may identify a parent assembly or several alternatives. Read the note before choosing any part. Mesh counts do not represent order quantities.

Matched all 27 distinct valve bodies and cross-checked operator quantities against table 1-6. There are 13 actuators, 12 large handles and 2 small handles. Each body has its original register tag and matching operator reference. The shared operator meshes cannot identify an individual valve position.

| Group | Meshes excluding hoses | Direct | Review | Unassigned |
|---|---:|---:|---:|---:|
| 01 | 75 | 14 | 45 | 16 |
| 02 | 43 | 7 | 27 | 9 |
| 03 | 126 | 4 | 85 | 37 |
| 04 | 127 | 12 | 52 | 63 |
| 05 | 127 | 12 | 52 | 63 |
| 06 | 213 | 45 | 90 | 78 |
| 07 | 47 | 3 | 37 | 7 |
| 08 | 257 | 36 | 140 | 81 |
| 09 | 54 | 1 | 21 | 32 |
| 10 | 109 | 29 | 50 | 30 |
| 11 | 34 | 3 | 22 | 9 |
| 12 | 81 | 4 | 34 | 43 |
| 13 | 108 | 21 | 23 | 64 |
| 14 | 61 | 8 | 28 | 25 |
| 15 | 62 | 11 | 19 | 32 |

Rebuild with `python build.py`. The script checks both GLBs, the mesh index, the valve register and the current parts catalog. Source evidence comes from Parts Manual 4936695 v1.1, chapters 1 to 3. See evidence.csv for catalog rows and page references.

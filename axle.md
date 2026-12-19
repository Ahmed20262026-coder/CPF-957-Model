# BPW requisition review

The 130 BPW supplier rows under tandem 100600042 include one unnumbered HZM axle. They yielded 80 direct matches, 34 rows requiring installed-equipment evidence and 16 holds. No row offers interchangeable manufacturer choices. The two damper entries each require the matching installed code and replacement in pairs.

The CBF-957 Parts Manual v1.1 table 1-2, PDF p. 16, identifies the tandem. Chapter 2 PDF pp. 69, 71–72 and 74–76 list the components. BPW vendor section 10.5 pp. 391–399 reproduces the equipment sheets. Quantities describe one axle. Parent assemblies, repair kits and individual components overlap. Request the required scope once. A kit counts as one kit, even if a loose component in it has a hold.

Maintenance v1.3 §§4.1.2–4.1.3, figures 4-4 to 4-6 and §6.2 support application and refer parts identification to BPW. The axle-specific sheets take precedence over generic examples for transcription. Generic vendor pp. 292–294, 300–302, 326, 331, 336, 352, 358 and 370 clarify ordering conditions. The supplier lists bearing housings by different item numbers on p. 300, while their codes and grease-port descriptions agree. Kit 419 is a single-side kit without a cap or nut. Confirm contents before relying on seal 428, which appears in the equipment list but is omitted from the generic contents. Check the installed non-ECO seal on 423, listed as 12.5 mm in the equipment sheet and 12 mm in the general table. No dimensional substitutions were added.

The 16 holds cover superseded entries 1000 and 380, axle beam placeholder 10, grease fitting 227, loose lining 350, kit 419 contents, conflicting dimensions on 363, 422, 423, 440 and 510, conflicting cap threads on 460 and uncertain individual supply for dust covers 501–504. Kit 349 supplies eight linings. Set 500 includes all four covers. The surviving hub 435 entry uses the explicit replacement in the equipment sheet, subject to matching cap fit.

The separate original audit workspace used `python3 review.py /path/to/original/parts.json` with the source PDFs in place. The script checks manually transcribed supplier numbers in source order and generates review.json. No vendor stock, SAP codes or fitted-machine identity were verified.

## Rebuilding the portal report

The R06-1.1 application uses `data/reviews/axle.json` as its maintained decision record. From the application root run `python scripts/catalog.py` and `python scripts/review.py public/Review-344.html`. The latter renders the combined review report. The separate original audit scripts described above are unnecessary for this build.

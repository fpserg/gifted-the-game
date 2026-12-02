| Control | Kind | Expected | Exit | Time | Counts / non-PASS by check |
|---|---|---|---|---|---|
| Q1-faint-layer-opacity-0.03 | positive | exit 0, nothing covered | 0 | 20 s | PASS 134, HISTORICAL 48 |  |
| Q2-body-before-under-content | positive | exit 0 (decoration below content) | 0 | 21 s | PASS 134, HISTORICAL 48 |  |
| O1-helpBtn-removed | negative | M-REQUIRED WORSE/NEW | 1 | 19 s | PASS 128, HISTORICAL 40, WORSE 8, NEW 6 | M-REQUIRED:WORSE 8/NEW 6 |
| O2-turn-opacity-0 | negative | M-REQUIRED WORSE/NEW | 1 | 19 s | PASS 128, HISTORICAL 40, WORSE 8, NEW 6 | M-REQUIRED:WORSE 8/NEW 6 |
| O3-libBtn-translated-off-screen | negative | M-REQUIRED WORSE/NEW | 1 | 20 s | PASS 128, HISTORICAL 40, WORSE 8, NEW 6 | M-REQUIRED:WORSE 8/NEW 6 |
| O4-last-hand-card-removed | negative | WORSE (hand card gone) | 1 | 20 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #hand .hc[3] |
| O5-firstBattle-removed | negative | M-REQUIRED splash WORSE/NEW | 1 | 18 s | PASS 120, HISTORICAL 48, NEW 14 | M-REQUIRED:NEW 14 |
| O6-end-filter-opacity-0 | negative | detected? (visually gone) | 0 | 20 s | PASS 134, HISTORICAL 48 |  |
| O7-end-clip-path-hidden | negative | detected? (visually gone) | 1 | 19 s | PASS 134, HISTORICAL 36, WORSE 12 | M-HIT:WORSE 12 |
| O8-end-transparent-everything | negative | detected? (visually gone) | 0 | 22 s | PASS 134, HISTORICAL 48 |  |
| O9-end-scale-0 | negative | WORSE (zero box) | 1 | 23 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| R1-end-hidden-no-entry | negative | WORSE (no replacement entry) | 1 | 23 s | PASS 128, HISTORICAL 25, WORSE 23, NEW 6 | M-HIT:WORSE 14 M-TEXT:WORSE 1 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| R2-end-to-missing-target | negative | WORSE (replacement target absent) | 1 | 22 s | PASS 128, HISTORICAL 25, WORSE 23, NEW 6 | M-HIT:WORSE 14 M-TEXT:WORSE 1 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| R3-status-proposed | negative | FAIL (status not approved) | 1 | 22 s | PASS 128, HISTORICAL 25, WORSE 23, NEW 6, INCOMPLETE 1 | M-HIT:WORSE 14 M-TEXT:WORSE 1 M-REQUIRED:WORSE 8/NEW 6 | gone: #end | tool: ui-replacements.json: replacement 0: status must be DESIGN APPROVED or READY |
| R4-foreign-repo-link | negative | FAIL (decision outside repo) | 1 | 21 s | PASS 128, HISTORICAL 25, WORSE 23, NEW 6, INCOMPLETE 1 | M-HIT:WORSE 14 M-TEXT:WORSE 1 M-REQUIRED:WORSE 8/NEW 6 | gone: #end | tool: ui-replacements.json: replacement 0: decision must link the DESIGN APPROVED/READY comment |
| R5-item-UI-09 | negative | FAIL (no #53 item) | 1 | 20 s | PASS 128, HISTORICAL 25, WORSE 23, NEW 6, INCOMPLETE 1 | M-HIT:WORSE 14 M-TEXT:WORSE 1 M-REQUIRED:WORSE 8/NEW 6 | gone: #end | tool: ui-replacements.json: replacement 0: issue53Item must be UI-01…UI-08 |
| R6-wellformed-unverified-link | observation | format-only check: accepted? | 1 | 22 s | PASS 134, HISTORICAL 47, WORSE 1 | M-TEXT:WORSE 1 |
| R7-replacement-target-covered | negative | WORSE (target covered → no replacement) | 1 | 21 s | PASS 134, HISTORICAL 47, WORSE 1 | M-TEXT:WORSE 1 |
| B1-half-opaque-layer-pe-none | negative | M-REQUIRED NEW/WORSE | 1 | 22 s | PASS 104, HISTORICAL 40, WORSE 8, NEW 30 | M-REQUIRED:WORSE 8/NEW 30 |
| B2-body-before-on-top | negative | M-REQUIRED NEW/WORSE (ancestor pseudo) | 1 | 21 s | PASS 104, HISTORICAL 40, WORSE 8, NEW 30 | M-REQUIRED:WORSE 8/NEW 30 |
| B3-image-layer-pe-none | negative | M-REQUIRED NEW/WORSE (background-image) | 1 | 22 s | PASS 104, HISTORICAL 40, WORSE 8, NEW 30 | M-REQUIRED:WORSE 8/NEW 30 |
| B4-small-patch-on-end-centre | negative | M-REQUIRED match NEW/WORSE (#end) | 1 | 21 s | PASS 128, HISTORICAL 46, WORSE 2, NEW 6 | M-REQUIRED:WORSE 2/NEW 6 |
| B5-text-layer-over-match | negative | M-REQUIRED NEW/WORSE (text, no background) | 1 | 20 s | PASS 104, HISTORICAL 40, WORSE 8, NEW 30 | M-REQUIRED:WORSE 8/NEW 30 |
| K1-card-names-overflow-hidden | negative | M-CLIP NEW/WORSE (box) | 1 | 21 s | PASS 123, HISTORICAL 48, NEW 11 | M-CLIP:NEW 11 |
| K2-line-clamp-end | negative | M-CLIP NEW/WORSE | 1 | 22 s | PASS 94, HISTORICAL 43, WORSE 5, NEW 40 | M-HIT:WORSE 5 M-CLIP:NEW 40 |
| K3-end-text-indent | negative | detected? (text moved out of its box) | 1 | 21 s | PASS 94, HISTORICAL 38, WORSE 10, NEW 40 | M-HIT:WORSE 10 M-CLIP:NEW 40 |
| K4-end-clip-path-half | negative | detected? (text half hidden) | 1 | 22 s | PASS 134, HISTORICAL 36, WORSE 12 | M-HIT:WORSE 12 |
| K5-turn-fixed-height | negative | M-CLIP NEW/WORSE (vertical) | 1 | 20 s | PASS 120, HISTORICAL 48, NEW 14 | M-CLIP:NEW 14 |
| K6-splash-title-clipped-by-ancestor | negative | M-CLIP splash NEW/WORSE (ancestor) | 1 | 20 s | PASS 120, HISTORICAL 48, NEW 14 | M-CLIP:NEW 14 |
| H1-library-hangs-667 | negative | exit 1 INCOMPLETE, others measured, bounded | 1 | 49 s | PASS 118, HISTORICAL 38, MISSING 26, INCOMPLETE 28 | M-OVERFLOW:MISSING 6 M-LIBHEAD:MISSING 2 M-NOSCROLL:MISSING 2 M-HIT:MISSING 2 M-TEXT:MISSING 2 M-REQUIRED:MISSING 6 M-CLIP:MISSING 6 | tool: ru 667x375: no answer to Runtime.evaluate within 15000 ms (page closed, run continues) ; en 667x375: no answer to Runtime.evaluate within 15000 ms (page closed, run continues) |
| H2-load-hangs-430 | negative | exit 1 INCOMPLETE, others measured, bounded | 1 | 49 s | PASS 112, HISTORICAL 44, MISSING 26, INCOMPLETE 28 | M-OVERFLOW:MISSING 6 M-LIBHEAD:MISSING 2 M-NOSCROLL:MISSING 2 M-HIT:MISSING 2 M-TEXT:MISSING 2 M-REQUIRED:MISSING 6 M-CLIP:MISSING 6 | tool: ru 430x932: no answer to Runtime.evaluate within 15000 ms (page closed, run continues) ; en 430x932: no answer to Runtime.evaluate within 15000 ms (page closed, run continues) |
| H3-throw-in-library-en | negative | exit 1 INCOMPLETE | 1 | 21 s | PASS 125, HISTORICAL 44, MISSING 13, INCOMPLETE 14 | M-OVERFLOW:MISSING 3 M-LIBHEAD:MISSING 1 M-NOSCROLL:MISSING 1 M-HIT:MISSING 1 M-TEXT:MISSING 1 M-REQUIRED:MISSING 3 M-CLIP:MISSING 3 | tool: en 375x667: Error: inspector: library en 375 |
done Thu Dec  3 00:22:14 MSK 2026
| R7b-replacement-target-covered-by-layer | negative | WORSE incl. #end gone (target covered → replacement not applied) | 1 | 22 s | PASS 118, HISTORICAL 25, WORSE 23, NEW 16 | M-HIT:WORSE 14 M-TEXT:WORSE 1 M-REQUIRED:WORSE 8/NEW 16 | gone: #end |
done Thu Dec  3 00:22:52 MSK 2026

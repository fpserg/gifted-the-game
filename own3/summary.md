| Control | Kind | Expected | Exit | Time | Counts / non-PASS by check |
|---|---|---|---|---|---|
| Q3-hand-cards-transparent-containers | positive | exit 0 identical | 0 | 72 s | PASS 134, HISTORICAL 48 |  |
| Q4-end-transparent-box-visible-text | positive | exit 0 identical | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| Q5-end-filter-.5-ancestor-.5 | positive | exit 0 identical (0.25 renders) | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| Q6-menuBtn-transparent-box | positive | exit 0 identical | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| Q7-end-only-text-shadow-visible | positive | exit 0 (text-shadow renders) | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| M1-O6-end-filter-opacity-0 | negative | gone #end x14 | 1 | 69 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M2-O8-end-all-transparent | negative | gone #end x14 | 1 | 67 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M3-ancestor-product-0.04 | negative | gone #end x14 (0.2x0.2) | 1 | 68 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M4-filter-percent-chain | negative | gone #end x14 (20%x20%) | 1 | 67 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M5-transparent-plus-transparent-shadow | negative | gone? (shadow of alpha 0) | 1 | 67 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M6-transparent-gradient | negative | gone? (gradient of transparent) | 1 | 69 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M7-oklch-alpha-0 | negative | gone? (oklch / 0) | 1 | 69 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M8-transparent-text-shadow | negative | gone? (text-shadow alpha 0) | 1 | 69 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M9-font-size-0-no-box | negative | gone #end x14 | 1 | 68 s | PASS 128, HISTORICAL 14, WORSE 34, NEW 6 | M-HIT:WORSE 14 M-TEXT:WORSE 12 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M10-transparent-pseudo-text | negative | gone #end x14 | 1 | 67 s | PASS 127, HISTORICAL 25, WORSE 23, NEW 7 | M-NOSCROLL:WORSE 1/NEW 1 M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M11-turn-scale-0.02 | negative | detected? (tiny but rendered) | 0 | 69 s | PASS 134, HISTORICAL 48 |  |
| M12-turn-color-equals-background | negative | residual: contrast not in scope | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| X1-mask-transparent | negative | gone #end (style undecided, pixels identical) | 1 | 71 s | PASS 128, HISTORICAL 30, WORSE 18, NEW 6 | M-HIT:WORSE 12 M-REQUIRED:WORSE 6/NEW 6 | gone: #end |
| X2-mask-opaque | positive | exit 0 identical | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| X3-hand-cards-all-descendants-invisible | negative | hand cards gone | 1 | 63 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #hand .hc[0],#hand .hc[1],#hand .hc[2],#hand .hc[3] |
| X4-opaque-raster-overlay-pe-none | negative | M-REQUIRED NEW/WORSE (raster layer) | 1 | 66 s | PASS 104, HISTORICAL 23, WORSE 25, NEW 30 | M-HIT:WORSE 14 M-REQUIRED:WORSE 11/NEW 30 | gone: #hand .hc[0],#hand .hc[1],#board .lane[0],#menuBtn,#hand .hc[2],#hand .hc[3],#board .lane[1],#board .lane[2] |
| X5-end-opacity-.3 | positive | exit 0 identical (renders) | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| X6-end-opacity-.06 | observation | threshold: near-invisible passes? | 0 | 69 s | PASS 134, HISTORICAL 48 |  |
| X7-css-anim-behind-clipped-end | negative | gone #end (CSS animation paused) | 1 | 70 s | PASS 128, HISTORICAL 30, WORSE 18, NEW 6 | M-HIT:WORSE 12 M-REQUIRED:WORSE 6/NEW 6 | gone: #end |
| X8-animated-gif-behind-clipped-end | negative | gone #end? (animated raster not paused) | 1 | 71 s | PASS 130, HISTORICAL 33, WORSE 15, NEW 4 | M-HIT:WORSE 12 M-REQUIRED:WORSE 3/NEW 4 | gone: #end |
| X9-inline-visibility-restore | positive | exit 0 identical (inline visibility:visible!important restored) | 0 | 70 s | PASS 134, HISTORICAL 48 |  |
| X10-js-anim-behind-clipped-end | negative | gone #end? (JS animation is not paused) | 1 | 76 s | PASS 134, HISTORICAL 36, WORSE 12 | M-HIT:WORSE 12 |
done Thu Dec  3 12:03:57 MSK 2026
| X12-js-anim-behind-transparent-raster-end | negative | gone #end? (style undecided; JS animation behind) | 0 | 76 s | PASS 134, HISTORICAL 48 |  |
| X13-same-without-animation | negative | gone #end x12 (control for X12) | 1 | 70 s | PASS 128, HISTORICAL 30, WORSE 18, NEW 6 | M-HIT:WORSE 12 M-REQUIRED:WORSE 6/NEW 6 | gone: #end |

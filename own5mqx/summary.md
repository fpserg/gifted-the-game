| Control | Kind | Expected | Exit | Time | Counts / non-PASS by check |
|---|---|---|---|---|---|
| Q3-hand-cards-transparent-containers | positive | exit 0 identical | 0 | 206 s | PASS 134, HISTORICAL 48 |  |
| Q4-end-transparent-box-visible-text | positive | exit 0 identical | 0 | 202 s | PASS 134, HISTORICAL 48 |  |
| Q5-end-filter-.5-ancestor-.5 | positive | exit 0 identical (0.25 renders) | 0 | 202 s | PASS 134, HISTORICAL 48 |  |
| Q6-menuBtn-transparent-box | positive | exit 0 identical | 0 | 201 s | PASS 134, HISTORICAL 48 |  |
| Q7-end-only-text-shadow-visible | positive | exit 0 (text-shadow renders) | 0 | 202 s | PASS 134, HISTORICAL 48 |  |
| M1-O6-end-filter-opacity-0 | negative | gone #end x14 | 1 | 197 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M2-O8-end-all-transparent | negative | gone #end x14 | 1 | 199 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M3-ancestor-product-0.04 | negative | gone #end x14 (0.2x0.2) | 1 | 201 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M4-filter-percent-chain | negative | gone #end x14 (20%x20%) | 1 | 203 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M5-transparent-plus-transparent-shadow | negative | gone? (shadow of alpha 0) | 1 | 205 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M6-transparent-gradient | negative | gone? (gradient of transparent) | 1 | 197 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M7-oklch-alpha-0 | negative | gone? (oklch / 0) | 1 | 196 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M8-transparent-text-shadow | negative | gone? (text-shadow alpha 0) | 1 | 201 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M9-font-size-0-no-box | negative | gone #end x14 | 1 | 201 s | PASS 128, HISTORICAL 14, WORSE 34, NEW 6 | M-HIT:WORSE 14 M-TEXT:WORSE 12 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M10-transparent-pseudo-text | negative | gone #end x14 | 1 | 199 s | PASS 127, HISTORICAL 25, WORSE 23, NEW 7 | M-NOSCROLL:WORSE 1/NEW 1 M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #end |
| M11-turn-scale-0.02 | negative | detected? (tiny but rendered) | 0 | 196 s | PASS 134, HISTORICAL 48 |  |
| M12-turn-color-equals-background | negative | residual: contrast not in scope | 0 | 205 s | PASS 134, HISTORICAL 48 |  |
| X1-mask-transparent | negative | gone #end (style undecided, pixels identical) | 1 | 206 s | PASS 128, HISTORICAL 30, WORSE 18, NEW 6 | M-HIT:WORSE 12 M-REQUIRED:WORSE 6/NEW 6 | gone: #end |
| X2-mask-opaque | positive | exit 0 identical | 0 | 204 s | PASS 134, HISTORICAL 48 |  |
| X3-hand-cards-all-descendants-invisible | negative | hand cards gone | 1 | 184 s | PASS 128, HISTORICAL 26, WORSE 22, NEW 6 | M-HIT:WORSE 14 M-REQUIRED:WORSE 8/NEW 6 | gone: #hand .hc[0],#hand .hc[1],#hand .hc[2],#hand .hc[3] |
| X4-opaque-raster-overlay-pe-none | negative | M-REQUIRED NEW/WORSE (raster layer) | 1 | 135 s | MISSING 182, INCOMPLETE 196 | M-OVERFLOW:MISSING 42 M-LIBHEAD:MISSING 14 M-NOSCROLL:MISSING 14 M-HIT:MISSING 14 M-TEXT:MISSING 14 M-REQUIRED:MISSING 42 M-CLIP:MISSING 42 | tool: ru 390x844: pixel evidence INCOMPLETE: .lhead (region not the same after restoring (not caused by hiding)) ; ru 375x667: pixel evidence INCOMPLETE: .lhead (region not the same after restoring (not cau |
| X5-end-opacity-.3 | positive | exit 0 identical (renders) | 0 | 202 s | PASS 134, HISTORICAL 48 |  |
| X6-end-opacity-.06 | observation | threshold: near-invisible passes? | 0 | 204 s | PASS 134, HISTORICAL 48 |  |
| X7-css-anim-behind-clipped-end | negative | gone #end (CSS animation paused) | 1 | 232 s | PASS 128, HISTORICAL 30, WORSE 18, NEW 6 | M-HIT:WORSE 12 M-REQUIRED:WORSE 6/NEW 6 | gone: #end |
| X8-animated-gif-behind-clipped-end | negative | gone #end? (animated raster not paused) | 1 | 242 s | PASS 18, HISTORICAL 8, MISSING 156, INCOMPLETE 168 | M-OVERFLOW:MISSING 36 M-LIBHEAD:MISSING 12 M-NOSCROLL:MISSING 12 M-HIT:MISSING 12 M-TEXT:MISSING 12 M-REQUIRED:MISSING 36 M-CLIP:MISSING 36 | tool: ru 390x844: pixel evidence INCOMPLETE: #end (hidden region differs between two hidings (not caused by hiding)); #energy (region not the same after restoring (not caused by hiding)) ; ru 375x667: pixel |
| X9-inline-visibility-restore | positive | exit 0 identical (inline visibility:visible!important restored) | 0 | 231 s | PASS 134, HISTORICAL 48 |  |
| X10-js-anim-behind-clipped-end | negative | gone #end? (JS animation is not paused) | 1 | 206 s | PASS 128, HISTORICAL 30, WORSE 18, NEW 6 | M-HIT:WORSE 12 M-REQUIRED:WORSE 6/NEW 6 | gone: #end |
done Fri Dec  4 11:34:35 MSK 2026

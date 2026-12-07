# UI-A (#94) cycle 5 — prototype B + B4 + one-line journal (Architect 7465313046)

Prototype: `wip/ui-a-94-cycle5-b4` @ bb04ba6 (not a PR candidate; PR #95 stays at 321481d).
Harness: SI `probe95b.cjs` (inspector-pr95-321481d), Chrome 153 headless, DPR 2, safe areas emulated.

- `results/p12-b4-<lang>-<inset>-<part>.json` — 320×568, all 504 ordered triples × status (none, ⛔ opponent,
  ⛔ own, ⏸ rule off) × density (4+4 stress, 3+3 left reachable, 0) × hand (0, 7) × info (hint, longest
  description) × journal (none, two entries): 48 384 states per language and inset; RU/EN × inset 0/20 → 0 fails.
  Fails on: document scroll; anything outside the safe area; clipped location name/rule/score, hand names, opponent
  name, buttons, energy; hand name under a badge or outside its card; status not shown / wrong mark / control
  without the full text / status shown without a status; status control < 44×44; journal or description that
  overflows without scrolling; latest journal entry not in view; description < 2 lines or its last line unreachable.
- `results/sz-b4-*.json`, `sizes-*.txt` — 12 other sizes and rotations with SI's inset profiles, 63 triples each
  (every location in every position), 6 048 states per size and language → 0 fails.
- `names36.txt` — all 36 hand names RU/EN on 13 sizes, scrolled to the start and to the end of the hand: inside
  the card, not under a badge or any other element, ≥ 13 px, card ≥ 44 → 0 fails.
- `controls.txt` — negative controls: hidden status, wrong side, clipped name, journal not scrollable, description
  not scrollable, masked overflow (all FAIL), accidental placement by the status control (game.js mutant: places
  the card; prototype: state unchanged, info shows the full status text, Enter too; a rule-text tap still plays).
- `b0s-full-prototype.txt` — B0-S full on the prototype: GATE PASS 7/7.
- PNG — worst states RU/EN 320×568 inset 20 (4+4, Treasury/Forge/Waste, 7 cards, longest description, journal)
  with each status, and the inspection result.

Physical iPhone, Safari/PWA standalone and real safe areas: NOT RUN.

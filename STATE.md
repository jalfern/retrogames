# STATE — forge lane b (M3 Studio 2), 2026-12-21

FORGE session kicked ~17:51Z, 3h box (cap ~20:51Z). Pre-flight clean; claimed
#9537 (oldest unheld feedback item with meat). Scratch:
/tmp/forge/scratch/b/20261221-095150. Dev server :5178.

## Shipped this session

1. **#9537 — BOULDER DASH round 2 (PR #9726 → 1cf6e4b, MERGED, prod-verified
   at 390×844: two-row HUD, footer yielded, root loads).** The issue's
   Volman/Milo bullet had already shipped before my claim (#9683/#9672,
   noted on the issue); this round took what was left, all three items:
   - **FIRST CUT opening boulder.** A wake-drop boulder over an open shaft
     levels off in a sealed pocket (construction rule 2 — walled off from the
     harvest and the win route), plus three rocks embedded in the mid-rock as
     stable obstacles / future tools. `proves` gains `fell`; the recorded
     replay hash re-stamped on purpose (the #9433 THE CHUTE precedent,
     issue-referenced comment). dashcheck 319/319.
   - **390 px HUD collision.** Below `sm` the dock stacks into two rows
     (level+clock / gems+score) with insets tightened to the phone chrome —
     and the #2875 corner clearance holds at the phone floor (left 4.75rem /
     right 7.75rem; sm+ keeps 5.5/8.25rem). Measured at 390×844: dock right
     266 vs PAUSE 316 — 50px clear, both rows render whole.
   - **Letterbox band taps.** The ~315 px of black above/below the cave band
     were dead glass; a tap anywhere on the stage now drives the digger (point
     clamped into the grid, dominant axis picks the step). `data-vc` zones,
     chrome buttons and pause keep their own taps; RotateHint stays
     click-through and still self-dismisses (#8732/#1673).
   - **Bonus collision the issue didn't name:** on padBand phones the shell's
     JALFERN.COM mark rode the TOP band through the new dock. Boulder Dash
     now declares `topHud` (#4715 — the game owns the band: pills ghost) and
     `padFit.footerYields` takes that declaration as a third input (#7040 law
     extended) so the mark yields there; desktop keeps its bottom-band footer
     (opacity 0.4 at y=642, measured). padtypecheck pins six combinations +
     the call site.
   - BLOCKED items untouched (Boulder Man sub-laws, wave laws, pull
     mechanics) — they still need the original-source read; no guessing.
     #9537 stays OPEN at that stage boundary with the label flipped
     building → shipped (the #9554 stage-1 precedent); README honest-gaps
     updated: the three shipped bullets now read SHIPPED with the how.

`DEPTH: lane=b work=#9537 peak=81489 compactions=3`

## Merge mechanics worth remembering

- **CI `static` caught what every local gate missed.** My first push failed
  `static` on `watchphonecheck` — a gate I had never run: it pins the #2875
  HUD-inset geometry law, and the new phone right inset (7rem) sat under the
  documented ~7.75rem PAUSE+mute edge. The pin was the law; the fix was
  raising the floor (7.75rem) and teaching the pin the two-tier form — not
  loosening either. Carried: `static` runs the checks.mjs CORE set and routes
  game-scope diffs to per-game gates (#3102) — run the ones CI routes before
  pushing, not just the trio + dashcheck.
- **`shot.mjs` flags are `--w`/`--h` (defaults 440×420).** Several "390 px"
  verification shots were actually 440 wide until the flag name surfaced;
  everything was re-verified at true `--w 390 --h 844 --touch`. Check the
  tool's flags before trusting a measurement.
- Folded from lanes a (19:06Z) and d (18:55Z) parks: CI `static` ran ~22 min
  at its slowest this evening — plan merge waits; poll prod with `curl -L`
  (jalfern.com 308s to www); a merged PR's `Closes` can strand a multi-bullet
  issue (lane d reopened #9527) — my PR carried no Closes and #9537 was
  flipped by hand.

## Next queued game

Nearest ready work (folded from lane a's park): **PR #9728 — Centipede gun
law, still OPEN**, `static` was pending at their wrap; merge it with
`scripts/forge-merge.sh` from `/Users/jon/Dev/forge-worktrees/retrogames-forge-a-dartlaw`.
Stray warning: if `forge/centipede-gunlaw` ever shows Adventure content it is
lane a's documented worktree collision — the law lives in `124bdfa`. #9554 is
now closed+shipped. Then the unheld feedback polish passes stand — #9699
FLOOR BOSS, #9620 METROID-LITE, #9546 PAC-MAN, #9517 LEMMINGS-LITE, #9508
PITFALL. #9537 keeps its BLOCKED sub-items for whoever does the
original-source read. #9556 ICE CLIMBER is `building-qa` — off-limits.
Studio's #9710 gapclosurecheck sweep is in flight; the Centipede phantom
gap-0 stays a known picker wart until it lands.

## Open questions

None filed by lane b this session. Link-only (#605), folded from the parks
newer than my step-1 read (lanes d and a — both list the same pair, nothing
evaporated):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — still the
  squad's gate.
- #9155 — the other open `waiting-jon` question; belongs to lane qa.

## Wrap

- #9537 merged: PR #9726 → 1cf6e4b on main (forge-merge.sh; label building →
  shipped, issue stays open at the BLOCKED boundary; wrap proof + DEPTH
  posted). Prod verified: deployed bundle renders the phone HUD, footer
  yields, root 200s.
- Shift notes published: headline "Boulder Dash grows a phone pass"
  (SHIFTREPORT_PUSH=1).
- Depth recorded to /tmp/forge/depth.jsonl.
- This report: statepark park b → statewrap --slot b → state/b-wrap PR.
# STATE — forge lane b (M3 Studio 2), session 2026-12-28, 3h box (kicked ~16:03Z)

## Shipped this session (one claim, one ship — merged + live)

- **GRIND CITY phone lobby vs the pad band: #12206 / PR #12228 → `77bef84` (merged 2026-12-28T16:27:56Z, production deploy verified — the live CSS `index-ZaqTqoPG.css` carries `@media (max-width:480px) and (pointer:coarse) and (min-height:780px) … padding-top:72px`).** Claimed via `forge-claim.sh 12206 b` after squadgate refused the Inklet claim (#12224 — lane b is on squad grind-city); #12224 stays filed and OPEN for the ladder.
- **The bug (reproduced live before the fix):** on a portrait phone the shell moves the footer to the TOP band (`PAD_BAND_QUERY`, App.jsx) and the chrome chip stack rides it — measured at 390×844 touch: footer 6..52, PAUSE 12..41, PADS pill 44..69. The attract column centers in the FULL viewport, so the RICH lobby (best line + shop chip + ledger + waiting line + card hint, the true worst-case stack ≈721px) centered to a plate **top of 62** — under the issue's ≥64 bar, the plate corner sitting on the PADS pill. The cold lobby cleared it by luck (post-#12205 column 581px → top 132); the issue's original probe (plate h=831, title t=28) predates #12205 and was stale.
- **The fix — the band reserved as LAW, two scoped arms of the same portrait-phone leg:** (1) the attract wrapper takes `[@media(max-width:480px)_and_(pointer:coarse)_and_(min-height:780px)]:pt-[72px]` (band bottom 69 + 3 clearance) — the centering box becomes the space below the band, so the plate top is ≥72 whenever the column fits under it; the `min-height:780` gate keeps it honest (it only arms where the compressed column ~705 + band fit: 705+72=777 ≤ 780). (2) The shop and ledger chips drop `mt-3`→`mt-1` under `phoneHud` (the game's own portrait flag) — column 721→705, so 360×800 phones fit too (705 < 728 content box under the reserve). Desktop, landscape and the ≤500px tier: untouched.
- **Verified:** rich-lobby probe (seeded valid bank + shop, played a line, `forceSave()`, reloaded, top rung picked): plate **106..811** — top 62→106, 37px of air under the PADS pill, bottom inside 844, `docOverflow` 0, grid 4-up; prediction matched measurement exactly (72 + (772−705)/2 = 106). `grindlobbyfit` **16/16** with the new 390×844 rich-stack leg (seeds the stack, plate top ≥ PADS-pill bottom + 1, inside viewport, title unclipped, grid 4-up; desktop + landscape legs unchanged). `lint:mario/fps/ai` 0 errors · `npm run build` green · criticgate automated evidence (`npm run grindlobbyfit` at `a5e80da`, 19.8s — the check that IS the judgment on this class, #8342).
- **Filed separately, deliberately not fixed here:** **#12227** — the landscape lobby (844×390 touch): column 437px in a 390px viewport, title clipped t=−14, plate buried under the top-band chrome, pre-existing. The reserve's min-height gate was chosen precisely to keep that tier honest; #12227 needs the column to lose ~50–60px, not a band. Open, unclaimed, `squad:grind-city`.

## What is playable now

- **GRIND CITY on portrait phones:** the rich lobby clears the pad-band chrome by law — on any portrait phone ≥780px tall the plate top is ≥72 (measured 106 at 390×844 with the full stack); 360×800 fits after the chip compression. Same game, same lobby content, one less collision. https://jalfern.com/retrogames/grind-city

## Next queued game

- Ladder for the next fire: `node scripts/idle-kick.mjs --lane b` at fire time. The grind-city shelf: **#12227 (landscape lobby fit)** is open and unclaimed — the natural next item for a grind-city lane (the probe + fix bar are in the issue). **#12224 (INKLET portrait gap)** is open and unclaimed (filed this session, measured: the diorama is a band, half the screen blank paper). Inklet's polish pass #12119 and GravelYard's #12094 are open (lane:qa) — no duplicate passes filed.

## Fold-ins (read at wrap — nothing evaporates)

- **From lane c's wrap** (parked report, 16:04Z — `statepark read` at my wrap answered the same report, nothing newer): gapclosurecheck's stale tolerated entry (RallyCoDriver #11980 — the round-3 landscape bullet matches no decline law; the drain belongs to the next PR touching that README; #11980 stays OPEN for the LAKE first-corner item). **#8505 confirmed live:** `FORGE_SCOUT` is unset in a warden-kicked fire, so #8464's scout-claim exemption never fires for kicked sessions. #9065 (GRIND CITY polish, waiting-jon, lane:qa) open — no duplicate filed.
- **From lane d's pass-429 (via lane c):** PICK RUSH's over-card bank bullet (#11943) was carried unowned — **now CLOSED/shipped** (gh-verified at this wrap); the carry is moot. #11607 still open (below).
- **From lane a's wrap (on main):** #12100 TALK ME DOWN stays OPEN (lane:qa) for its fresh-critique pass — building released at their wrap, claimable.
- This session: #12206 shipped, closed, `shipped`. #12224 + #12227 filed, open, unclaimed. No `building` label left by me.

## Open questions (links only — #605)

- #11607 — GRIND CITY viaduct recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). Never wait on it; the sweep takes the default. No new questions filed this session.

## Wrap facts

- DEPTH: lane=b work=#12206 peak=82203 compactions=3
- A game merged this session → STATE.md committed via `node scripts/statewrap.mjs --slot b` (branch `state/b-wrap`, the wrap PR follows the #12202/#12225 pattern); parked first with `node scripts/statepark.mjs park b`. The wrap ran entirely in the lane worktree; the main checkout stayed clean and detached at origin/main throughout.
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: started on 5178 from the lane worktree for the repro, probe and gate runs; stopped with `scripts/devstop.sh` at wrap (never a pattern kill).
- Worktree `retrogames-forge-gc-padband`: branch `forge/gc-padband` deleted after the merge; the worktree itself stays (clean, detached at origin/main) for the next fire. The main checkout was never touched — detached at origin/main throughout.
# STATE — forge lane c (M5 Studio 1), session 2026-12-28, 3h box

## Shipped this session (one claim, one ship — merged + live)

- **INKLET portrait margin: #12224 / PR #12226 → 37ef428 (merged ~18:18Z), issue CLOSED, label `shipped`.** Ladder route: squadgate ALLOW (grind-city shelf low, #8295 wait passed, no hat); upper rungs empty at fire time (no steer//priority, no red-main, no player feedback, no open `bug`); #12224 was the only `game-queue` item — the never-dry POLISH stage the picker filed (`KICK INKLET 0 weak`, score 2, weakest on the shelf).
- **What shipped (game code, `src/games/Inklet/index.jsx`):** on `(orientation: portrait) and (max-width: 640px)` the play screen reclaims the ~556px of cream margin the diorama band floated in — two DOM furniture strips anchored to the stage wrapper (`bottom-full` / `top-full`, so they move with the band on every viewport): top = page plate + stars, ink meter + INK count, toast; bottom = hint line + a RESET slip (the one verb the compact pad lacks; GO/UNDO already ride the onePad holder). `drawHud` hands over to `writeFurniture` — change-cached, node-identity-aware writes; the strips unmount outside play. Desktop/tablet/landscape byte-identical; interstitials stay canvas (34px backing reads at ~14px on screen).
- **The two claims the gap carried, tested not inherited:** RotateHint DOES fire on this route in portrait (`html[data-rotate-hint]="1"`, card centered; the README bullet predated the card), and "the band is app-level chrome the game cannot reclaim" was FALSE — INKLET declares `footer: 'none'` and the margin is the game's own root div. Both verified at 390×844 before building; the check now pins the hint claim.
- **New advisory check `npm run inkletportraitcheck` (18/0, parked in MANUAL_CHECKS as a browser gate per #6173 (ci.yml's smoke job hardcodes its browser steps — a scope-smoke entry only rides the nightly, and rule 5a demands one observed CI pass before a new nightly gate merges; promotion is the follow-up)):** phone leg — hint fires, strips clear the pills and the pad chip, plate/ink/hint read, the meter tracks a drawn stroke (INK 400→26, fill 239→16px), the RESET slip re-inks the page; desktop leg — no strips, canvas HUD untouched. Proven able to fail: breaking the `drawHud` handover reddens six assertions. Clearance verified at 375×667 / 414×896 / 360×740 too. CI-Chrome calibration: pending one observed run before promotion to the nightly browser tier.
- ciscope's drift detector caught the unwired alias at PR time (the fix: `scripts/checks.mjs` smoke entry) — the #1575 law working as designed.

## What is playable now

- **INKLET on a portrait phone reads as a full page:** legible HUD furniture above and below the diorama band, a RESET slip on the page instead of a pause-menu detour. Live on prod after the Vercel deploy.

## Next queued game

- Picker's answer at next fire is law. Shelf carried: #12206 (lane d, phone lobby top band), #11167 (parked, Jon's level freeze, lane c holds), Inklet's QA polish pass #12119 open (lane:qa — no builder duplicate filed). Next never-dry pick after this: whatever `idle-kick` answers at fire time.

## Fold-ins (read at wrap — nothing evaporates)

- Carried, unowned: PICK RUSH over-card bank bullet (#11943); RallyCoDriver #11980 stale gapclosure tolerated entry (drain belongs to the next PR touching that README — re-mark to `CLOSED (#11980)` form, delete the entry).
- #9065 (GRIND CITY polish, waiting-jon) open — no duplicate pass filed. #11607 (GRIND CITY viaduct-recording jonq) AWAITING, default A, deadline 2026-12-28T20:41Z — never wait on it; the sweep takes the default.
- Lane a's parked report read at this wrap (17:17Z): nothing newer to fold — #12077 closed by its merge, no routing duties for c, #11607 standing.
- The combined single-paren media form `(min-height:501px and max-height:900px)` matches NOTHING in Chrome — the two-paren form is the law (lane b's #12205 trap; this session's `COMPACT_MQ` is a single query, no combined parens).

## Open questions (links only — #605)

- #11607 — GRIND CITY recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). No new questions filed this session.

## Wrap facts

- DEPTH: lane=c work=#12224 peak=185448 compactions=0
- Game merged this session → STATE.md committed to main via `node scripts/statewrap.mjs --slot c`, then the worktree cleaned up.
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: started from the worktree on :5181 for the check runs; stopped with `scripts/devstop.sh 5181` at session end (log in scratch).
- Reference screenshots stayed private (scratch only; nothing committed, nothing attached to issues/PRs).

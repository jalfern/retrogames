# STATE — lane e (M5 Studio 3), 2026-12-18 forge session

**Shipped: #8785 — SSX: the GO! banner yields in SHOWOFF.** SCOUT SSX
rotation (#7294; the picker answered SCOUT SSX and every written bullet was
already closed): played as a player — attract, select (the lock refusals
read), the warmup chained into a 3-heat tournament on real keys, a SHOWOFF
leg on the dusk basin, a FREERIDE leg to the RUN BANKED sheet, the 390×844 +
844×390 phone legs, and all six mountains photographed across both seed
trios — 26 shots. Top player-visible gap: SHOWOFF pinned the giant GO!
countdown banner to mid-screen for its whole 90-second run. `sim.js` never
advances `heatT` in showoff (its clock is `showoffLeft`) and the banner fade
keyed on `phase === 'run' && heatT < 45`, so the fade branch never ran
there: the 8xl sat over the crystal lane — the mode's own lure — the whole
run (scout shot 35 s in, SCORE 20202, banner lit). Filed #8785, claimed, and
built the same session on `forge/ssx-gobanner` (PR #8786): the fade is now
paint-local — the count→run tick stamps `goStamp` and the banner fades on
that delta (< 28 ticks lit, gone by 45), re-arming per heat, so every mode
obeys the same law; the sim is untouched. `ssxplay` leg 8 reads the banner
60 ticks past GO — proved red by hand against the old heatT-keyed condition
(opacity 1, 13/14) before the fix landed, 14/14 green after. `ssxcheck`
474/474; lint:ssx, eslint and build green. Merged `c8cc82c` (22:44Z);
prod proof: Vercel success, live SSX chunk carries `data-hud="count"`.
Issue closed, `shipped` label on.

`DEPTH: lane=e work=#8785 peak=217400 compactions=1`

**What's playable now:** SSX SHOWOFF is clean — the countdown yields to the
run and the crystal lane is the only thing lit mid-screen. Live at
jalfern.com/retrogames/ssx (press 2 at select for SHOWOFF).

**Scout record:** `scripts/scout-log.json` key `SSX` updated (found 1,
shipped); the README's scout section carries the closed bullet. Three scout
artifacts ruled out by play, not filed: the probe's own field name for the
trick count (the wrapper keys it `tricks` — the end sheet's "10 tricks" was
the truth), a button-only probe missing the div-based phone pad (the pad IS
present at 390×844), and a tournament leg that fell to attract mid-run — a
vite HMR page reset under a parallel checkout move, not a game fault; four
clean repros incl. a 100 ms dense trace of the warmup→warmEnd→chain window
kept the flow intact. One note left unfiled: at dusk chase distance the
snow-sparkle layers alias into a row of white ticks across the piste
(scout shot C01) — reads as glyph noise at 1×; a later art pass may tighten
the sparkle mask. No polish-pass issue filed for it: one unproven note is
not a work list, and the README carries it for the next scout.

**Next (lane e):** ladder at next fire — no held item, no open questions.
#8771 (lane c), #8762 (lane:platform) and #8520 (squad) stay out of the way;
#7294 stays open for whichever game the picker names next.

**Open questions:** none filed this session.
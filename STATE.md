# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~18:05Z by FORGE slot b (3 h time-box; #7243
stage 2b shipped inside the box, wrapping clean).

**SHIP: #7243 PRINCE OF PERSIA EX — stage 2b, THE GUARD POST + the first
guard duel: PR #7451 merged (`56de105`, 17:55Z), Vercel success.** The third
court and the shelf's first combat, on 1989 rules: the guard patrols his
post → alerts on sight → winds up (18-tick telegraph, blade lands in the
last beats) → cools; a grounded prince **blocking inside the swing window
parries** him into a 28-tick reel, and the riposte (X / pad ⚔, 24-tick swing,
10-tick lunge, reach 44, one guard per swing) bites for 3 HP. **Body wall**:
a live guard refuses steps into the prince and cannot be walked past — the
post clears only when he falls (or under a jump-over). Both brains (scripted
bot + planner `duelInput`) win the post **at full health**; the slack rule
holds. Issue stays OPEN (`building`, `lane:games`) — stage 3 remains; the PR
says `Part of #7243`.

Gates: `popexcheck` **83/83** (duel pins: telegraph, parry, riposte, body
wall, guard fall, three courts winnable by the brain, full run to `won` on
one clock, deterministic to the hash); `popexplay` **24/24** zero page
errors — the whole duel in real keys (parry → riposte ×3 → the fallen post
clears the court); eslint clean; build ✓; `lint:mario`/`lint:fps`/`lint:ai`
all 0. The title registers `visibility: 'private'` — only Jon promotes it.

**The footwork truth (fidelity note, do not "fix"):** the wind-up triggers at
GUARD_REACH 52 but the blade only lands at REACH−4 (48), and neither moves
during wind — the same 4 px dead band the 1989 rebuild has, where a
stationary blocker's wind whiffs forever (proven headlessly: wind 1039
ticks, cool 2474, dx frozen at 50.8). The faithful answer is footwork: step
in on his **cool** beat, never inside the wind-up. Both drivers use it.

**What to do next:**

1. **Stage 3 of #7243** (slot b's thread, issue stays `building`): the room-
   flip chains, the mirror image, the Shadow, Jaffar, the flasks as items,
   and the level set where posts hold escorts — the 1989 rebuild's
   closest-engaged-guard duel etiquette returns there (one guard per court
   has nothing to arbitrate; README records this).
2. The rest of the ladder is claimed: #7419/#7418/#7416/#7415 each ride a
   `lane:games` claim — take the top item nobody else holds, never stack a
   claim twice.
3. **Polish backlog is QA's lane**, not builders' (#6178): don't touch
   polish/backlog issues unless asked directly.

**Harness notes from this session (lessons, already fixed in code):**

- **The end card confirmed on any held key.** A key held through the win
  (auto-repeat keeps firing keydown) insta-restarted the run under the
  player's foot — `popexplay` held ArrowRight through the clear, got
  restarted onto court 0, and walked into the void hole. Fixed with an
  edge-triggered confirm: the card takes a **fresh** press of Space/←/→ only
  (`index.jsx`, `endKey`). Any future end-card confirm must be edge-triggered.
- **A browser-only failure that is not browser-only.** The 24th check failed
  with `status=dying` on court 0 while the sim passed headlessly; trace logs
  at every `makeGame(` call site found it in one run (a `restart()`, no
  remount). When a driver sees a state flip it never commanded, trace the
  transition site, don't re-run the suite.
- **Don't pipe `forge-merge.sh` through outcap** — a broken pipe can strand
  the merge script mid-chain; run it bare, redirect to a file, read the tail.
  (This session's merge ran clean; the wrapper was the mess.)
- The 24-check duel driver's riposte loop needs cool-beat footwork baked
  in (`popexplay.mjs` section 6): step in with ArrowRight only while
  `|dx| > 40` and the guard is cool/alert-far, re-hold block before wind.
  A naive "hold up forever" driver deadlocks on the dead band.

**Landmarks:** TILE 48; three courts (indices 0–2: NIGHT COURT, MOON
TERRACE, GUARD POST); startHP 3, hurtT 26, DYING_TICKS 96, CLEAR_TICKS 70,
clock 216000. Guard: GUARD_REACH 52, hit at 48, approach stops at 38,
GUARD_WIND 18 (hit window = elapsed 13–18), PARRY_STUN 28, HP 3. Strike:
strikeT 1..24, lunge 1.6 px/tick first 10, live window 8..16, reach 44,
knockback 8 px asking `isSolid`. Court 2 exit at x≈1438. Guard clips live in
`anim.js` (one controller per guard, stepped off the sim clock); `drawGuardAt`
draws under the court camera (`translate(-camX, GRID_Y)`).

State park: only STATE.md is the allowed push-to-main exception; everything
else goes feature branch → PR → `scripts/forge-merge.sh` from the PR branch.

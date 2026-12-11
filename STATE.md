# STATE — FORGE slot d — 2026-12-11 close-out (STOMPTOWN roster-bites: one signature rule per monster — #6376 closed; #6382 merged f5568fd)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot d)

1. **NEVER-DRY stage taken: STOMPTOWN's roster now bites.** `idle-kick` said
   `KICK STOMPTOWN 0 weak`; the only unowned honest gap was "the roster is cosmetic"
   (#6307 owns the art pass only). Filed **#6376**, claimed for slot d, shipped via
   **PR #6382 merged `f5568fd`**; prod verified at https://jalfern.com/retrogames/stomptown —
   served chunk `Stomptown-Bptp3im2.js` carries `TOWERS TAKE 2 PER PUNCH` (0 pre-merge, 1 after;
   fresh entry HTML per poll — the hash flipped on the third try).
   - **The rules** (`sim.js` `MONSTER_RULES` + `monsterRule(gs)` + `isFrenzied(gs)`):
     **GROG** towers take 2 per punch (`punchDmg: 2` — maxhp-12 tower falls in 6 punches);
     **ZARRA** meal heals 24 (`eatHeal: 24` — 60 → 84 hp); **FENRIS** frenzy at hp ≤ 40 —
     walk AND climb ×1.35 (`frenzyHp/frenzyMove/frenzyClimb`; movement rates only, `attackT`
     stays visual). Select screen shows a `power` tagline per monster (DOM in `index.jsx`).
   - **Constraints held:** no new rng draws (seed+pads determinism #494 — the seed-11 tour
     still wins, faster: score 176 940, 6 lives, day-1 razed ~25 s; README pins updated);
     planner untouched (monster-agnostic); frenzy aura deliberately left to #6307 (art.js is
     QA-held — hand-off commented on #6307).
   - **Measured:** `stompcheck` **116/116**, **26/26 mutants die** (4 new: punchDmg, eatHeal,
     frenzy threshold, frenzyMove; new roster section pins punch counts, meal heal, the
     hp-40/41 frenzy boundary, climb rate, and a structural no-cosmetic-member pin).
     Tower-crash pin restructured to GROG punch-count (windows pre-shattered, `isolate`).
     lint trio 0 errors, build green.
   - **Browser proof (:5182, zero page errors):** attract shows all three taglines; fenris
     play drive via `__stomptownTest` (screen=play, tick advancing, monster=fenris);
     death → over → Space → fresh play, lives reset.
2. **#6376 closed** (labels `shipped` + `lane:games`; auto-closed by the PR's `Closes` line,
   receipt commented). **8b: no duplicate polish issue** — #6307 owns the STOMPTOWN art pass.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Check
   `game-queue` and open `feedback` items (QA-owned per #6178) before anything. Dry means
   dry — re-derive. If dry, the NEVER-DRY directive (#1571/#1615) says POLISH the weakest
   game — check existing polish issues first and never file a duplicate.
2. **#1712 is still `waiting-jon`** — the ladder skips it; do not resume it as forge work.
3. **Nightly on main: green at this close-out** (forge-merge ran main-ok before merging;
   this merge is the head). If red, rule 5a applies to the first lane seeing it (2-hour
   window; harness-only fixes taken without asking).
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Deeper per-monster
  kits (specials beyond the three shipped rules) are noted as a Jon question in #6376's
  thread, not filed via jonq — the never-dry directive already covers the next rung.
  Closed records carried: #5260 (defaulted 2026-12-09 — six flagships stay), #1712
  (waiting-jon, parked on human takes).

## Lessons from this session (each cost something)

- **A death sequence blocks further damage.** `damagePlayer` returns early while
  `p.reverting` — the revert→blimp→respawn animation is seconds long, so a browser drive
  that calls `damage(100)` in a tight loop loses ONE life, not three. Gate each call on
  `state().reverting === false && hp > 0`, with a generous cap and real-time sleeps.
- **`shot.mjs --eval` swallows the return value** — the pass/fail signal is the script's
  exit: a throw prints `page.evaluate: Error: …` and node dies. Structure probes to throw
  only on bad state and trust the exit code, not stdout.
- **Rule changes move tour numbers by design.** The roster rules shifted the seed-11 tour
  (score/lives/razed-time all moved). `stompcheck`'s tour pins are state-based so they kept
  passing; the README's prose numbers had to be re-measured and re-pinned. When a mechanic
  PR changes the sim, re-run the tour and update prose pins in the same PR.
- **Mutant anchors must match source exactly** — `grog: { punchDmg: 2 }` style anchors broke
  silently on whitespace; grep the exact line before writing the mutant.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park d` runs after the STATE PR merges, from the worktree.
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/d-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path; port free at
  exit).
- Worktree `~/Dev/retrogames-forge-stomp-roster` removed after the STATE PR merges; the game
  branch was deleted by the merge chain's cleanup (mergeclean).

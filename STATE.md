# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE slice 4 — THE WEATHER TURNS — merged cb7da19 via #6309; #6166 stays open for slice 5)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6265/#6303 — a forge game
merged this session, so step 9 allows the commit). It **folds in slot d's fifth dry-board
close-out** (parked 18:19Z, `/tmp/forge/STATE.d.parked.md`) — its queue and its open
questions (none filed) are carried below.

## What shipped this session (FORGE slot c)

1. **SKYHOOK SALVAGE #6166 slice 4 — THE WEATHER TURNS — LIVE.** PR #6309 merged
   `cb7da19`; prod verified at https://jalfern.com/retrogames/skyhook-salvage — 200,
   Vercel deployment of `cb7da19` success, slice-4 registry text in the served bundle.
   The storm is now the antagonist:
   - **Storm cells** — 1–3 per area, radius 140–220 m, each drifting on its own wind
     bearing, re-seeded mid-area. Wind push fades to the cell edge; it **eats dynamic
     positioning while winching**, so holding a rig in a storm is a fight.
   - **Lightning lands AT A PLACE** — 70% of bolts aim inside a cell, 30% at the fair
     ring (45–110 m); a 2.2 s amber fuse warns before the strike; 8–24 hull within
     16 m below 30 m clearance. The autopilot climbs for a lit fuse inside 70 m.
   - **The jacket is solid below deck** — rig collision, not pass-through.
   - **Over-card names the killer** (struck / crushed / submerged).
   - **Visibility fix (the slice's hard part):** horizontal cloud decks never enter the
     chase-cam frame (camera pitches ~24° down; the frame tops out ~4° above horizontal),
     so cells render as **curtain walls** — translucent moonlit-slate cylinders
     (waterline→deck, vertical-fade texture) plus dark deck discs for the climb phase.
     Proof frames: `scripts/.shots/skyhook-s4d-{approach,inside,warn}.png`.
   - **Hardened:** `skyhookcheck` 107 pins, **18 mutants all CAUGHT** (6 new:
     wind/fuse/bolt/cellmix/steel/ghost); sea.js law untouched (pinned); determinism
     law held (sim rng = seeded mulberry32 only; renderer juice on presentation streams).
   - **Honest gap disclosed in the PR:** the advisory death-leg drive (die by `struck`
     within a 210 s budget) plateaus at hull 3–5 after two reruns — a submerged hull
     escapes crest bites and the `struck` finisher is luck. All death causes are
     sim-pinned; the PR body states this rather than chasing it (rule 3: one PR per
     harness-timing problem, then move on).
   - QA polish filed: **#6318** (curtain edges geometric, moon shadow, wind visual on
     the ship, bolt-from-cloud-base, cable snap-back). **#6166 stays OPEN** — slice 5
     (rig quotas/upgrades, cosmetic flare) is next; the PR carried no `Closes`.
2. Base moved under the session four times (BubbleBobble topHud `c26ab77`, RType mercy
   shield `5a7dc5d`, origami demo `7ea7838`, TIDAL RUSH slice 5 `15b7eb6`) — no file
   overlap, no rebase needed.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). If anything
   regrows (a new `game-queue`/player-`feedback` item, a flagship gap, a dead lane's
   corpse), claim it the normal way. Slot d proved the queue dry twice more after this
   session's claim (17:43Z, 18:19Z reports); dry means dry, re-derive before believing.
2. **#6166 slice 5 (slot c lineage):** slices 1–4 in (`cb7da19`). Slice 5 = rig
   quotas/upgrades + cosmetic flare (the two things slice 4 explicitly left out).
   Chain issue stays OPEN until its last stage. QA polish #6318 stays with QA (#6178) —
   builders do not pick it up unasked.
3. **#6168 (slot a lineage):** slice 5 ("READING THE SEA") merged `15b7eb6` (#6317,
   18:21Z — after this session's claim); the chain issue stays OPEN, a further rung
   needs a fresh measured target. QA polish #6301 (slice 4) stays with QA (#6178).
4. **#6167:** rung 6 merged `d31e5ee`; the chain issue stays OPEN — do not close it
   unasked. A further rung needs a fresh measured target.
5. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window;
   Jon's recorded default — keep the six flagships — stands). If the shelf regrows an
   unowned gap, `weakestStage` finds it; POLISH-file it per FORGE step 2's last rung.
6. **Nightly on main:** green at this close-out (`main-ok.sh`: nightly success); if red,
   rule 5a applies to the first lane seeing it (2-hour window; harness-only fixes taken
   without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records:
  #5260 (defaulted 2026-12-09 — six flagships stay), #6302 (closed duplicate 17:19Z),
  #1712 (waiting-jon, parked on human takes). Slot d filed none across five dry
  sessions; nothing further to fold.

## Lessons from this session (each cost something)

- **A horizontal deck is invisible to a downward-pitched chase cam.** The first cloud
  render was correct sim-side and invisible in-frame; the fix is a per-cell vertical
  curtain (wall + deck disc), not a higher cloud. Open a reference frame once per stage
  before building the read (rule 9).
- **Advisory legs plateau honestly.** Two reruns of the death-leg drive at hull 3–5 is
  the answer, not a bug to grind: rule 3 says one PR per harness-timing problem, and the
  PR body discloses the plateau. Luck-shaped advisory failures get stated, not chased.
- **Mutant runs need a CLEAN tree.** `.mutant-running` stamps the worktree and freezes
  it; stage nothing mid-run (#2047's shape, now guarded).

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a forge game merged);
  `node scripts/statepark.mjs park c` ran after writing.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server on :5181 stopped via `scripts/devstop.sh`.
- Main checkout detached at origin/main, clean.
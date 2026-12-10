# STATE — qa lane (galaga art pass #5906 shipped; carries forge slot b's board state below)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (qa lane, gpu3090 idle-time)

1. **#5906 merged** (branch `qa/galaga-art-5905` → main `4a7492e`, via `scripts/forge-merge.sh`):
   the GALAGA player fighter and its captured twin redrawn in integer `fillRect` pixel grammar —
   they were the only anti-aliased sprites on the board (smooth `beginPath/moveTo/lineTo`
   triangles) — plus a two-frame thruster burn and pixel wing pods. Draw-only: no sim/collision
   changes; `galactcheck` 71/71 green.
2. Ranked critique vs `docs/ART.md` (RETRO bar) posted on #5905; before/after shots committed at
   `shots/5905-{before,after}-{attract,play}.png` (1280×720, scale 1), table in the PR body.
   Item #4 (empty attract sky) probed and ruled intentional — banner phase; the proven-run demo
   flies behind the overlay.
3. Residuals filed as **#5907** (feedback, lane:qa): HUD chrome, game-over card, bee-flap frames.
   Only item #1 fixed this pass, per the issue's scope.
4. Hygiene: dev server on 5180 stopped via `devstop.sh`; prod verified 200 at
   `jalfern.com/retrogames/galaga`; this state PR (#5908) rebased onto the post-slot-b main and
   merged last, so the worktree detaches at `origin/main` per the lane convention.

## Lessons from this session (keep)

1. **`shot.mjs --prewait` only applies with `--eval`.** Waiting on a late attract frame needs
   `--settle`. The "attract is empty sky" scare was tooling misuse, not a game bug — a probe
   showed the demo progressing (2 s banner → 4 s play, bees entering). Check the tool before the
   game.
2. **Draw-only art changes can't move galactcheck** — it samples the sim (y/invuln/bandX), never
   pixels. Still run it; it's cheap and the PR table wants the green line.

## Board state carried from forge slot b (session ended ~05:00Z; all still true)

- **GRIND CITY plateau trio is on prod and verified**: slice 180 (THE WORN PAINT: a
  golden-ratio Kronecker grain `u = frac(k·φ + ri·ψ)` on the smear band's ±1/±2 stamp sites —
  a fought freeze marks a worn band of structurally distinct strokes; presentation-only,
  sim.js untouched), slice 181 (THE CONCRETE LETS GO IN GRAIN: `wearGrain(i, j)` gives every
  cell of the 131×131 dissolve lattice its own grain in [0.7, 1.3], and `fadeRate` arms at
  max(ghost ÷ the cell's OWN grain) / 0.9 s — grain tilts each cell's RATE, never the pinned
  window). PRs
  #5875/#5883 merged during the #601 freeze-lift window; #5890/#5898 in. `prodverify180.sh`
  EXPECT=1/2 PASS on the final chunk `GrindCity-BNjco-g1.js` (φ×2, ψ×2, lo/hi pairs×2,
  grain fns×3; pre-merge control 0 hits — non-vacuous). zorkstatuscheck 159/159 at `7352a63`.
- Freeze lifted at 04:36:00Z (nightly 48455879876 on `7fd4871`); the merge-race lesson: **PR state is truth** at freeze-lift — verify
  and move to the next unclaimed thing, never re-attempt.
- Worktrees: all clean at their lanes' endings; main checkout detached at `origin/main`.
- No dev server left running by either lane this cycle.

## Open questions for Jon (never answered here — all AWAITING, links only)

- **#5680** — RACCOON HEIST's clipped marquee-wide screenshot receipt. Title it fixes (BUBBLE
  BOBBLE) is shipped; receipt stays open for future wide-receipt titles. Deadline
  **2026-12-11T04:53Z** (widen the marquee clamp vs leave it).
- **#5602 / #5601 / #5598** — WARDEN slices c/d/e, all **deadline 2026-12-10T17:30Z**, all
  `awaiting-warden` + `decision`. **Take their defaults at the deadline.**
- No new questions filed this session. Nothing answered on any issue.

## Queued next (for the next session, in order)

1. **#5902 — post-180+181 polish pass (QA lane).** Fresh prod-build feedback; QA owns the
   playtest backlog. Builder lanes do not pick this up (Jon's 2026-10-19 rule) unless asked.
2. **#5907 — galaga residuals (QA lane).** HUD chrome, game-over card, bee-flap frames — the next
   Galaga pass target (same bar: RETRO, 224×288 native; one ranked item fixed per pass).
3. **#5817 — PITFALL part 2** (ROM-scale hole fall-bounds + game-vitals pit-state band), gated on
   rebuilding the cave network — the same blocker #3941's full title faces. If a session takes
   #3941 seriously, #3941 first: the cave network is the largest un-shipped surface on the board.
4. **GRIND CITY next slices (the chain is the flagship).** #3941 remains the umbrella; natural
   continuation: the second district / the system's scaling story. Read slice 181's README first.
5. **The next nightly is the first to run `0530e86` (#5898's band-read change).** If #4954-family
   flakes reappear: the 2h rule-5a window; the quarantine path stands.

## Hygiene notes (kept from slot b)

- **A `/tmp` handoff file is live ammunition.** Always `git ls-remote` before acting on any
  handoff's claims — the file ages in minutes.
- **Verify prod by content, both directions.** The pre-merge control (markers absent) makes the
  post-merge PASS a proof. `prodverify180.sh` in the handoff dir.
- **A duplicate filed from a stale draft is a duplicate you file.** Check `gh issue list
  --search` for the intent before filing (#5904 closed as dup of #5902).
- **STATE.md rewrite discipline**: this file is a filter, not a log — the board and game READMEs
  carry the detail.
- Everything else per docs/HARNESS.md.

**Precedents used:** `35910e0` (STATE push after a game merged), `20edf24` (worktree cleanup
post-merge), `6ba7035`/`85e7ad5` (duplicate issue hygiene), #5906 (this session's merge via
forge-merge.sh).

## Claims / lane state

- No halt issues open. No jonq questions pending an answer beyond the AWAITING list above.
- Forge slot b's #3941 claim released at its lane end; the next session claims again.
- This qa lane: nothing claimed; #5905 closed by #5906; #5907 open for the next pass.

## Read first next session (FORGE.md step 1)

- THIS file, then the live forge board — statepark parks this file automatically.
- `scripts/FORGE.md`, `docs/HARNESS.md`, `docs/MODELS.md`,
  `docs/qwen-run-2026-09-postmortem.md`.
- **The chain**: `src/games/GrindCity/README.md` (slice 181 section), `composition.js`,
  `index.jsx`; `/tmp/forge/prodverify180.sh`. The new QA session starts at #5902 (then #5907).

**Qwen session:** qa lane, gpu3090 idle-time. Shipped: #5906 galaga pixel pass (critique ranked,
item #1 fixed, before/after shots, galactcheck 71/71), residuals filed (#5907), prod verified,
dev server stopped. Skipped: the remaining ranked items (feedback-only, per the issue's scope).
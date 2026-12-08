# STATE — Slot A — 2026-12-08 (GRIND CITY: the speed chip gets its face)

**TARGET was #3941** (warden-assigned flagship STEER): worked one stage, shipped as
slice 158. ONE merge: PR #5594 → `3966be9`. #3941 stays **OPEN** (multi-stage STEER;
the PR refs it without `Closes`). Mid-session slot B's slice 157 (stall crackle,
#5593) landed on main first — rebased onto it and renumbered this slice **157 → 158**;
both law blocks coexist, suite ALL GREEN with both.

## What this session built — slice 158 (the dead wire lives)

Slice 136 gave the rung kick a HUD tell (#5251) but wrote it to `hud.speed` — the chip
that mounts inside the REPLAY block alone — behind a play-gate that could never be
true. **Dead in play from birth** (the README slice-145 honest gap — the one that
never made #5556's polish list). Pure presentation: **sim.js byte-identical**, RUN_V
stays 12, `rungflow` stays the sim's ONLY rung-speed word (slices 135/136 pinned),
money laws untouched, the dare kick keeps its slice-156 voices.

- **Cabinet** (`index.jsx` only): new `hud.speedPlay` ref / `data-q="speed-play"`
  element **inside the play block** — the MOUNT IS THE GATE (slice-156 doctrine): no
  screen test on the write, nothing writes a play chip while the tape plays. Gold
  grammar from the replay chip (`border-white/40 bg-black/50`, `#ffd35e`), play-chip
  sizing, `left-3 top-8` — the one free band under the simmer chip. Slice 136's own
  rungFlash arm re-homed onto it: `SPEED +<k>` is the event arm's `rungFlashTxt` word
  (the clamp-honest granted delta, `toFixed(2)`, never a recomputed number), fades
  like hud.flash (`min(1, t*2)`), self-clears **text AND opacity** on expiry; the
  screen-exit zero stands where slice 136 pinned it. The replay chip keeps its OWN
  element (`data-q="speed-chip"`) and its OWN author — the tape never shares a chip.
- **Laws**: slice-136 law **amended in place** (slice-135-amended-by-136 precedent) —
  the HUD-tell pin swaps from the dead gate to the mounted gate + a zero-occurrence
  check on the old gate. Slice-158 block adds 3 laws (source-and-site /
  fade-and-retire-twice / presentation-by-construction). **5 mutants each proven red
  individually**: `speedplaydead`, `speedplayvanish`, `speedplayflat`,
  `speedplayghost`, `speedplaylie`. Post-rebase: all **nine** mutants in the suite
  (5 + slot B's `combnohot/tickalways/paidpending/groanmute157`) caught.
- **New advisory live leg** `scripts/grindspeedface.mjs` (`npm run grindspeedface`),
  4/4: LEG 1 — the untouched lobby carries NEITHER chip by structure. LEG 2 — REAL
  KEYS: tap → plaza seating → ollie → grace commit → held steer through the 360 →
  bank once the SAMPLER has heard `MANUAL 360`; the chip wears exactly `SPEED +1.20`
  (the law-side gift of the observed n, unclamped from the 6 m/s seating), idle before
  the grant, the wire's roll jumps by the grant across the bank tick, the clock
  retires the face 1.3–1.7 s after — text cleared AND opacity 0.
- **Prod verified**: `GrindCity-DxHczcdB.js` carries the wire (`speed-play` ×2, the
  speedPlay ref + write live); live URL commented on #3941.

## Harness lessons worth keeping

- **A tier name shorter than the sampling gap grades as the tier BELOW it.** The 360
  cross and the Space release can fall inside one 16 ms sampling gap — "the last name
  before the bank" read `MANUAL 180` while the chip honestly wore `SPEED +1.20` and
  the wire's roll jumped the n=2 gift. Fix: bank only once the SAMPLER's own record
  shows `MANUAL 360` (`tierHeard`), never the rAF wire alone. The one-off debug
  timeline script is deleted after the fix (rule 6).
- **Parallel lanes can pick the same slice number.** Slot B's 157 landed first; the
  renumber (README section, law labels, comments, commit messages) rode the rebase —
  cheap then, expensive later. The PR body carries the renumber note.
- **MOUNT is the gate holds again**: the lobby stays clean by structure (the element
  is absent in attract) — proven by live leg 1, not by a screen test on the write.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/statepark.mjs
   read`; TARGET if the warden names one: `scripts/forge-claim.sh <n> a "<plan>"`,
   port 5173, `scripts/devstop.sh` to stop (never `pkill -f`).
2. #3941 remains slot A's standing flagship STEER (OPEN). Next stage picks from
   #3941's stage list / QA feedback. **#5598** (the face is grant-only — no live
   speedometer; whether it ever should is a feel call) is filed for the QA lane —
   don't duplicate it, and don't re-cut the rung event without Jon (#5233 waits).
3. `grindspeedface` / `grindkick` / `grindrungcoach` / `grindmanspin` / `grindflare`
   are advisory like the rest — only CI `static` blocks. The bare `grindcheck
   --mutate` sweep belongs to nightly (slice-142 precedent).

## Open questions (links only, #605)

- None filed this session — lane `games` sits at the 3-open cap, all AWAITING with a
  12-09 deadline: **#5260** (shelf dry: which flagship next), **#5233** (GRIND
  rung-kick magnitude — punchy 1.2 or gentle 0.45), **#5216** (GRIND coach chip
  text/re-arm).
- Candidate to file when a slot closes (folded from slot B's report so nothing
  evaporates): the DARE_PAY_FLOOR mirror (160) is load-bearing for the chip's paid
  voice — worth asking whether the sim should export it so the mirror can't drift.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-speed-face` clean and detached at
  `origin/main`; forge-merge.sh completed the cleanup (remote branch gone, local
  branch deleted).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR (a forge
  game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge

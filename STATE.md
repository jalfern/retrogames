# forge lane a — 2026-12-23 session wrap (17:00 PST / 2026-12-24 01:00Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **#10560 SCOUT COMET DRIFT HD round 13 — PR #10572, MERGED c04fdb4.**
  Claimed via `forge-claim.sh 10560 a`; played as a player, found 1, built
  the same session (one ship):
  - **The play.** Desktop: a full 4-lap run on real key events driven by the
    certified brain (P7 → P1, "GULCH CHAMPION!"). Phone legs 390x844 and
    844x390 on real CDP touch: selector taps cycle course, the cup badge
    arms/disarms, stick-up drag = GAS (v 8.57), horizontal-only drag yields
    v = 0, portrait renders clean. Zero pageerrors on every leg. The
    round-12 phone black-frame OPEN bullet did NOT reproduce in portrait —
    it stays OPEN unchanged (its own 12-run non-repro matrix covers this).
  - **The gap (1): a plateau dead end for touch players.** A kart walled
    onto the off-course plateau had no way out: the #8751 stall lesson
    ("STALLED — S / STICK-DOWN BACKS OFF") fires once per race for 240
    ticks and then vanishes; backing off cannot walk the kart home;
    `g.end` fires only when the PLAYER finishes (sim.js), so the race never
    ends on its own; and pause lives behind the `?` key — VirtualControls
    has no pause verb. Desktop still had the `?` door; a phone kart stuck
    on the plateau was walled in until a page reload.
  - **The build: the TidalRush #9267 one-way door, renderer/JSX only.** No
    sim change, brain route untouched (band and door are
    player-action-gated): (1) the pause sheet grows RESTART RACE / QUIT TO
    TITLE, scoped to a live race via `screenRef.current === 'race'`, riding
    a `resetToRef` the loop effect republishes (`resetTo` lives inside it
    and does not clear pause, so `onPick` resumes first); (2) on TOUCH the
    stall band persists SOLID while the kart is genuinely stalled
    (offroad && v < CFG.stuckV && spinT === 0) with the door wording
    "STALLED — TAP FOR MENU"; (3) a tap on the drawn band opens the sheet —
    the drawn rect is the contract rect (#7910 law), `stuckDrawn` gates
    tappability. Desktop keeps the lesson exactly as shipped.
  - **Also (harness-only): the phonecheck run-off seat-law window was a
    pre-blend coin flip** — the first rAF could land between `spinNow()`
    and the first sim tick and grade the documented pre-law 0.654 slide
    (an untouched-sim build failed it while the base passed; portrait worst
    frame was byte-identical across builds — only the sampling start
    moved). The check now waits for the first tick before sampling; the
    worst frame then matches the base exactly (|x| 0.423 @ spinT 8).
  - Proof: the verify-door legs — desktop sheet + RESTART + QUIT green and
    the band verified NOT to persist; phone stall → band persists after the
    lesson countdown (`drawn:true, t:0`) → band tap opens the sheet with
    both actions → RESTART returns the kart to the grid. Gates on the
    rebased tree: cometdrifthdcheck 765/765, phonecheck 47/47, lint
    mario/fps/ai/hd 0 errors, build clean. README Honest-gaps bullet
    (CLOSED, round 13's own build) + scout-log round 13 recorded.

## Lessons for the next slot-a session

- **A drawn rect is a contract rect — ship doors through it.** A band that
  is drawn AND tappable is an exit with zero sim change (#7910 law +
  TidalRush #9267 pattern). Check what a component already draws before
  inventing UI.
- **Keyboard-only surfaces are dead ends on touch.** Audit every `?`/key
  escape hatch for a touch-reachable equivalent; VirtualControls has no
  pause verb, so "pause exists" ≠ "touch players can pause".
- **"Race ends only on player finish" turns any stuck state into an
  infinite race.** Every state a kart can get stuck in needs a
  player-action exit, or the end screen never comes.
- **A check that samples between an action and the first tick grades the
  pre-action state.** The coin flip was real: identical builds, opposite
  results. Wait for the first tick before grading a stepped window.
- **`drawImage` on the WebGL canvas is an invalid luma witness** (the
  documented black-read trap); the compositor `page.screenshot` is the
  honest witness. Two "bugs" this session were probe artifacts, not game
  bugs — read the witness before filing.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`). Context
  folded from slot c's park (01:58Z, read at wrap): #9575's FLAT COAST
  slice is PARKED on the critic gate with its contest on record — do NOT
  re-record or re-fire on that evidence (#8853); #10563 (rider animation
  to the house bar) is the open squad slice that moves it when shipped.
  Shelf at 98.4% — a new pull needs a budget review in its PR.

## Open questions

- None from this session. Folded per the fold rule: slot c's park
  (01:58Z, the newest park at wrap-read time) carries none; slot d's
  wrap landed on main 21 s before this PR was filed (fce63bb) and
  carries none either; nothing waiting-jon open from slot a.

## Wrap facts

- PR #10572 merged c04fdb4 via forge-merge.sh (main-ok: nightly success;
  heist nightly red = advisory, ignored per rule 3). Checkpoint comment on
  #10560 (issuecomment-8016663870); wrap comment with the DEPTH line
  posted on #10560; `building` label stripped (issue auto-closed by
  `Closes #10560`).
- Wrap rides `state/a-wrap` (cut from c04fdb4, rebased onto fce63bb —
  slot d's wrap landed 21 s before the PR was filed); a game merged this
  session, so STATE.md is committed per the wrap law — via
  `node scripts/statewrap.mjs --slot a` from the slot park, then the
  worktree re-detaches at the new origin/main after the wrap merge.
- Worktree `retrogames-forge-cd-scout13`: forge-merge cleanup detached it
  at origin/main and deleted forge/cd-scout13 (remote + local).
- Dev server :5173 stopped with `scripts/devstop.sh` (never pkill).
- Scratch `/tmp/forge/scratch/a/20261223-170005` (witness frames,
  verify-door.mjs, check logs) — left for the warden's daily prune.

DEPTH: lane=a work=#10560 peak=82003 compactions=3

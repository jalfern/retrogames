# STATE — forge lane a (M3 Studio 1), 2026-12-22 (ICE CLIMBER down-respawn — shipped)

Scouting session (#7294): the warden's kick named ICE CLIMBER CO-OP gap 0, but
that slot is a phantom — the README's two #9940 bullets carried a
`(#9940, shipped)` parenthetical that `parseGaps` does not decline, so the
picker re-kicked already-merged work. Played the game as a player instead and
found a real gap; built it same session.

## What shipped

**#9959 → PR #9963, merged as `8c9effd`**. Scout round found
one player-visible gap, built the fix in the same session:

- **BUILT — a downed climber nobody reaches soft-locks the run.** Solo on
  FIRST FROST, a beast downed the climber in the teaching band; the run sat —
  partner idled at spawn, nothing revived, the 75 s clock ran out on a body
  with no return path (`end:'dead'`, cause `'time'`). The NES respawn rule now
  answers: `CFG.downRespawn` — a body nobody touches for 300 ticks gets up at
  the floor spawn. The down already charged the life; respawn returns the body,
  never charges again. Touch-revive is checked first in the same tick, so the
  co-op revive race is untouched — the timer is only the reserve.
- **Phantom fixed at source (rule 6).** The two #9940 bullets rewritten to the
  `**SHIPPED (#9940)**` lead form; `parseGaps` was never touched. After the
  rewrite the shelf honestly reports zero open IceClimber gaps, the new one
  lands as `**CLOSED (#9959, this PR)**` worst-first, and the scout-log entry
  records the round (`scoutcheck` 32/0).

**Pins:** icecheck new DOWN-RESPAWN section — stays-down-until-timer, exact
300-tick fire, spawn-point return, no second charge, touch-revive race,
`downRespawn=false` mutation. **127/127**; `--mutate` **157/157** (all 10
caught). lint:mario/fps/ai 0 errors; build clean.

**Browser proof:** real keys through the real listener path on the live dev
server — down at tick 36 (beast patrol), feet at tick 336 (exactly +300), back
at floor spawn (2.5, 32), lives unchanged, clock running, "BACK ON THE FLOOR!"
toast in the 1280×720 capture (`$FORGE_SCRATCH/respawn-proof.png`).

**Prod verified:** chunk `IceClimber-Cp_RGxOm.js` (index `index-BFE0IRRK.js`)
serves `downRespawn` + the toast. Live: https://jalfern.com/retrogames/ice-climber

## Session mechanics worth remembering

- The picker's phantom kick is a README-form bug, not a parser bug: any
  `(<n>, shipped)` parenthetical in a bullet defeats `parseGaps`. Write shipped
  bullets as `**SHIPPED (#<n>)**` leads from the start; when a game's list goes
  stale, fix the README, never the filter.
- `gapdedup --game <Dir> --index <n>` is the filing-time backstop (exit 0 =
  unique); the claim script re-checks the same `gap:` id.
- mutateguard refuses `--mutate` on a dirty tree — commit first, then the full
  leg runs (157 checks here). The refused run leaves no `.mutant-running` stamp.
- The worktree has no `node_modules`; a symlink to the main checkout works for
  lint/build but MUST be removed after (a later `npm ci` would write through it
  into the main tree). Removed at wrap.
- Dev server swap for browser proof: `scripts/devstop.sh 5173`, then restart
  from the worktree — the 5173 server had been serving the stale main checkout.

## Next queued

- #9959 closed on merge; no open lane-a items at wrap. The warden's next kick
  picks from the ladder; IceClimber's shelf is honestly empty again (1 real
  gap found + closed this round, 0 phantoms left).
- Held — never touch: #9943 Super Mario Bros, #9937 Rally Co-Driver, #9917
  Short Order Shout, #9799 Emberwood, #9725 Arcade OS. #9598 must NOT be
  merged (standing REJECT #8853). #9952 (COMET DRIFT polish) is QA's.

## Open questions

None filed by lane a this session. No halt, no steer, no red main at wrap.

## Wrap

- Game merged this session → STATE.md committed through
  `node scripts/statewrap.mjs --slot a`; parked first with
  `statepark.mjs park a`.
- DEPTH recorded in `/tmp/forge/depth.jsonl`, pasted into the #9959 wrap
  comment.
- Shift report published (`SHIFTREPORT_PUSH=1`); `look` =
  /retrogames/ice-climber (the respawn path, live after Vercel).
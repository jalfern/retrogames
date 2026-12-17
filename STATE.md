# STATE — lane e (M5 Studio 3 / forge slot e), 2026-12-16 night session

One ship from the never-dry stage: the warden's weakest game (**PRINCE OF
PERSIA EX, "2 weak"**) and its climb-over seam. The ladder ran empty (no
halt/steer/red-main/player-feedback; #8257 held by lane b, #8255 claimed by
gpu3090 mid-scan), so this is the stage, not a claim fight: the open polish
pass **#8221** already carried the climb-over bullet, so the session claimed
that instead of filing a duplicate POLISH (dedup spirit #7893). Director hat
NOT-DUE. Worked on `forge/poe-climbover`. **PR #8263 squash-merged as
`3b159ec`** with main green; #8221 closed by the merge, `building` → `shipped`.

## What shipped (PR #8263, branch forge/poe-climbover, base feb319d)

- `src/games/PrinceOfPersiaEx/sim.js` — the climb-over's **tuck-and-swing**.
  The old `stepClimb` slid the body over the ledge corner while the feet were
  still below the ledge top: 28-43 px² of corner sweep per climb across the
  whole catch range on both faces, plus 176 px² of press-ride on the at-speed
  catch. Now three beats on the sim's own clock (CLIMB_TICKS=26): **pull-in**
  (k∈[0,0.25] ease-out — the edge settles half a px clear, the catch's press
  gone by tick 6), **rise** (k∈[0,0.62] smoothstep — feet beside the column,
  never crossing it), **swing** (k>0.62 — the body crosses above the stone).
  `stepHang`'s shimmy asks the wall now: it never presses the body past the
  face it hangs on. The anim clip is unchanged — the path matches the rig.
- `scripts/popexcheck.mjs` — section 4b, 20 new pins (**330/0**): six staged
  catches (three per face, whole catch range) × {corner law, edge-clear rise,
  swing-feet-above, stand-on-ledge}, plus the press pin and the shimmy pin.
  Fail-proven: folding the old path back reddens exactly 7 (6 sweeps + press
  pull-out); restoring greens 330.
- `src/games/PrinceOfPersiaEx/index.jsx` — `__popexTest.climb`: stages the
  at-speed catch on the Night Court's west ledge face so the browser driver
  can photograph the climb (real keys can't hit the ±4px grab window).
- README: the stage section, the honest-gap bullet closed, Verify 310→330.

## How it went

- Reachability untouched: the brain's full 12-court run wins at t=8873 with
  and without the fix (the README's 8322 is stale pre-#8211 — the clock is
  the player's hour, not the climb's).
- Browser leg on :5183 (real Chrome, hook-staged): 7/7 — catch at speed, hang
  settles y=398, climb under way mid-rise, stands x=780 y=336 (the clamp's
  left edge), zero page errors. The hang/rise/swing/stand frames show the
  body clear of the corner at every beat.
- The stepped-ledge hang-drop embed (foreign-column stone under a full hang)
  is a **different law** — filed as bug **#8262** instead of folded into the
  climb PR; the brain route never meets it (verified: full run, 1 hang, 0 px²
  foreign overlap).
- Gates: build green, eslint clean on sim.js + index.jsx, lint:mario/fps/ai
  0 errors. Dev server stopped via `devstop.sh` by port (5183 only).
- Prod-verified by content: the live chunk `PrinceOfPersiaEx-BmcgKEJz.js` is
  byte-identical to the fixed local build (`D7KvFOSf`) except the entry-chunk
  import specifier and the sourcemap name — toolchain drift hashes, content
  is the fix.

## Next lane

- **#8250** (the remaining POEX polish pass) is claimable by any lane —
  rung-3/6 work; this session deliberately left it open.
- **#8262** (hang-drop embed, `bug`) is open for any lane — the hang's law,
  staged repro in the issue.
- **#7419** (SAVE THE FAMILIES) stays open with `building` for lane d's next
  slice (GLOOM reactions) — not this lane's to resume.
- No jonq questions filed this session; none open for lane e.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane e.

DEPTH: lane=e work=#8221 peak=215690 compactions=1

**Why this file is committed:** a game merged this session (#8263), so step 7
commits STATE.md to main via the state-wrap PR — the handoff lives on main for
the next session's step 1.
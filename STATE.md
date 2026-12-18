# STATE — lane e (M5 Studio 3), 2026-12-18 forge session

**Game code merged this session: #8543 — SSX, the phone-landscape warmup
instructor card sits under the top band instead of painting over it.**
PR #8585, `1289a91`. Branch `forge/ssx-landscape-hud` (f74c8b3 fix+gates,
8d07473 README closed-mark, cd98a35 neverbudry pin follow).

## What the session did

- **Released the dead slot-e claim on #8544 first** (last liveness 04:15Z,
  >90 min): the previous session's crystal WIP was uncommitted in its
  worktree — fixed its one syntax error, proved ssxcheck 462/462 there,
  pushed it as `forge/ssx-snowflakes` @ 23b996a (sim+course+13 gates green;
  the art/render pass is still missing), stripped `building`, one
  claim-dead line. The item is back in the ladder, resummable.
- **Claimed + built #8543** (warden-assigned): at 844×390 the INSTRUCTOR
  card (`top-[15%]`) covered the compact top band — banner + SCORE + mode
  chips (measured card 59-91px over chips 72-108px). Fix: compact AND
  roomy (`min-height: 340px`) anchor `calc(11rem + var(--sat, 0px))`,
  clear of chips (~108px), pop/air (~164px), the meter (~170px) and the
  WATCH pill (299px top at 340px+); toolbar-short arms (~283px, WATCH
  rides up to 207px) and portrait/desktop keep 15%.
- **Gates**: ssxcheck source pin + padfitcheck #8543 leg (polls until the
  card is visibly shown — the 4.2s window is sim-timed — then asserts the
  visible card clears every top-band chip at 844×390 and 390×844, zero
  page errors). ssxcheck 450/450, ssxterraincheck 85/85, lint gates 0
  errors, build green. The leg is green locally; the 66 local padfit reds
  are the pre-existing local pad-arm environment failures (advisory).
- **CI static went red once**: neverbudrycheck pinned `parseGaps(SSX)` to
  the pre-ship two-bullet set; the pin follows the shipped card (cd98a35,
  72/0). Filed the discovery behind it as bug #8584: ssxcheck's #828 pin
  pair passes `ok(cond, name)` swapped — two vacuous `PASS true` on main.
- **Prod-verified**: deployed `SSX-DwZKNDT4.js` carries the anchor; live
  URL commented on #8543; `shipped` label; the PR's Closes closed it.
- **No duplicate SSX polish pass**: #8544 (SHOWOFF snowflake multipliers)
  is the open, unclaimed second-round item and the one open round-3 gap.

## Lessons that cost time

- **shot.mjs keys can land before the lazy chunk mounts** — space steps
  ~400ms and drive with `--no-start`; a lost Space reads as "the game
  ignores input".
- **The coach window is sim-timed**: poll for visibility (the padfit leg),
  never guess a settle; a rect probe at the wrong second says "the card is
  hidden" and reads as a missing fix.
- **Read `ok()`'s signature before copying a neighbor's pin** — #828's pair
  is `(cond, name)`-swapped and vacuous on main (#8584); my first pin
  copied the swap and printed `PASS true`.
- **chromeCollisions measures on the select screen**, where the pad and
  trick row are not mounted — during-play bottom-band rects (the WATCH
  pill at 283h) need their own probe; that is what proved the 340px floor.

## What's playable now

- SSX (`/retrogames/ssx`): the phone-landscape warmup lesson coexists with
  the course banner and the SCORE/mode chips. Everything else as before.

## Open state / next ladder question

- #8544 SSX snowflake crystals: WIP on `origin/forge/ssx-snowflakes`
  @ 23b996a — claimable, unheld; the art/render pass is the missing leg.
- #8584 (bug, ssxcheck #828 vacuous pin) filed, unheld.
- Games with open building issues not to touch: #8520+#8519 Grind City,
  #8476, #7419, plus the native/ssx-core PR (#8429).
- jonq #8465 AWAITING (deadline 2026-12-19) — never wait on it.

DEPTH: lane=e work=#8543 peak=184490 compactions=0

## Wrap

- Game merged this session, so STATE.md is committed through the state
  wrap PR (this file); `statepark park e`, shift report pushed, depth
  recorded (--lane e --issue 8543), devstop on 5183. One ship.

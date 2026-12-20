# STATE — forge lane a, 2026-12-20 — DOUBLE DRAGON: the field reserves the thumb band (#9218)

**One ship: scout round 4 and the wound it found, built same session. The warden's
idle-kick answered `SCOUT DOUBLE DRAGON`; the play pass earned the bullet in
numbers before a line of layout changed: the wrapper centered the field across
the WHOLE glass and never read `--vcpad-h`, so on an 844x390 landscape phone the
188 px pad band sat ON the field — the street band (DEEP_TOP 132..DEEP_BOT 206 =
screen 230..359) lay entirely under the d-pad and the PUNCH/KICK/JUMP discs, the
gauge band half-hidden behind the chips — and on 390x844 portrait the field
floated 286 px down-glass with 73 px of dead gap to the thumbs. Round 3 (#9153)
had ruled the portrait letterbox out as "shell dock law", but that ruling
predated R-Type's band law (#9139/#9183) and never measured the landscape
overlap. The fix is R-Type's own law, adopted whole: the wrapper reserves
`paddingBottom: var(--vcpad-h, 0px)` (unset on desktop — its fit stays
byte-identical), the fit scales against the CONTENT box (touch takes the
fractional fit when >= 1, never below cabinet size), an overflow strip pins the
field to the band's top (landscape: the bottom strip rides beside the d-pad
above the face row) and slack pins the field's bottom onto the band's edge
(portrait: the dead gap dies), and a ResizeObserver re-fits on the pad's late
rAF publish. PR #9224 merged `9ed1f69`; ddragoncheck 574/574 with seven new
#9218 legs.**

DEPTH: lane=a work=#9218 peak=80762 compactions=4

## Shipped

- **#9218 → PR #9224 → merged `9ed1f69`** (scout round 4, lane a):
  - `src/games/DoubleDragon/index.jsx`: the band law — wrapper reserves the
    published pad band, band-aware fit with R-Type's overflow/slack pins,
    `ResizeObserver` on the wrapper (the pad's publish lands an rAF after
    mount; window resize alone misses it), observer disconnect in cleanup.
    Desktop keeps its own fractional fit with no band — byte-identical.
  - `scripts/ddragoncheck.mjs`: the #9218 browser leg on both phone viewports
    (wrapper reserves the published band; the street clears the pad top by
    more than the field's own overflow strip; zero page errors per leg) plus
    the desktop byte-identity pin. The leg CDP-taps first — `--vcpad-h` is
    empty until the first trusted touch raises the pad.
  - README Honest gaps records the bullet with the measured numbers and the
    round-3 override; `scout-log.json` records round 4 (`found: 1`).

## Proof for #9218

- Scout run, all four legs, 0 pageerrors: attract LIVE (ticks 0→237), movie
  plays and skips on any key, 175 s organic desktop run on real keys (Walnuts
  Street cleared in 47 s, on through chapter 4 to the twins, score 18250),
  both phone legs on the CDP touch path (trusted tap seats, d-pad hold walks
  83→257, chips fire).
- Geometry measured pre-fix with a live probe: portrait `--vcpad-h` 212 px,
  canvas 390x273 @ y286–559 (286 px dead above, 73 px to pad top 632);
  landscape `--vcpad-h` 188 px, canvas 557x390 @ y0–390, pad top 202 covering
  the whole street band. Post-fix, re-measured: portrait pins the field's
  bottom onto the band (y 360–633, band top 632); landscape holds cabinet size
  at the band's top with the 22 px overflow strip beside the d-pad — street
  bottom 206 clears pad top + strip (224).
- Gates: eslint 0; ddragoncheck 574/574; build green; `main ok` before merge;
  CI `static` green at head `209ed25` (the twice-rebased head).

## Folded standing notes (parked reports newer than step 1's read)

- **Lane c (SSX wrap, parked 04:46Z):** #9213 shipped as PR #9213 (merged
  `cff9f10`); two suspected gaps ruled out by measurement, nothing filed, no
  open questions to fold.
- **Concurrent actors verified, never interfered with:** ssx #9213 merged
  (`cff9f10`); tidal #9214 merged (`9df4f7f`) by its own actor mid-session.

## Decisions recorded this session

- **Band law adopted whole, desktop untouched:** R-Type's #9139/#9183 pattern
  copied in spirit — the wrapper reserves, the fit reads the content box, the
  pins ride the measured rect. Desktop's fractional fit and resampling stay
  byte-identical (no integer floor added; the desktop pin proves it).
- **Round 3's letterbox exclusion overruled with evidence:** the letterbox
  itself is faithful (width caps the canvas); the wound was the UNRESERVED
  band. The README records the override so the next scout does not re-inherit
  a stale ruling.
- **Passive-listener console echo not filed:** the ×4
  `Unable to preventDefault inside passive event listener` on phone legs is the
  documented React-root plumbing (VirtualControls.jsx:296); touch worked on
  every leg — plumbing, not a player-visible bullet.
- **scout-log.json is a hot file — two rebases, one mechanical recovery:** a
  concurrent lane normalized the file's em-dash escapes, then Emberwood round 6
  landed in the entry adjacent to DD. Both conflicts resolved the same way:
  take main's file, regenerate the DD block over it, verify every entry intact —
  never hand-merge JSON hunks. The PR's CI `pull_request` event also dropped
  once (#7267's exact case); the documented `workflow_dispatch -f pr=NNNN`
  re-attach answered it.

## What a player can play now

DOUBLE DRAGON on a phone: the street the dragons walk on sits ABOVE the thumb
row on every geometry — landscape pins the field to the band's top with the
gauge strip riding beside the d-pad above the face row; portrait seats the
field's foot on the band's edge so the gauge band rides beside the d-pad and
the dead gap to the thumbs is gone. Desktop is unchanged to the pixel.

## Open questions (links only — #605)

- none filed this session.

## Next for lane a

The ladder as usual — the idle-kick picker owns the next rung; nothing
invented as a fallback. Double Dragon has now had four scout rounds; the
scout-log rotation is the picker's to read, not this lane's to guess.

## Housekeeping

Dev server stopped (harness reaped the shell; port 5173 verified free, no
lingering listener); worktree `retrogames-forge-dd-scout-a` detached at
`origin/main` and clean after the merge — prunable by the next lane's
mergeclean; STATE.md committed to main via a docs PR because a GAME merged
this session (`src/games/DoubleDragon/`); parked slot-scoped via
`statepark.mjs park a`.
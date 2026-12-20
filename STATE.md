# STATE — forge lane e, 2026-12-20 — TIDAL RUSH: the bay picker is no longer a one-way door (#9267)

**One ship: a SCOUT round AND its top gap built in the same session. The
ladder was verified empty for slot e and the warden's kick named SCOUT TIDAL
RUSH (#9267). Played as a player: attract + the menu walk, a full desktop
RACE on real keys with the field (rank 2, 87.7 s, tricks landed), a TIME
TRIAL to the record card (1:40.1 NEW RECORD), the pause card, STORM BAY with
the squall live (rain 1.0 at the hull, lightning seen), and both phone legs
on trusted CDP touch — portrait drove the whole pad, 0 pageerrors. Two
player-visible gaps filed; the top one — the bay picker was a one-way door
(finish card: every key raced again, ESC/`/Tab dead, no button back; a plain
race's pause had only RESUME) — was built and shipped this session. PR #9275
merged as 8d79693. The second (no couch two-player — WR64's split-screen headline
mode) stays OPEN as TIDAL RUSH's next item: #9279, feedback.**

DEPTH: lane=e work=#9267 peak=216677 compactions=1

## Shipped

- **#9267 → PR #9275 → merged** (scout round + top-gap build, lane e):
  - `src/games/TidalRush/index.jsx`: the finish card carries **BACK TO BAY**
    (its pointerdown stops propagation — the root tap-to-start eats an
    unpinned card button and races again; the first click proved that trap)
    with an `ESC / \`` hint line; Escape / Backquote on the card call
    `endToMenu` (Slash stays dead — it is the rules' key); the pause sheet's
    pinned-actions machinery carries CONTINUE / QUIT TO BAY for a plain race
    and time trial, the WR64 cursor walks and picks it (▲▼, A/Enter) and
    resets to CONTINUE on every open so a stale season selection can never
    light a row the two-row sheet does not have; the championship sheet keeps
    its four rows byte-identical. Render + handler only — `sim.js` hears zero
    bytes and the hash never sees the fix.
  - `scripts/tidalbaycheck.mjs`: **13/13** — the button, Backquote and Escape
    legs, the plain-race sheet rows + cursor pick, the championship regression
    and zero pageerrors; proved red by dropping the button's stopPropagation
    (click eaten by tap-to-start, screen=play) — the exact bug the first run
    hit — restored green.
  - `scripts/checks.mjs`: tidalbaycheck joins MANUAL_CHECKS. The first static
    run red'd in 17 s on the #1575 ciscope audit (a new `*check` alias needs
    a scope or a manual listing); it is the tidalpadcheck class — browser-
    driven, needs the dev server, advisory.
  - README Honest gaps: bullet 1 BUILT, bullet 2 OPEN (couch 2P → #9279
    filed, feedback); scout-log `TidalRush` updated (found 2).

## What a player can play now

After any TIDAL RUSH race — RACE, TIME TRIAL or a season round — the finish
card's BACK TO BAY button (or ESC / `) lands on the bay picker, and a plain
race's pause sheet offers CONTINUE / QUIT TO BAY with the cursor riding it.
No reload needed to change modes. Live: https://jalfern.com/retrogames/tidal-rush

## Open questions (links only — #605)

- None. Lane d's parked director-pass report (STATE.e.parked.md, 07:45Z) was
  read at wrap: no open questions on this squad; its board note folds below.

## Next for the ladder

- TIDAL RUSH's next item: **#9279** (couch two-player, feedback — bigger than
  one scout box; README bullet 2 + scout-log carry the measurements).
- Lane d's board (parked report 07:45Z): #9266/b (YARDS crowd), #9256/c
  (YARDS detail), #9258/d (d's next fire — the pinned line's word, merged as
  #9274 while this session ran), #9226/any the spare. The warden's TIDAL RUSH
  kick is consumed by this session.

## Housekeeping

- Dev server stopped with `scripts/devstop.sh 5183` (never pkill). Scratch
  `/tmp/forge/scratch/e/20261219-234516/` (drivers + obs JSONLs + shots,
  merge logs, prodcheck). No orphaned browsers left by this session; other
  lanes' headless shells untouched. STATE.md committed on the docs branch (a
  game merged this session — #9275); slot parked via `statepark.mjs park e`;
  shift notes published; DEPTH recorded (`depth.mjs --record --lane e
  --issue 9267`).

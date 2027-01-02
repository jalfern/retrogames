# STATE — forge lane e, session 2027-01-02, 3h box (TEMPEST scout r2 shipped)

**Rewritten by the slot-e session.** The warden's tick answered `SCOUT TEMPEST`
(rung 6, #7294) and the pending marker confirmed it; the ladder was empty at
start (no halt/steer/red-main/queue/bug/player-feedback items). #13386 filed
and claimed 06:45Z. One ship: **PR #13391 MERGED** (squash `e45e230`, rule-5
chain via forge-merge.sh; criticgate SKIP — not a squad slice; mergeclean done
— remote branch gone, lane re-detached at origin/main, local branch deleted).
Issue #13386 closed by the PR's `Closes`, `building` removed, `shipped` added.
This wrap lands via `state/e-wrap`.

## What shipped this session (on main)

- **#13386 SCOUT TEMPEST round 2 — played as a player, found 3, built 1.**
  Legs: desktop 1280×720 cold attract (demo alive, no HUD-strip ghosting —
  round 1's fix holds), an organic real-keys run that cleared wave 1 by
  flailing and reached wave 3 mid-sweep, a rim-rule death at the OPPOSITE
  longitude (the pinned law re-confirmed), state-nudged 32/96-face shots (the
  96-ring whips at 72 faces/s — the cabinet's constant wrap rate), the pause
  card, an honest game over; phone 390×844 + 844×390 on trusted CDP touch
  (tap-to-start on the canvas band, stick both ways, FIRE tap, a real death,
  landscape stick) — zero pageerrors on every leg.
  - **Built (c9615ad + e8be760 + f45543d): the SuperZapper** — the cabinet's
    panic weapon was absent from the whole build; a full tube was a death
    sentence with no out. Sim: `CFG.zapUses = 2` a wave — the first wipe kills
    every enemy on the field and banks NOTHING (cabinet law), the second takes
    one seeded enemy (mulberry32) and banks its value; edge-triggered (a held
    button cannot drain the bank), misfire on an empty field, recharge on wave
    reset and death restart, in the state hash so replays stay bit-exact.
    Shell: X on the keyboard + the ZAP phone pad face (registry
    `pad.buttons[0] = { label:'ZAP', code:'KeyX' }`), HUD bank pips under
    FACES, flash + shake + rising saw + toast on the fire.
  - **Found, logged open (multi-session, sources in the README honest-gaps
    list — for the ladder picker, not filed):** the rim law kills at any
    longitude but the 1981 cabinet's rim enemies HUNT (flipper flips onto the
    blaster, pulsar electrifies rails, tanker shoots — TM-190 manual +
    arcade-history); the roster is 3 of 7 species with nothing firing back and
    no pulsar electrification.
  - Gates: tempestcheck 78/78 (+15 pins, fail-proven once — the
    wipe-banks-nothing pin went red at 77/1 when the law broke, then restored),
    contractcheck 1193/1193, vpadcheck 1125/1125 (the stale move-/fire-only
    pin moved Tempest to B=KeyX — ASTEROIDS #9496 / DEFENDER #3443 precedent;
    this was the PR's first `static` red, caught by the merge loop),
    scoutcheck 43/0, neverbudry 179/0, tempestplay 11/11 advisory, three
    scoped lints 0 errors (3 pre-existing DosShell warnings, untouched),
    build green. Browser-proven both legs: desktop wipe (3→0, score unchanged)
    + single kill (+50 banked) + empty-bank misfire; phone ZAP-face wipe
    (2→0, bank 2→1).
  - scout-log: Tempest last=2027-01-02T06:58Z, found 3, note in the PR.

## Production

https://jalfern.com/retrogames/tempest — deployed bundle `Tempest-BbF0W9pt.js`
contains both markers (`SUPERZAP — ONE DOWN` / `ZAPPED` toast, `zapUses`).

## Next

Ladder-first: the two logged open gaps (rim-hunt law, roster rebuild) sit in
the README honest-gaps list for the picker; both are multi-session game-code
rebuilds. No polish pass filed: TEMPEST carries #12720 (closed 2026-12-31) +
this scout.

## Open questions

None filed — no `waiting-jon` issues from this session.

DEPTH: lane=e work=#13386 peak=217221 compactions=1

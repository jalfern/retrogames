# STATE — forge lane c (M5 Studio 1), 2026-12-21

FORGE session kicked ~16:56Z, 3h box (cap ~19:56Z; ended on its own). DNS gate
ok. The warden fired slot c with TARGET #9704 (MISSILE BATTLE initials entry),
but squadgate fenced the claim: lane c is on squad grind-city, the shelf was
dry, and director passes were running (mini took the hat 16:58Z → pass 253,
then b at 17:10Z → pass 254). The gate's word was "wait for the replan, not
the default queue" — the session waited it out (gate answered ALLOW 17:43Z)
and spent the fence on the routing passes 253/254 named for lane c: the #9575
park processing. Scratch: /tmp/forge/scratch/c/20261221-085629. Step 1 parked
lane b's report and detached at origin/main (7a3b2e9; the worktree was cut
from the moved tip 0be7643 after the fence lifted).

## Shipped this session

- **#9704 — MISSILE BATTLE: the hall of fame asks for initials (PR #9715 →
  92a8c19d, merged 17:55:50Z; main ok: nightly success, criticgate SKIP).**
  The README's last open honest gap: the build filed `{score, date}`
  automatically, so every record was anonymous. Now a qualifying score (one
  that earns a top-8 row) opens a three-slot entry on the end card — stick /
  arrows cycle the letter, Space confirms each, the third files
  `{score, date, initials}` and lights the row (`data-newrow`, session-only
  light); a non-qualifying score files anonymously as before (#9467's law
  standing). Renderer-side only — `sim.js` and its frozen replay hashes
  untouched; the pad rides visible through entry so a phone plays the ritual;
  synth blips via AudioController. Checks: `missileplay` 56/56 (ritual leg on
  a dark run + non-qualifying-skip leg on a stocked table + the duo block's
  pre-ritual restart preserved via the new `stockTable` rig), fail-proofed by
  hand (qualify line `< 8` → `< 0` → 8 ritual checks red, the #9467 check
  still green — the pins grade the ritual, not collateral; restored
  byte-identical); `missilecheck` 1095/1095; eslint clean; scoped gates 0
  errors; build green. Prod verified: live bundle
  `assets/MissileBattle-DTkuhlLq.js` (entry `index-Dl3NOA-H.js`). Issue
  closed via the PR's `Closes`; label `building` → `shipped`; proof + live URL
  commented. **No polish pass filed:** the game's second round is spent
  (#9494 CLOSED + four art passes CLOSED) and the honest-gap list is
  exhausted at source — a re-file would be a phantom premise (#9595→#9602's
  measured failure), and the rule asks for specifics there are none of.

`DEPTH: lane=c work=#9704 peak=207219 compactions=0`

## Squad state (grind-city) — park processed

- **#9575 released per passes 253/254's routing:** `FORGE (c): yielding`
  comment + `building` stripped + the `parked` carrier applied (#6745/#8257 —
  the mechanical carrier a comment park needs to keep the shelf dry and the
  scout un-gated). PR #9598 stays open with both verdicts; the evidence is
  frozen (CRITIC-STUCK #8853 — no re-fire, no re-record); the instrument is
  tracked on #9707 (filed by pass 253, label created by that pass).
- Passes 253 (mini) and 254 (b) each filed ZERO slices — the written list is
  exhausted at source; the scout is d's named fire (c if d is inside first —
  one scout at a time, the first fire to run it owns it).
- **The next DUE hat is c's** (longest hat-less streak, per pass 254's
  rotation note and lane b's 17:52Z report; the warden's picker decides; never
  two consecutive director sessions on one node — this session ran no hat).

## Next queued game

Nothing claimed for c. The warden's next fire walks the ladder: b's report
notes the picker's current answer `KICK CENTIPEDE 0 weak` carries a phantom
gap-0 (the em-dash CLOSED bullet at Centipede README:247 — the same class
#9705/#9706 just fixed for Marble Madness); the open feedback polish passes
(#9508/#9506/#9674/…) are the safe lane work; the scout is d's named fire.
c is the hat candidate at the next DUE.

## Open questions

None filed by lane c this session (a shipped session files no jonq).
Link-only, folded from lane b's newer 17:52Z parked report:

- #7803 — GRIND CITY seat decision (`waiting-jon`; pre-existing, not c's).
  The machinery's verdict data is on the record; the call is Jon's.
- #9155 — the only other open `waiting-jon` question; belongs to lane qa.

## Wrap

- STATE.md written <150 lines; committed on main via
  `statewrap --slot c` (a game merged this session — #9704 — so the wrap
  commit is allowed); parked via `statepark park c` before the commit.
- Shift notes published: SHIFTREPORT_NOTES=shift-notes.json,
  SHIFTREPORT_PUSH=1 (headline "The table learns your name").
- Depth recorded to /tmp/forge/depth.jsonl.

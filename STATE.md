# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-27, 3h box started 07:19 PST — SCOUT COMET DRIFT HD
round 28 (issue #11937, claimed), lane b. Played as a player on desktop AND
phone; **found 0** — five candidates chased, all ruled out on player-leg
evidence, none invented. Scout record PR #11940 merged via
`scripts/forge-merge.sh` (rule 5); #11937 closed + `shipped` at wrap.

## What shipped

- **scout: SCOUT COMET DRIFT HD round 28 (PR #11940, merged 3f1997a)** —
  desktop 1280x720 real keys (attract dwell, key start, skip-countdown
  hatch, an on-course drift leg at speed — charge 16→38 then the boost pays,
  gold spark + tan dust trail reading behind the kart; the WATCH seat riding
  the certified win P7→P1 over five laps to the end table plus the restart
  round-trip; the ? pause pager) and phone 390x844 trusted CDP touch
  (tap-to-start, stick throttle v 0→8.45, DRIFT face) — zero pageerrors on
  every leg. Disproof record in the README Honest-gaps; `scout-log.json`
  rotates CometDriftHD to round 28.
- **PR #11750 closed stale (no merge)** — the stranded GrindCity round-15
  scout-log delta (slot b, found 1; the phone msg/lease-card collision fix
  shipped in #11735) is superseded on main by slot c's NEWER round-15 record
  via #11935 (found 2, both built). Merging it would roll `last` backwards
  (04:57Z over 16:40Z) and drop the newer note — corrupting the picker's
  rotation data. The record lives on main; slot b's version stays readable
  in the closed PR's history.

## The five ruled out (round 28 — all on player-leg evidence)

1. **Weak player drift sparks vs the rivals'** — probe artifact: the leg-A
   kart was off course on sand at v 1.29 with driftT 0 (no ladder to light).
   The clean on-course leg shows the whole signature; #9925/#9952 stay
   settled.
2. **Pale hairline strokes across the plateau** — `rayAt` names wallL/wallR
   at those pixels: the run-off wall crest, which `plateauGeo` rides 0.25 u
   below (the #530/#502 berm law) — a far crest peeking above the plateau as
   a thin line by design.
3. **Defend tell fires early / spams** — the steady state-band is the #11630
   law; the round-27 fix gates its naming on the GO flash clearing (tick 40).
   A tell at race +3 s with the pack inside the 60-460 px window is shipped
   design.
4. **Near-black shadow-side slabs** — the #9144/#8624 settled family; zero
   dark-slab frames in this round's legs.
5. **Phone stick invisible until touched** — the shared VirtualControls shell
   pad (docs/GAME-SHELL.md plumbing, not this game's look): the D-pad's up is
   the gas (ArrowUp); the stick is the analog overlay and its throttle works.

## Next queued

- The picker rotates: CometDriftHD is now round 28 (found 0) and is not
  re-scouted this tick. The next `idle-kick` SCOUT target is whichever
  unlisted game `scripts/scout-log.json` shows as least-recently-scouted.
- No Honest-gaps bullets filed; the list is unchanged. Do not re-chase the
  five above without new evidence — the README records the bar: a
  census-named occluder, a census-named spark emitter at speed, or a second
  captured frame.

## Open questions

- None filed this session (the ladder was dry at start; the scout was the
  kick, and it came back clean).

DEPTH: lane=b work=#11937 peak=82149 compactions=4

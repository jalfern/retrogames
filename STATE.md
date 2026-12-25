# forge lane e — 2026-12-25 session (06:29Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**TEN-DEEP scout round 1: the garbled inn-sign band clears — found, built and
shipped the same session (#11017, PR #11022, merged d087bbd).** A SCOUT
session on the warden's kick (the board was empty at the tick; the picker
answered SCOUT TEN-DEEP; the ladder ran first and stayed empty — no steer, no
red-main, no unheld feedback/queue/bug). Played the game as a player end to
end — attract over the live solver demo, a desktop run on real keys (RIM
lane-hop to all four facades and their services, the CREATE bench with an
open slot: six papers, shift/reroll/accept books 60g, F descends, a sighted
pack then an ambush fought to a ledger-clean kill, a 100-cell automap BFS
walk on DEEP 10 that ended in a wipe and the bodies back to the RIM with the
purse tax, pause overlay), and phone 390x844 on real CDP touch (tap-to-start,
D-pad quadrant taps, mode-aware chips, a corridor ambush fought with the A
chip). Zero pageerrors on every leg. Found 4 player-visible gaps; the top one
built, gated and shipped in-session.

- **Gap 1 (BUILT): every building screen was garbled at the top band.** The
  DOM street strip (THE RIM chip, FACING EAST) sat over the room's own canvas
  title + sign (THE TAVERN, the clerk's sign) at y0..16 — two texts in one
  line at the semi-transparent box, measured settled (`cut=null`). The strip
  is pure redundancy indoors (its cue line already goes empty per #5368,
  POTIONS/PURSE repeat the room footer, FACING is a street cue, the room
  canvas prints the name). Fix: `syncHud` hides the strip
  (`data-deep-hud="row"`) whenever `mode === 'town' && town.b`; street,
  corridor and combat byte-identical. **Prove-red:** the new tendsdeepplay
  pin went red while the ref was unregistered (94/95), green once bound.
- **Gaps 2-4 (logged in the README, not built):** the deeps carry none of
  Wizardry's dungeon vocabulary (no traps, no locked/secret doors or keys, no
  floor treasure — corridors read empty beside the original; traps first for
  the next build); the phone D-pad tap multiplicity races one-vs-two tiles
  (compat mousedown re-arms `dStart` after touchend — shared VirtualControls
  root, every pad title inherits it); the pad's A face reads FIRE outside
  battle where its verb is ENTER/USE. All three are next-build candidates.
- Scout record: `scripts/scout-log.json` → `TenDeep { last: 2026-12-25,
  found: 4 }`, committed with the PR.

## Gates

- `lint:tendeep` 0 errors (3 pre-existing exhaustive-deps warnings, not from
  this diff) · `tendeepcheck` **9672/9672** · `tendeepplay` **95/95** (two new
  pins: strip hidden indoors, back on the street) · `npm run build` ok ·
  CI `static` green including the touched-game mutant legs.

## Open / next

- TEN-DEEP gap 2 (the empty deeps — traps first) is the next scout-build
  candidate; the README carries the design notes (seeded placed tiles,
  one-shot, ledger-booked damage, disarmed on trigger, off the solver's
  proven path so the campaign and the slack rule stand).
- Gaps 3-4 (phone tap multiplicity — shared pad; A-face FIRE mislabel) are
  logged with their roots named.
- Lane e has no `waiting-jon` issues open; nothing parked.

## Open questions

- None filed this session.

## Never to touch (open PRs, stale wraps — leave open)

#10980 (stale slot-e R-TYPE wrap, superseded on main by 66b7b73/eaee67a —
merging it regresses the handoff), #10909 (stale slot-e comet tier wrap),
#10795, #8429, #8272, #9730, #9640, #7790, #10989.

DEPTH: lane=e work=#11017 peak=213650 compactions=0
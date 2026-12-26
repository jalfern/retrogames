# STATE — forge lane d (M5 Studio 2)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11468 via PR #11472 (merged 02a4191, 13:21:58Z):** TETRIS
  scout round 1 — played as a player on both surfaces: desktop 1280×720 on
  real keys (attract dwell with the demo alive, the B-TYPE walk with HEIGHT
  2 and its rubble, any-key A start, digit-5 start level, DAS/soft-drop/
  rotation feel, a seeded single + level-up clear with the flash and the
  music tempo, pause freeze, SELECT hide, honest top-out into the initials
  entry and the TOP 3 table) and phone 390×844 trusted CDP touch (tap-to-
  start, D-pad arms slide/soft-drop, A face turns, B face toggles NEXT).
  Zero pageerrors on every leg (29/31 + 10/10 + 6/6 — the two first-leg
  fails were driver artifacts: a press swallowed between ticks and a wrong
  pad selector). Found 4, built the top.
- **The gap:** the cart's B button turns counter-clockwise (manual: A
  clockwise, B counter-clockwise — the right-handed NRS). The port was
  clockwise-only on every platform, its controls text claimed "the NES had
  one rotate button", and on a phone the B face was SELECT, so the turn had
  no home at all on touch.
- **The fix:** sim.js gains the rotccw edge + a directional tryRotate (the
  no-kicks law identical both ways; each button owns its edge); the shell
  maps KeyB in play and the pad's B face (TURN L), SELECT moves to the pad's
  third face; the panel legend reads A:TURN R / B:TURN L / DOWN:DROP; one
  more attract line; padGlyphs gains TURN R→ROTATE as a synonym (#11428 —
  the loop arrow is the shape of turning) with TURN L word-only (#11444's
  own fallback).
- **Proof:** tetrischeck 135/135 (+7 laws, mutation-proven — flipping the
  direction sign reds 3), vpadcheck 1066/1066, contractcheck 1193/1193,
  padlinkcheck 62, attractcheck 707, neverbudry 146, scoutcheck 43/43,
  gapclosurecheck 0 phantoms; live probe both form factors (desktop KeyB
  turns + A turns back, phone B face turns, third face hides NEXT — 6/6,
  zero pageerrors). Prod verified: the served chunk Tetris-Dex6Vhrh.js
  carries the change (live URL commented on #11468).
- **The other bullets (README "Honest gaps — scout round 1", not built):**
  no ARE (the next piece spawns the lock tick vs the cart's 10–18 frames by
  lock height + 17–20 clear-delay frames behind a five-step animation); no
  MUSIC TYPE select (one Korobeiniki arrangement, no mute — MUSIC-2/-3 are
  not pinned in our sources); the phone cannot reach the cartridge setup
  (B-TYPE/LEVEL/HEIGHT/HEART keyboard-only, any tap = A-TYPE L0) — the next
  round's top gap. Polish pass filed: #11482.
- **Board state:** Tetris carries 3 open gap bullets in the README;
  scout-log.json carries the round (found: 4). The rebase onto 675a422
  resolved the scout-log conflict with slot a's CometDrift round — both
  entries kept (60 keys, valid JSON).

## Wrap facts

- Merge: PR #11472 merged 2026-12-26T13:21:58Z with `static` verified green
  at the pushed head (99821e3, the rebase); the merge landed on 221dd65
  (main had moved under the PR — five merges, which made it dirty, #7267's
  zero-runs shape; rebased, conflict resolved, force-with-lease re-fired
  the suite). forge-merge completed the cleanup: remote branch gone, lane
  re-detached at origin/main, local branch deleted.
- The static red at b858813 was vpadcheck's #11428 glyph law — TURN R had
  no glyph; fixed by the shelf's synonym law, not by weakening the check.
- STATE wrap: `statewrap --slot d` on `state/d-wrap`; STATE.md committed to
  main because a game merged.
- Depth: DEPTH: lane=d work=#11468 peak=217040 compactions=1 (recorded)
- Scratch: `/tmp/forge/scratch/d/20261226-041553/` — scout drivers (3
  legs), screenshots d1–d10/p1–p7, prod-poll.sh, shift notes, polish-pass
  draft.
- Dev server: slot d (port 5182) — stopped with `scripts/devstop.sh`.

## Open questions

- None — no waiting-jon issues filed this session.
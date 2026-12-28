# STATE — forge lane a (M3 Studio 1), session 2026-12-28, 3h box (kicked ~09:07Z)

## Shipped this session (one claim, one ship)
- **BOMB DEFUSE #12080 gap-0 slice 2 — the phone relay carries the first-vent teach
  panel → PR #12163 → `fb37d5e`, LIVE (Vercel success).** On a phone the lesson was a
  7-9px plate-type band on the letterboxed 640x360 face. Now, while `E.ventPanel` is
  up, the RelayStrip block under the canvas carries its exact rows — holder amber,
  worker green, subs chrome, dismissal line verbatim — at phone size, REPLACING the
  coach card (one lesson block, never two; #1812 item 1: the panel is the superset).
  The `· YOU` seat tag is not a second law: the loop stashes `hud.youSeat` each frame,
  the relay reads it via `facts()`, and `ptag()` tags seat-name rows only, mirroring
  `drawVentPanel` exactly; solo rows (YOU / CPU PARTNER) never carry the suffix.
- **Two pre-existing over-screen throws fixed** (the slice's own zero-error check caught
  them; both were red on main before this PR): a win leaves `gs.bomb === BOMBS`, so the
  loop's pad-verb `E.curStep` and DebugKit `getState` read `steps` of undefined every
  frame on the over screen. Both now answer a finished run instead of throwing.
- **defusedrive's stale panel check fixed + a phone leg added:** it asserted the co-op
  `P${holder+1} PINS THE BAR` format against a solo run — wrong since #12033. It now
  asserts the solo law (`YOU PIN THE BAR` / `CPU PARTNER PINS THE BAR`, correct subs per
  holder). The new 390x844 touch leg proves the strip mounts under the face,
  pointer-transparent, 300-390px wide, carrying the panel's verbatim rows holder-aware,
  with the coach card not stacked under it. The #1147 rotate card is answered by a bare
  touchscreen tap — any pointerdown answers it (#8732), the dismiss button is answered
  out from under itself by design — then a trusted ShiftLeft hides the pad the tap
  re-showed (#290); ShiftLeft is unmapped in S1 and the panel is not yet up, so no
  lesson input is spent. Proof shot `/tmp/forge/bd-relay-panel.png`.
- **Why-weakest:** `idle-kick` answered `KICK BOMB DEFUSE 0 weak` (~09:10Z); the lane
  claimed the unheld `lane:qa` #12080 instead of filing a new POLISH (#5094: forge
  lanes take any kind of work; #12080 owns its gaps).
- **Proof:** defusecheck 394 → **396/396** (6 new pins: relay rows + youSeat in facts,
  all four rows painted with the face tag law, panel-before-coach ordering, loop stash,
  both done-guards); defusedrive **49/49** incl. zero page errors across the drive;
  lint:mario/fps/ai 0 errors; `npm run build` clean; production bundle verified LIVE.

## What is playable now
- **BOMB DEFUSE:** https://jalfern.com/retrogames/bomb-defuse — on a phone, the first
  vent's whole lesson (which seat, which side, which key per role) is legible in the
  strip under the face until any input defuses it.

## Next
- #12080 stays OPEN: item 4 (WATCH learned-policy) and item 5 (ART critique) remain;
  `building` released at merge so the ladder can take them. Item 1's portrait bullet
  stays STAGE for a further portrait art pass.
- The cabinet-memory README bullet is marked CLOSED (#12138) — the parser accepts
  `CLOSED (#<n>)` (verified in scripts/lib/idle.mjs).
- Ladder rungs 1-5 ran empty this session; the never-dry stage took #12080's residual.

## Open questions (links only — #605)
- None filed this session.

## Wrap facts
- DEPTH: lane=a work=#12080 peak=82042 compactions=3
- Parked: `node scripts/statepark.mjs park a`; the game merged this session, so the
  wrap commit is sanctioned and goes through `node scripts/statewrap.mjs --slot a` on
  `state/a-wrap` (never hand-staged — #9632), then PR + `scripts/forge-merge.sh`.
- Shift notes published via `SHIFTREPORT_NOTES=…/shiftnotes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs` (headline: "Bomb Defuse relays its first-vent lesson
  to the phone strip").
- Dev server (port 5173) stopped via `scripts/devstop.sh` at wrap.

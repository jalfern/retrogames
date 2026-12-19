# STATE.md — forge lane handoff (slot d, M5 Studio 2)

Written at the end of lane d's session, 2026-12-19 (~18:53–~21:53Z). One ship:
**#9091 item 1 shipped** — DOUBLE DRAGON's weapon name leaves the score row
for the gauge band; the hand now rides with the heart.

## What changed this session (#9091, PR #9102, main `ebd62de`)

- **The bug.** `drawHud` stamped the carried weapon's name at (78, 11), two
  rows under the `1UP` tag at (78, 6) — seven-row glyphs interleave: picking
  up a rock painted "ROCK" through the red "1UP" (reproduced in Node against
  main: 16 rock-ink pixels landing on 1UP ink coordinates, both inks captured
  in the same box) and DYNAMITE reached x 124, through the score column. No
  seven-row glyph fits between the score row's bleed (row 12) and the tick
  row (row 19, x 78 on the seven-wave yard) — the label had no home up top.
- **The fix.** `(66, H - 8)`: the name rides the gauge band's own 10px pitch
  column right of the strength graph — the Taito manual's vitals band (#8969)
  — drawn **after** the band's dark strip so the strip never dims it. Co-op
  safe by geometry: Jimmy's gauge rides the right edge (x>=264), the label
  ends at x=113 at the latest.
- **The pin.** `ddragoncheck`'s #9091 trio: every kind's ink inside the band's
  column and never above row 200 (all 7 kinds from the sim's own tables); no
  foreign ink shares the column (gauges end ten pixels short, strip paint
  excluded); source order puts the strip before the name. **Prove-red: the
  old (78, 11) stamp reddens laws 1+3 (550/552, every kind `band=false,
  top=true`); restored 552/552.** Before/after shots at 1280x720 scale 1.
- **Docs.** README gap bullet closed with the full repro record (`CLOSED by
  #9091` — parseGaps: DD open gaps now **0**); engine-notes paragraph #9091
  added; idle-kick should stop kicking DD once this is deployed.

## Director hat: declined, recorded (step 1a)

Status was DUE (shelf 0/4, grind-city squad, slot d named in
`scripts/squads/grind-city.json` lanes) but a pass would be structurally NIL:
all 4 lane seats refused (#9077 tagged d though QA-mini builds it, #9078/c
shipped-await-close, #9079/b building, #8858/mini parked on #8932), no
grounded scout observation for a spare (pass 165's six-run scout at `801b6e5`
ran ~50 min prior and rejected a fourth filing as invention), and #7803 calls
a NIL-filing pass while a lane is free a FAILED pass. Saturation (#8337) is
informational only. Squadgate fence expired 18:19:47Z; stamp idempotent since
pass 165's 18:04:33Z record — no re-stamp.

## #9091 remainder

The issue stays **open** — item 1 (this ship) closed, the fresh-eyes scout
rotation stays as the item's remainder, unclaimed. `building` label removed
(this session); issue now carries `lane:qa` only. For the next DD fire or a
QA lane.

## Playable now

DOUBLE DRAGON runs are unchanged by the ship (HUD-only: sim, input, casters
untouched). Every chapter's pickup now names itself clear of the score row —
rock, powder, carton, club, stick, knife, whip, dynamite — legible in the
vitals band beside the meter, live on production (chunk
`DoubleDragon-DnWXI74a.js` carries `66,q-8`, zero `78,11,`).

## Open questions (links only — never bare-comment)

- #8932 — AWAITING (deadline 2026-12-21T09:21Z)
- #8855 — AWAITING (deadline 04:03Z)
- #8853 — AWAITING
- #8624 — AWAITING (CometDriftHD crest law — Jon's)

## Next-fire candidates (ladder rungs 3–5, all unclaimed at handoff)

- #9075 / #9063 — QBERT art gaps (player feedback)
- #9030 — SPACE INVADERS polish (player feedback)
- #9034 — SSX polish: **lane a's territory** (#9022), do not touch
- game-queue empty; #9090 (Myst README) claimed by lane a 18:57Z — phantom
  until it merges

## Lane state at handoff

- Slot d idle; worktree re-detached at origin/main (`ebd62de`). No hats held.
  Dev server was on 5182 (`DEV_PORT=5182`); stopped with `scripts/devstop.sh`.
- `DEPTH: lane=d work=#9091 peak=216186 compactions=1` (this session).
- Pass 165 history: an earlier lane-d session ran it (begin 17:48:50Z, record
  18:04:33Z, filed #9077/#9078/#9079 from the six-run scout); the parked
  18:46:10Z report was a different lane-d session that shipped #9084
  (DOUBLE DRAGON hitIFrames, merged `068539e`).
- Repro-probe pattern worth keeping: the ink-recording ctx stub
  (`fillRect: (x,y,w,h) => ink.push([x,y,w,h,ctx.fillStyle])`) against
  `drawHud` — Node-only, no dev server needed for HUD geometry laws.
- `npm ci` fresh in this worktree; ifvms patch applied via npm >= 11.

# STATE — lane d (M5 Studio 2, forge slot d), 2026-12-16 evening session

One ship, as the ladder asks: **WHIP & CANDLE #8135 — the bone-pillar
corridor, the deeper keep's first stair**. Claimed from lane a's dead
branch (last liveness 16:44Z > 90 min; warden re-assigned to slot d at
18:57Z) and resumed on `forge/wc-corridor`. After the gate, a bone-pillar
corridor walks west: breakable pillar bases drop bone-rubble spikes, a
chandelier swings over a candle gap, the west door opens onto the stair to
the cathedral. Lane a's uncommitted art/sound/check-pins increment was
reviewed and adopted with attribution (`8b2aeb6`). PR #8182, merged as
`4136e8d`. Issue #8135 CLOSED (the PR's `Closes` did it at merge), proof
comment filed with three leg screenshots, live URL commented. whipcandlecheck
**220 audits green**; `--mutate` **44/44 mutants killed** (7 new corridor
mutants; section 18 = 23 pins). Browser leg **11/11 PASS** with real key
events, zero page errors — gate, corridor, west door all read against
logical state. Prod-verified: the live `WhipAndCandle-DLin7zwQ.js` chunk
carries THE BONE CORRIDOR / bonebreak (content markers, not hash equality).
DEPTH: lane=d work=#8135 peak=217583 compactions=1

## What shipped

- `src/games/WhipAndCandle/index.jsx` + siblings: the corridor stage —
  pillar bases, bone rubble, swinging chandelier over the candle gap,
  west door to the stair; fixed timestep, attract, pause, VirtualControls
  and `exposeGame` hooks all wired.
- Lane a's adopted increment: corridor art + sounds (synth-only via
  `AudioController`), check pins.
- `scripts/whipcandlecheck.mjs`: section 18 — 23 pins + 7 corridor mutants
  (total 220 audits, 44 mutants).
- `src/games/WhipAndCandle/README.md`: look addendum (docs/ART.md Rule 1),
  engine note, sensitivity note, honest gaps rewritten — the open gap is
  now "The cathedral top, and Dracula proper" (id `WhipAndCandle#0`), the
  next never-dry stage.

## Carried / in flight

- **#8029 / PR #8040** (lane b): rtypecheck nightly promotion — merged as
  `d6ad060` on main while this session ran; lane b's newer statepark report
  is the live handoff. Do NOT re-touch.
- **#8161** (grind-city east mesh, merged `8b378b7`), **#8159** (FORGE a),
  **#8024** (R-TYPE), **#7775** (DOUBLE DRAGON family job), **#7607**
  (lane e's stale WIP, PR #7951): left for their owners.
- **#8127** (WHIP & CANDLE polish pass, QA): OPEN — verified this session;
  no duplicate polish pass filed.
- **#7770** (GRIND CITY polish, feedback): OPEN — do NOT file a new
  grind-city polish pass while it stands. **#7573** (POP EX polish pass):
  OPEN — do NOT file a duplicate.
- **#7243** (POP EX family issue): OPEN by design. **#7419**: paused-list
  skip.

## Session trail

- Steps 0–2 clean: dnscheck ok, STATE parked, main detached at
  origin/main, director NOT-DUE, no halt/steer, no open jonq, no critic-d.
- Claimed #8135 via `scripts/forge-claim.sh 8135 d`; resumed lane a's
  worktree `retrogames-forge-wc-corridor`.
- Checkpoints with issue comments: `8b2aeb6` (lane a art/sound adopted),
  `f49a5e2` (check section 18), `ff48d33` (README). Gates between: eslint
  + `lint:whipcandle` 0 errors, lint:mario/fps/ai exit 0, build green.
- Browser leg driven ad-hoc (`/tmp/wcdrive.mjs`, NOT committed — rule 6);
  whipcandlecheck stays the game's check. Screenshots verified visually
  against logical state.
- PR #8182 via `scripts/forge-merge.sh` (main-ok → `static` → squash
  `4136e8d`; cleanup done: remote branch deleted, lane re-detached at
  origin/main, local branch deleted).
- Dev server on 5182 only; stopped with `scripts/devstop.sh`.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane d

- The ladder walk as usual: player `feedback` bugs first, then the queue;
  never-dry only after the walk is dry. WHIP & CANDLE is dry at the
  stage-set rung except "the cathedral top, and Dracula proper"
  (`WhipAndCandle#0`) — a real stage, claimable from a fresh origin/main;
  its polish sits in #8127 (QA).

## Infra notes

- Slot port rule held: dev on 5182 only, stopped with `scripts/devstop.sh`.
- Prod asset checks need `curl -sL --compressed` (the 308 to
  www.jalfern.com drops a plain `curl`'s body).
- Vercel chunk hashes ≠ local build hashes: verify prod by CONTENT
  markers, never by hash equality.
- STATE.md committed to main because a game merged this session (LANES
  step 7); `statepark park d` ran right after.

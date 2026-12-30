# STATE — forge lane d (M5 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### POLARITY: scout round 2 — two player-visible gaps, top one built and shipped
### (#12548 → PR #12550 → merged a4290e4)

- Ladder walk (slot d): the warden's board was empty at the tick, so the
  picker answered a SCOUT kick for POLARITY (#7294 rotation; round 2 —
  round 1 was #10796, slot b, 2026-12-24). The ladder was re-walked first
  and stayed empty for a builder lane: no steer / red-main / player
  feedback bug; `game-queue` empty and #1712 (`next`) is parked +
  lane:research; #12541 (`bug`) is `lane:platform` (builder opt-out,
  warden-routed to lane a); #12546 names BUBBLE BOBBLE, which slot e
  holds (#12538 building); #12544 is `building-qa`.
- The scout: played as a player on desktop 1280x720 AND phone 390x844 +
  844x390. Desktop: cold attract (demo moves, info messages cycle), a
  manual reflex run to GAME OVER (4075 pts, 3 deaths, stage 2), staged
  REACTOR chew 0/0→4/2 with real X+Space, nova at full charge (+840
  sweep), chain ×5 readout, pause overlay. Phone: tap-to-start,
  float-stick drag (`data-vc="stick"` left half), FIRE + X taps, a
  24-beat pad run, landscape fit. Zero pageerrors on every leg.
- **found: 2 — top one built same session:**
  1. CLOSED (built): no per-polarity WEAPON — Ikaruga's light-homing /
     dark-piercing guns were missing; the flip was defense-only. Shipped:
     a player shot carries a `kind` — `homing` (arc capped per tick by
     `CFG.homingTurn` toward the nearest killable hostile within
     `CFG.homingRange`) or `pierce` (a lance, once per enemy via per-shot
     `hitIds`, leaving only at the screen edge); no `kind` = the old
     straight bolt, so every original pin keeps its meaning. Renderer
     paints missiles (orb + travel-axis trail) vs lances (column + hot
     head). Two contract repairs rode in, both red-first: the autopilot's
     skeleton scoring let center-hover beat walking to a lone edge weaver
     (3 STORMFRONT timeouts), and `volleyOK` now yields to a scripted
     opposite-colour wall inside the flip gap. Proof: polarcheck
     188/188 (4 new pins, 2 red-before the sim change), polarplay 27/27,
     autopilot clears the hive with 3 lives / 0 timeouts, `lint:polar`
     0 errors, build clean.
  2. OPEN (recorded, not built): the HALL OF FAME records winning runs
     only (`index.jsx`: `if (win) …setItem`) — a GAME OVER score vanishes
     and a first game-over shows an empty hall while the HUD hiscore
     promises persistence. Carried into the polish pass filed this
     session (#12551).
- Ruled out by play, so round 3 does not re-hunt: phone pad unusable
  (the float stick is the left-half zone plus the a/b chips — drag and
  taps all move, fire and flip), REACTOR CORE strip + shell toast +
  nova ring + chain chip all readable at 720px, pause overlay legible,
  landscape fit correct (the `PAD · STICK` pill over the field is the
  shared shell component's, CometDriftHD #4135 precedent — not this
  game's).
- Ship: `sim.js` (guns + wall-aware volleyOK), `planner.js` (skeleton
  scoring), `index.jsx` (shot paint), `polarcheck.mjs` (4 pins),
  registry controls/description, README engine note + bullets,
  `scout-log.json` Polarity round-2 record (found 2). Commits f928a5f
  (scout record) + 0265174 (guns) + f16dfde (escape the apostrophe in the
  registry description — the first `static` run caught it red via
  vpadcheck/esbuild) + 91a11d0 (watchsoakcheck polarity soak floor 4000 →
  3000: the guns shortened the autopilot route to tick 3298; harness-only
  re-calibration) → PR #12550 → merged a4290e4;
  prod verified at https://jalfern.com/retrogames/polarity.

## Next queued game

- No `next`-labeled issue; the ladder's next draw is the picker. POLARITY
  carries one open scout bullet (hall-of-fame persistence) — a
  self-contained fix inside `src/games/Polarity/index.jsx`, and the
  polish pass #12551 owns the fleet-depth question. The grind-city squad
  shelf (#11167 parked) waits on its clock/trigger replan (#8295).

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=d work=#12548 peak=217119 compactions=1
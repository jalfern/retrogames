# KARATEKA — `/karateka`

Jordan Mechner's 1984 debut, rebuilt as a duel and a race against the floor —
not a cut-down. Akira crosses enemy country along a crumbling stone bridge to
rescue Princess Maral; the warlord's enforcer bars the way. This first stage
is the bridge duel, and the whole harness (`scripts/karatekacheck.mjs`) proves
it in Node.

## Files

| File | What it is |
|------|-----------|
| `sim.js` | The whole game as pure `step(gs, input)` at 60 Hz. No `Math.random`, no `Date`, no DOM. This is what `scripts/karatekacheck.mjs` imports — the same tick sequence the tab renders. |
| `planner.js` | The deterministic autopilot: threat-first (the gap, then the enforcer's swing), then engage on the duel and walk the far ledge. It is the attract demo *and* the winnability proof the harness re-runs. |
| `attract.js` | The one place the attract copy lives — the shared-module audit. |
| `sounds.js` | The SFX table as pure data; every event class maps to a voice recipe, and `karatekacheck` pins the table. |
| `art.js` | Every sprite drawn at runtime — Akira/the enforcer in their gilt-masked white gyms, the dusk-lit gorge, the far keep. 5x5 glyph font, no copied assets. The enforcer wears a warm dusk backlight (#12823) so the maroon gi never merges into the horizon band. |
| `index.jsx` | The React shell: fixed timestep, attract/pause/over screens, keyboard + touch, the `__karatekaTest` DEV hook and the `exposeGame` DEV contract (`/karateka` registered in `contractGames`). |

## The stages

1. **The bridge.** Walk right; the gap eats the bridge behind you (`GAP_RATE` 0.32 px/tick, starting 18 px behind the near rim). Guard (hold down) eats the enforcer's telegraphed swings; punch/kick/throw answer. KO him and reach the far ledge (`GOAL_X = 292`) before the floor takes you.

## The rules that are load-bearing

1. **The duel.** `punch` — fast, 46 px reach, 1 dmg · `kick` — slower, 58 px reach, 2 dmg · `throw` — clinch range (30 px), 3 dmg. Each strike is windup → active → recover; only a hit during active lands.
2. **The enforcer is the opponent, not a prop.** It advances when you are close, winds up a telegraphed swing (9 ticks) before it strikes, and counters — a whiff feeds its eagerness (`+2` per whiff, cap 8), shaving its cooldown (30 → 14). It recovers and idles between swings.
3. **The block.** Hold DOWN: an in-range swing is eaten — stagger and no damage. An open guard eats one hp — and 3 open hits (including a throw) end you.
4. **The bridge.** The gap starts behind the near rim (`GAP_START = -6`) and grows 0.32 px/tick; when it reaches your feet, you fall — phase `lost`, reason `fell`. It takes a downed enforcer's body with it too (the body falls into the gorge; the win is not revoked). The far ledge is `GOAL_X = 292`; reach it once the enforcer is downed and you bank **1000** + the hits (100 each by dmg × 100).
5. **Determinism.** Same tick sequence in Node and the tab: sim state is JSON-cloneable, and `stateHash` is a FNV-1a over the whole transcript — `karatekacheck` proves its hash stable across two autopilot runs.

## Honest deviations and gaps

- **One stage, not the whole warlord march.** The 1984 original is a full
  set-piece at greater scale — the climb, the fortress, the Maral rescue are
  not in this build (no cut-downs: the queue owns the rest; the title stays
  `visibility: 'private'`). The bridge is the honest spine of the original
  duel as shipped, not a poster.
- **One art set, not the rotoscoped 1984 feel.** Akira and the enforcer are
  original run-time silhouettes; fluid rotoscoped-feel animation is the
  follow-up that makes it read as the original (see the follow-up issues).
- **The enforcer is one named archetype**, not the warlord's full guard.
  Its read-the-rhythm behaviour is the load-bearing original idea: it does
  not just stand in the way.
- **Score ledger not ROM-verified** — 100 per dmg-point of hit, 1000 gate
  bonus, the same family as the 1984 value table but unverified.
- **No original assets.** The 1984 art is never copied; every sprite, glyph,
  palette and sound is ours.

## Honest gaps

Scout round 1 (#12031, slot d, 2026-12-27) played the stage as a player would:
attract over the live demo (tick advances, copy cycles), a naive first-timer
run on real keys (walked right, mashed punch, died to the enforcer at tick
211), a skilled run (blocked the telegraphed swing, punched the recover, KO at
tick 211, won at the far ledge at tick 330 with 1400 and zero damage taken),
and the phone at 390x844 with CDP touch (D-PAD walk, hold-down guard, A/B/C
taps at finger speed — all three attacks land). What a player would notice is
missing or wrong:

- **SHIPPED (#12031) — the enforcer was not a body.** Holding right, the
  simplest input in the game, phased Akira straight through the enforcer
  (measured minDist 1.3px in the tab) and the two gis rendered as one fused
  mass on a bridge with the fall on both sides. Fixed with `MIN_SEP = 16`:
  a living enforcer is a wall, a downed one is not (the win walk steps over
  the body to the ledge). Two karatekacheck pins, fail-once proved both ways.
- **SHIPPED (#12075) — the pinned voices never sounded.** The SFX table's
  `banner` and `lose` recipes were dead data: the stage opened in silence and
  the duel ended in silence after the fatal thud. The sim now queues a
  `banner` event with the stage and a `lost` event on both loss paths; the
  shell plays them — the rising tone over THE COLLAPSING BRIDGE, the death
  dirge under the over card. Three karatekacheck pins, fail-once proved.
- **SHIPPED (#12075) — the over card lied about rematch.** It promised
  "TAP / PRESS ANY KEY" but any key except Enter / R / Space dropped to the
  attract screen. Any key now runs it back (the 800ms guard stands between the
  fatal press and the rematch), and the card says ANY KEY.
- **SHIPPED (#12075) — the KO'd enforcer hovered over the void.** The gap kept
  crumbling under the body and the body never fell with the bridge. The deck
  now takes the body with it: `falling`/`fallY` in the sim (gravity, clamped
  below the frame), a one-shot `bodyfall` event (the crumble rumble), and the
  body sinks out of the picture — the state stays `downed`, so the win walk
  and the far ledge are not revoked by the fall. Five karatekacheck pins.

Ruled out by play, not filed: the swing chain against a player who never
lands a hit (turtling cannot win — the bridge eats you — and an engaging
player never sees it); the 9-tick telegraph (readable: block-on-sight won the
skilled run untouched); the phone pad (D-PAD + THROW/KICK/PUNCH all work at
finger speed, no canvas overlap); the attract (live demo, cycling copy).

## Harness

`node scripts/karatekacheck.mjs` — 65 checks: literal rules (facts, not the
sim's own constants), duel behavior, block/hurt discipline, fall/loss, the
body-separation pins (#12031), the pinned-voice events and the body-falls-with-
the-bridge pins (#12075), the autopilot win (366 ticks, 1400 score,
hash-stable), the sound table, attract copy audit, the 5x5 font and headless
`paintWorld`/`paintHud`, plus the 7 mutant proofs (`--mutate`: gap rate,
enforcer hp, goal, gate bonus, hovering body, silent dirge, silent banner).

## Known-followups (honest gaps, not apologies)

- The climb/fortress/Maral stage — a new issue, not this one.
- Fluid rotoscoped-feel animation — a new issue, not this one.
- Music: no score yet — a follow-up.

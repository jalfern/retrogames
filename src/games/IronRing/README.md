# IRON RING (#1095)

An original one-on-one fighting game in the spirit of the 1991 arcade classic that
defined the genre — original IP throughout: names, roster, stages, moves, look.
MODERN bar: low-poly 3D fighters fighting on a 2D plane (the Street Fighter IV
trick), camera tracks the midpoint and zooms with the spacing.

## Where the code lives

- `src/engine/fighting.js` — **the shared fighting core** (#1096 will reuse it):
  per-fighter state machine (idle/crouch/jump/attack/blockstun/hitstun/launched/
  down/getup/win), frame-data resolution (startup/active/recovery), hitbox vs
  hurtbox overlap, block rules (hold back; lows need crouch-block; throws beat
  block), chip on heavies only (can never KO), hitstop, knockback/launch,
  cancels (a landed or blocked normal opens `cancelGate` for a stronger move —
  that is the combo), the facing-relative motion-input parser (forgiving token
  classes; subsequence match with per-token gap and window), charge tracking,
  projectiles, round flow (best of N, intro freeze, K.O./TIME UP freeze, match
  over) and the tiered CPU. The CPU emits PAD FRAMES (tiny scripts through the
  same motion parser a human uses), so specials and throws are earned, never
  cheated.
- `src/games/IronRing/fighters.js` — roster data: 6 fighters (KADE all-round,
  VEXA speed, BRAKK grappler, SABLE zoner, HYDE rushdown, TESSA acrobat). A
  fighter is data: build, hair, palette, walk/jump/reach multipliers, hp, moves
  on top of `BASE_MOVES`, specials keyed to the engine's motion names
  (`qcf`, `qcfx`, `qcf_S`, `dp`, `dpx`, `dp_S`, `charge`…). Meter: ≥50 turns a
  special into its EX variant, 100 auto-upgrades it to the super variant of the
  SAME motion (no extra buttons on phone). Each fighter also carries `win` and
  `lose` dialogue tables keyed by the opponent's id (with a `_default` per kind);
  `matchupLine(id, opp, 'win'|'lose')` is the pure resolver (specific entry →
  `_default` → the legacy single `quote`), proven in Node by `ironringcheck`.
- `src/games/IronRing/stages.js` — 3 ports of call (palettes + neon layouts) plus
  a `midground` spec per stage (containers + crane / torii + lanterns + moon /
  skyline + girders + deck edge) that `buildMidground` in render.js turns into
  silhouettes, so each stage reads as a place, not a re-tinted template.
- `src/games/IronRing/render.js` — three.js: procedural box-rig humanoids posed
  per state (walk cycle, guard, punch/kick extension by move kind, throw
  windmill, dp launch, down/getup, win bounce), stages with live crowd/flags/
  neon/floodlights + per-stage midground (buildMidground), shadow blobs, hit
  sparks, model-shelf props with primitive fallback (#637). Floor material is
  per-stage too (`style` in stages.js): dojo planks, docklands concrete,
  skybridge steel deck with rivets + metalness — the shared graph-paper tile
  magnified into dirt blobs at fight scale (#11414). SSIV camera:
  `z = f(distance)`, midpoint tracking.
- `src/games/IronRing/index.jsx` — cabinet: attract CPU-vs-CPU demo, select,
  arcade ladder (VEXA easy → KADE insane), local 2P, head-to-head over the
  #1039 shared lobby with pad lockstep + hash-every-30 (#531 law; wire pads
  carry the 8 fighting verbs, so the lockstep normalizer is bypassed with a
  hand-rolled mirror), HUD canvas, sounds via `audioController`.

## Rules worth knowing

- Determinism: `createMatch(seed)` + identical pad streams ⇒ identical
  `matchHash` every tick (proven by `ironringcheck`). Every sim random comes
  from the seed; renderer juice may use `Math.random`, the engine may not.
- Multi-hit specials (#1699): move-level `hits` (cap) + `rehit` (min match-ticks
  between hits on one victim) + `travel` (forward drive through startup+active so
  a dash keeps contact). `hitOnce[seq]` is a `{n,last}` log, not a boolean;
  non-final hits push soft (×0.3 hit, ×0.15 blocked) so the rush stays in range,
  and `launch` applies on the FINAL hit only. Absent fields ⇒ single-hit exactly
  as before — VIPER PIT (`guardButton`/`juggle` consumer) is untouched.
  HYDE's qcf is a rushing 2/3/4-hit dash (10/15/20 total); melee supers
  reconnect (Kade/Hyde/Tessa dp_S ×3, Vexa dp_S ×2, Braakk/Sable charge_S ×2).
  Budget law: multi totals sit at the old single-hit damage +0..+3 (gated).
- Press latching (`index.jsx`): a keyboard tap can fall entirely between two
  60 fps polls; every keydown is latched into the next sampled pad. Same reason
  touch taps must feel responsive on a polled engine.
- Blocking drops only when airborne or committed; `blockHeld` covers idle,
  crouch and blockstun (crouch-blocking is the common bug: keep `crouch` in the
  block state set).
- KO only happens through `resolveHit` (a bare `hp=0` doesn't end a round);
  harnesses use the exported `forceKO`.
- Guard crush (#1761 item 5, first slice of the v2 backlog): the cabinet runs
  the engine's `guardCrush` gauge (a hidden `f.guard`, 0–100). A block drains
  it by the move's damage; at zero the guard CRUSHES — a 46-tick stagger
  (`st: 'crush'`) that CANNOT block, chip `CRUSH_CHIP` (7), an 8-tick hitstop
  and a `kind: 'crush'` event. The gauge regens 0.35/tick while free and resets
  full when the stagger wears off. Sustained single-hit poking does not crush
  (the regen wins); burst pressure (dash combos) does — the gauge makes block
  a resource, not a wall. The HUD carries a steel strip above each meter
  (flashing gold/crimson when low, shattering red while crushed) and the
  cabinet fires a GUARD BREAK banner + crack on the event.

## Controls

- P1: arrows move/jump, hold back to block, J/Space punch-L, K punch-H, U/LK,
  I/HK, Z kick-L (the pad's B). P2 (local 2P): WASD + F/G/V/B.
- Touch: pad + A (punch) + B (kick); specials fire as ONE direction + button
  after the motion (down-forward + A).
- Motions: ↓→ +P = projectile/grab; →↓↑ +P = rising anti-air; hold back 40f,
  → +P = charge move; close + → + heavy = throw. Full meter auto-supers.
- 1 ladder · 2 local 2P · keys 3-8 quick-pick · Esc/? pause.
- Online: `/retrogames/iron-ring?net=host` / `?net=join&room=CODE`.

## Verify

- `npm run ironringcheck` — Node rules (verbs, block/chip/low-block, throw
  through block, projectile, anti-air, EX/super, charge, cancel-combo, seeded
  determinism, every CPU tier completes a match) + headless Chrome drive
  (attract→select→fight, inputs reach the sim, K.O. flow, zero page errors).
- `npm run ironringcheck -- --mutate` — proven-fail: a dead hitbox gate must
  stop all damage, and a freeze that cannot hear inputs must break the chain.
- `npm run ironringcheck -- --mutate-dialogue` — proven-fail for #1761 item 3:
  reverting `matchupLine` to the legacy single quote must drop the specific
  matchup line (the dialogue gate goes red). The Node part also proves every
  fighter carries win + lose lines, the per-opponent resolution, the `_default`
  fallback, line variety, and that all three stages carry a distinct midground.
- Guard crush (#1761 item 5) gates: Node (a block drains the gauge by the
  move's dmg; empty gauge → 46-tick crush + 7 chip + event; a crushed fighter
  is defenseless even while holding block; the stagger resets the gauge full;
  the gauge regens while free; sustained HYDE dash pressure crushes a blocking
  opponent with no gauge manipulation; determinism with the gauge live; the
  cabinet src pins `guardCrush: true`) + browser (forceCrush seam: chip lands,
  GUARD BREAK banner, gauge reads zero, resets full).
- `npm run ironringcheck -- --mutate-crush` — proven-fail for #1761 item 5:
  killing the gauge drain (`def.guard - raw` → no-op) must stop the crush from
  ever landing (the empty-gauge gate goes red).
- `CONTRACT_ONLY=iron-ring npm run contractcheck` — the #377 driving contract.
- `npm run ironringnet` — live netplay race proof (#2478): two headless Chromes
  over the local relay twin (needs `npm run dev`, DEV_PORT; IRONRING_URL to point
  elsewhere) — the host's FIGHT landing before the guest's pick defers the
  launch, both boxes then agree on the guest's real fighter; pre-pick immediate
  launch; a guest that leaves un-hangs the host and a fresh joiner re-seats and
  launches; zero page errors. Advisory browser tier, the blobnet/vipernet
  pattern — the deterministic gate + the relay `pick` allowlist are part A2 of
  `ironringcheck` in the static lane.

## Honest gaps (polish-pass candidates)

- **CLOSED by #1699** Multi-hit specials — hyde's dash is a 2/3/4-hit rush,
  melee supers reconnect (see Rules worth knowing).
- **CLOSED by #1732** qcb — SABLE ships the **ward**: a slow (0.10), long-lived
  (ttl 320) single-hit sigil that hangs at mid-height, the keep-away mirror of
  her fast hex. `scriptMotion` gained the missing `qcb` case (the CPU's qcb path
  was dead — it returned an empty pad), and the CPU now throws a projectile-qcb at
  range (`dist > 2.4`), so a CPU SABLE earns it through the same parser a human uses.
  **#2151**: the CPU also throws it point-blank again — #1735 had dropped the
  engine's close-range qcb branch (`dist < 2.2`) because the pad path was dead
  then; with `scriptMotion` fixed the branch is restored beside the at-range one,
  which re-pins nothing (hash determinism re-verified: ironringcheck 134/0).
- **CLOSED by #1734 (item 2)** cancel chains — normals cancel into specials and
  supers, specials into supers. The blocker was mechanical, not policy: hitstop
  discarded the entire input pipeline, and the freeze is exactly when players
  press the next link. `step` now keeps sensing through the freeze (direction
  history advances, presses bank in `btnBuf` for 10 ticks) and idle/jump/cancel
  consume them via `pressKey`, so a chain lands through the freeze. Gates:
  lp→qcf (after and inside the freeze), lp→dp_S, landed dp→dp_S, staleness,
  determinism; mutant: a deaf freeze must break the chain.
- **CLOSED by #1761** Win/lose dialogue + per-stage midground — every fighter
  carries `win`/`lose` tables keyed by opponent, resolved by the pure
  `matchupLine` (specific entry → `_default` → the legacy single `quote`); the
  champion screen shows the player's matchup win line and the continue screen the
  loser's concede plus the winner's taunt. Each stage now carries its own
  midground silhouettes (docklands crane + containers / dojo torii + lanterns +
  moon / skybridge skyline + girders + deck edge). Gates: Node (structure,
  per-opponent resolution, `_default` fallback, line variety, per-stage
  distinctness) + browser (matchup lines on both screens, distinct from the
  legacy quote); `--mutate-dialogue` proves the dialogue gate bites.
- **CLOSED by #1773** Net select — the host may only launch once the guest's pick
  has landed over the wire; a late pick fires the start with the guest's real
  choice, never a seeded placeholder. The decision is the pure
  `src/games/IronRing/netselect.js`, gated in Node (part A2), proven-fail under
  `--mutate`.
- **CLOSED by #2478** Net teardown + re-seat pick — the gate shipped, but the
  socket under it did not hold. The unmount cleanup called
  `net.lobby.destroy()` — **which `createLobby` never exposed** — so React's
  StrictMode first-mount socket was never closed: it kept holding seat 1 and
  the live mount's join was refused `room full`, making every dev room look
  permanently broken. The teardown is now the proven `net.room.reset()`
  (BlobBattle precedent, the pattern six other net games use; also clears the
  retry ladder). Two more wire subtleties, both the #2476 pattern ported: the
  challenger now **re-declares its pick on every roster landing** (a choice
  made while the socket was reconnecting used to evaporate and the host would
  wait forever), and roster `onJoin`/`onLeave` `reset()` the gate (a leaving
  challenger can't hang a waiting host; a new joiner's pick is fresh). Also
  un-blocked here: `relay/core.js` FORWARD_TYPES never carried `'pick'` — the
  relay silently dropped every challenger pick (#2476 found it for ViperPit,
  fixed centrally). Gates: part A2 leave-reset pins + the allowlist pins; live
  race proof `npm run ironringnet` (the pairing step is itself the teardown
  proof — with a leaking socket the guest never seats).
- **CLOSED by #1761 (item 5, first slice)** Guard crush — the cabinet now fights
  with the engine's `guardCrush` gauge (see Rules worth knowing): blocking is a
  resource, burst pressure shatters it into a punishable 46-tick stagger.
  Gates in Node + browser, `--mutate-crush` proves the drain gate bites.
- **CLOSED by #1785 via PR #1792** Input stun + air-escapable throws — the v2
  remainder ships in `src/engine/fighting.js`: mashing attacks fills a hidden
  `stunMeter`, and a full meter staggers you for 90 ticks — you cannot attack,
  while walking and stand-block still work; slow taps regen faster than they
  fill, and a clean hit or wear-off resets the meter. A throw that catches a
  controllable airborne victim is a grab with an escape window (a tap breaks
  it), not a guaranteed hit. Both are opt-in engine flags — VIPER PIT stays
  bit-identical — and the cabinet fights with them on (`inputStun: true,
  airThrow: true`, real fight + attract). Gates: `ironringcheck` part A —
  cabinet flags, mash-fills-stun, slow-tap regen, no-attack/still-blocks while
  stunned, wear-off + clean-hit reset, air-grab escape, determinism.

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
- `src/games/IronRing/stages.js` — 6 ports of call (palettes + neon layouts)
  plus a `midground` spec per stage (containers + crane / torii + lanterns +
  moon / skyline + girders + deck edge / furnace girders + glow disc + ingot /
  lantern strings + stall counters / monorail car + catenary) that
  `buildMidground` in render.js turns into silhouettes, so each stage reads as
  a place, not a re-tinted template. The CPU ladder maps each rung to its own
  stage (#11731 gap 4); `?seed=N` still pins the stage for replays (#1473).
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
  fallback, line variety, and that all six stages carry a distinct midground.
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
- `node scripts/ironringcheck.mjs --mutate-selecttap` — proven-fail for
  #13250: the flag restores the pre-fix lock-in (any tap confirms the default
  cursor), so the phone select-browse leg must go red (the first tap on cell 4
  launches as KADE).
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

- **CLOSED by #13250 (scout round 28, slot b)** the phone could not browse the
  roster — the select grid is canvas-drawn and the only tap path confirmed the
  default cursor, so a phone player was locked to KADE (the VirtualControls pad
  only renders during `play`). A tap inside another portrait now walks the
  cursor there (the browse the arrow keys always had), a second tap on the lit
  cell confirms with THAT fighter, and an off-grid tap keeps the old
  confirm-anywhere behaviour; the hint switches to the tap grammar on a coarse
  primary pointer. Gates: `ironringcheck` source pins + a 390×844 touch leg
  (tap cell 4 → cursor 4, no launch; second tap → fight as HYDE), with
  `--mutate-selecttap` proving the pre-fix lock-in bites.
- **CLOSED by #13250 (scout round 28, slot b)** stage music (round-27 gap 5) —
  six ORIGINAL beds, one per home stage, in the shared MUSIC table (header law:
  our own melodies, never a cabinet's; the fighting-game law holds — a motif,
  not a march, resting more than it plays, over a bass that carries the
  stage's character). The loop carries a per-frame contract: the bed rides the
  fight (`startMusic` is idempotent per track), and every other screen — pause
  and desync included — is silent. Determinism untouched: audio is
  presentation-only, scheduled outside the sim. Gates: `ironringcheck`
  six-stage/unique-bed/table pins + a leg (attract silent → rung-0 bed → pause
  silent → resume).
- **CLOSED by #11721 (scout round 27, slot e)** phone LANDSCAPE hid the two
  load-bearing labels: the pad's mode pill ("PAD · D-PAD") sat exactly on the
  round-timer plate at top centre and the collapsed ARCADE/PAUSE chip band sat
  exactly on both fighter nameplates — the clock and the names, invisible on a
  phone turned sideways (a portrait phone and desktop never saw it). Fixed in
  the scout session: `hudlayout.js` is one pure layout law (compact landscape =
  wide and short) that drops the timer plate below the top band and the
  nameplates below the bars; every other viewport keeps the #8088 seats.
  Gates: `ironringcheck` Node (the law per viewport) + a landscape browser leg
  that rect-tests the DOM chrome against the layout and pixel-reads the HUD
  canvas (digits at the new seat, old seat empty, names below the bars, bar
  ends empty), with the pre-fix seat pinned as the can-fail proof.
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

## Scout findings — round 27 (#11721, open)

Found playing IRON RING as a player — desktop 1280×720 with real keys, phone
390×844 and landscape 844×390 with trusted CDP touch, plus a motion probe —
slot e, 2026-12-27. The top gap (landscape HUD occlusion) was built and gated
in the same session (see the Honest-gaps bullet above). The rest live here,
deliberately NOT as "Honest gaps" bullets: this README's ladder contract is
zero open gaps in that section (#2569), so they wait for the polish pass
(#11731) instead of re-scoring the title. Gap 2 (the meter strips under the
pad glass) is now closed by that pass — gpu3090, 2026-12-26 — followed by
gaps 1 (PERFECT callout) and 3 (motion window) in the same pass.

1. **No PERFECT callout.** CLOSED by #11731 (polish pass, gpu3090): the
    engine's `createMatch` takes `perfectCall` (opt-in per cabinet — ViperPit
    stays off, its #1106 judge quotes already present PERFECT) and `koRound`
    shouts 'PERFECT!' when the round winner never took a scratch; FINISH!
    keeps its unconditional override. IronRing passes the flag at both match
    sites (real fight + attract). Gates: `ironringcheck` pins the flawless
    forceKO ('PERFECT!'), the damaged win ('K.O.'), the flag-off regression
    ('K.O.' at full HP) and the shell wiring.
2. **The meter strips ride under the phone pad glass.** CLOSED by #11731
   (polish pass, gpu3090): `hudlayout.js` gained a bottom law — portrait
   touch lifts the whole meter/guard/stun stack above the pad band (the
   `--vcpad-h` the pad publishes), compact landscape shrinks each stack into
   the dead-centre corridor between the margin clusters, and a landscape
   window that keeps a reserved band gets the same lift; desktop 1280×720
   keeps the classic H*0.9 seats byte-identically. Gates: pure law assertions
   per viewport + a portrait browser leg that rect-tests the DOM pad surfaces
   against the law rects, pixel-reads the guard steel at the new seat, and
   pins the pre-fix seat (stack y 707..788, under the pad) as the can-fail
   proof.
3. **Motion inputs are a hard 16-tick window.** CLOSED by #11731 (polish
   pass, gpu3090): `matchMotion` widened to window 24 / gap 12 (~0.40 s
   first-direction-to-button); the genre-speed fireball roll (150 ms per
   direction) now lands on both keys and touch. Gate: an `ironringcheck`
   motion pin rolls a 27-tick QCF at 9 ticks/direction and asserts the
   fireball spawns. The viperpitcheck golden stream was re-recorded for the
   change (seed 11 only; seeds 3/7 bit-identical).
4. **Three stages for a six-opponent ladder.** CLOSED by #11731 (polish
   pass, gpu3090): `stages.js` grew to six — SLAG FOUNDRY (charcoal +
   molten orange), LANTERN BAZAAR (teal dark + pulsing paper lanterns),
   TRANSIT DEPOT (blue-grey + a lit monorail car) — and the CPU ladder
   maps each rung to its own stage deterministically, so every matchup
   has a home ground. Gates: `ironringcheck` pins six stages, unique ids
   and wall palettes, distinct midground signatures, and the rung→stage
   mapping line in the cabinet src.
5. **No stage music.** Synthesized SFX only (hits, bells, jingles) — the
   original's stage themes carry half the identity. CLOSED by #13250 (scout
   round 28, slot b): six original stage beds + the per-frame loop contract
   (see the Honest-gaps bullet above).
6. **The ladder ends on a single champion card** (title + one matchup
   quote); no per-fighter ending sequence. CLOSED by #11731 (polish pass,
   gpu3090): every fighter carries an `ending` — three original beats in its
   own voice — and the champion screen now plays them as a sequence (one beat
   per ~2.5 s of world time, blip on each turn); any key or tap skips to the
   final beat, which adds the matchup quote and the exit prompt, and the next
   key returns the cabinet to attract. A new fight always clears the sequence.
   Gates: `ironringcheck` pure pins (three non-empty unique beats per roster
   slot, unknown-id safety) + a browser leg that wins the ladder, watches the
   beat advance on its clock, skips with a key and exits to attract.

## Scout findings — round 28 (#13250, open)

Found playing IRON RING as a player — desktop 1280×720 on real keys (attract →
coin → select → a real-key round 1 lost to the CPU, the tiers organic → forced
ladder wins → champion screen + the three ending beats → attract; the continue
leg: CONTINUE? with the countdown ticking 580→521, expiry → attract, and
credits at 0 skipping straight to attract), plus phone 390×844 on trusted
touch (tap coin → select → tap confirm → fight on the VirtualControls pad —
11 of 14 taps changed state); slot b, 2027-01-01. Two gaps were built and
gated in the same session (see the Honest-gaps bullets above): the stage
music (round-27 gap 5, the top open gap) and the phone select browse (the top
new find). The rest live here, deliberately NOT as "Honest gaps" bullets —
this README's ladder contract is zero open gaps in that section (#2569) — so
they wait for the polish pass:

1. **Mirror matches give P2 the identical palette.** VEXA vs VEXA renders both
   fighters in the same teal; SF2 inverted the challenger's colours so a mirror
   reads as two fighters. Touches local 2P and any net mirror pick.
2. **The desktop WATCH pill overlaps the P2 health-bar corner.** Readability,
   minor: the pill's rect sits over the bar's end cap — the fill still reads,
   but the corner ink collides.

Ruled out by play, not filed: the CPU tiers (the real-key round-1 loss is
organic play, not a bug), the continue countdown + expiry + credits-0 skip
(faithful arcade behaviour, pinned by ironringcheck's mutate-continue gate),
the phone fight pad (every control works at finger speed), the champion +
ending flow, and the attract demo. An empty `watchSfx` is watch-mode-only
evidence, not a gap. First slot-b round for this title.

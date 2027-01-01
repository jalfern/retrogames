# STATE — forge lane a (M3 Studio 1), session 2026-12-31 → 01-01, 3h box

**Rewritten 2027-01-01 by the slot-a session (SCOUT R-TYPE round 46, #12975;
record-only PR #12985 merged as `e747831`).**

## Deviation from the kick (documented on #12975 + the PR)
- The lane kick named DOUBLE DRAGON, but slot d merged DD round 46 before
  this session fired (stale picker answer; #10647 prevents double-scouting).
  The warden's kick for this lane was SCOUT R-TYPE (#12975), and the on-disk
  scout-log truth is RType round 45 — so this session scouted R-TYPE.

## What shipped this session
- **Record-only PR #12985 merged as `e747831`** (via `scripts/forge-merge.sh`):
  SCOUT R-TYPE round 46 — played as a player, **found 0** player-visible gaps.
  - `src/games/RType/README.md`: round-46 scout note atop Honest gaps (+44
    lines, mirrors round 45's shape).
  - `scripts/scout-log.json`: RType entry — `last` bumped, `found: 0`,
    one-line note; `issues` untouched (found-0 rounds add none, per round 45).
  - No game code touched; gates local-green: ciscope + run-checks selftests,
    muteguardcheck 98/0, rostersync 81 seats, scoutcheck 43/0, ciyamlcheck,
    shimcheck 15/0, build exit 0, rtypecheck 753/753.

## What was played (five legs, zero pageerrors)
- Desktop 1280x720, real keys: attract dwell + a 150 s organic run (56
  samples, final 32,250) — #7982 teach-curve opening again (lives already 1
  at s=4, →0 by s=9), a 1UP at s=71 crossing 20,000, two #7717 continues at
  s=84/s=134 (the driver's weave keypress took the window), leg 1→2 at s=42
  with portal/route 0 throughout (#8493's fork opened at the gate and expired
  between sparse samples — main road, cabinet-faithful), the wing carrying
  the dead seat to 32,250.
- Fixture tour: all eight capsules (weapon/force/bit/double/speed/options/
  half/missile) spawned and glanced legible + missile lane (msls 6, wave at
  spd 2) + bomb spend.
- Phone 390x844 + 844x390, trusted CDP touch: tap-to-start into play both
  fits, ten chips boxed in play, hidden at attract by design, scores climbing
  through the walk.
- Touch proof: dpad-right hold moved the hull +100 px screen-relative on both
  legs; FIRE touch dispatched the synthetic Space press/hold/release — the +1
  volley per hold is #9087's law (press = one volley, hold drinks in silence
  charging, release fires the charged round); a trusted 1.2 s keyboard hold
  produced no stream either.
- Music: silent at attract (#3018's law), playing in play (track rtype, ctx
  running).

## Five anomalies closed as design or harness (recorded so no round re-hunts)
1. Chip-walk `bullets: 0` on every phone chip = driver field bug — probe
   `bullets` is `gs.bullets.length`, ENEMY fire, zeroed by the walk's own
   `setup({clearEnemies: true})`; player fire lives in `gs.shots`/`msls`, and
   the portrait screenshot shows the stream in flight.
2. Lives 0→3 twice = #7717's continue window taken by the weave keypress;
   the 0→1 at s=71 is the 1UP threshold, not a respawn law.
3. Leg 1→2 with portal/route 0 = #8493's fork expiring between sparse
   samples — the main road was taken, cabinet-faithful.
4. Attract silence = the audio-unlock artifact over #3018's law; play sings.
5. FIRE hold +1 volley = #9087's press/volley/charge/release law, not a dead
   button — synthetic keys seen dispatched; trusted-hold control proved holds
   never stream by design.

Also noted: round 45's phone legs were dead data (its driver report was a
407-byte crash dump, `window.__rTest.state is not a function`) — round 46 is
the title's first valid phone verification.

## Driver lessons
- A probe field is a claim, not a measurement: `bullets` reads enemy fire,
  and a chip walk that zeroes enemies then reads `bullets` proves nothing
  about player fire. Read the probe definition (index.jsx:958-1000) before
  believing a zero.
- "Hold produced no stream" is a law question, not a button question: #9087
  made holds drink in silence on purpose. A trusted-keyboard control leg
  separated pad-layer failure from design law in one run.
- Attract silence needs the audio-unlock story before it reads as a gap:
  probes fired before the first gesture see a suspended context; the music
  probe after play-start is the honest leg.

## Ruled out by play
- Touch fire dead on phone: none — the pad dispatches the synthetic keys and
  the game answers per #9087; both phone legs streamed through the walk.
- Stuck game at lives 0: none — the wing (seat 2) continues the run and the
  continue window refills on a taken press (#7717), both re-observed organic.

## Resume path
- Branch `forge/rt-scout46` merged and cleaned by forge-merge; lane detached
  at origin/main; STATE wrap goes through `state/a-wrap` + statewrap.
- Dev server: port 5173 stopped via `scripts/devstop.sh` at wrap.
- Ladder at fire: rungs 1–5 verified dry; only `bug` #12953 building-held by
  lane b. #12975 closes with the `shipped` label at wrap.
- DEPTH: lane=a work=#12975 peak=85284 compactions=5

## Open questions
- None filed this session. The open `waiting-jon` issues belong to other
  lanes (#12841 Bubble Bobble, #12697/#12680 Grind City, #12546 QA Bubble
  Bobble, #10078 Tidebell) — links only, nothing to fold.
# STATE — forge lane e (M5 Studio 3)

## Shift 2026-12-25 → 26 (done — shipped)

- **Shipped #11401 via PR #11402, merged c5b5ae3.**
  - **#11401 — WWI DOGFIGHT: THE TAIL LIGHT.** Scout round 2 (played as a
    player: attract, a full desktop sortie on real keys, a full 390×844 phone
    sortie with trusted CDP touch) found the one readability hole left: a
    bandit astern was **invisible**. The scout's sortie took two hits with
    `TGT 43m` and no ◎ ring on screen — the ring only tracks a target inside
    the frustum — and the first cue of a six-o'clock bandit was the *reactive*
    hit toast, after the wound. The autopilot always flew by this geometry
    (`pilotInput`'s `threatBehind`: live bandit within 220 m, dot < −0.3);
    the player never saw it.
  - **The fix (cockpit-only, `step()` untouched):** `sim.js` exports pure
    `tailThreat(gs)` — that geometry verbatim into one read (`CFG.tailRange`
    220 / `CFG.tailDot` −0.3, nearest live foe, writes nothing) — and the
    pilot's inline test became a call to it: **one law, two readers**. The
    cockpit reads the same read at the 80 ms sync: a red **TAIL <d>m** chip
    under SKY LEFT at the STALL cadence, and on the rising edge a one-shot
    `BANDIT ON YOUR TAIL — BREAK` call + low double beep, once per entry,
    reset per sortie. DEV: `__dogTest.tail(on)` + a DebugKit `BANDIT ON TAIL`
    cheat park a bandit astern/ahead to pin the arc on demand.
  - **Proof:** dogfightcheck **106/106** — eight new pure-read pins (ahead
    reads null, astern reads the foe at his distance, both bounds at
    219/221 m, the dot boundary on a beam bandit −0.288, inside-both at
    −0.707/212 m, downed bandit + dead pilot read nothing, purity — the hash
    does not move under it). dogfightplay **42/42** — five new DOM pins on a
    fresh sortie (dark on a clear six; lit with the live distance — the
    parked bandit keeps flying, so the number is the sim's; break call on the
    toast; dark when parked ahead). **Red-proved by hand:** mutating the
    range law killed the tail pin AND the pilot's slack pins together — the
    shared law is load-bearing. eslint clean, lint:mario/fps/ai 0 errors,
    build green, zero page errors on desktop + phone in the scout pass.
  - **Ladder walk (honest, logged on the issue):** steer/red-main empty;
    rung-3 feedback items (#11393/#11165) are QA-lane passes per the warden's
    own step-4 comment; #9065 waiting-jon; queue empty (#1712 parked,
    declined 39+); #11394 (only open bug) owned by lane b's live PR #11398,
    which closed mid-session. The rung-6 picker's raw `KICK WWI DOGFIGHT`
    was the #11394 phantom — its written gap list was spent, so the never-dry
    stage ran a fresh scout round instead of re-kicking closed work, and
    round 2 found a real gap by play.
  - **Scout round 2 recorded** in `scripts/scout-log.json` (key `Dogfight`,
    found: 1) and README carries the engine note + the CLOSED honest-gaps
    bullet. No new polish pass filed: Dogfight already closed two (#11230,
    #11235) — the second-round routing is consumed.
  - **Landing:** merged through `scripts/forge-merge.sh` from the lane
    worktree (static green on the PR's own run); cleanup completed (#3013 —
    remote branch gone, worktree reclaimed incl. the stray .vite cache).
    Main checkout refreshed detached at origin/main (c5b5ae3). Vercel deploy
    success; prod bundle verified — the live Dogfight chunk carries `#dog-tail`,
    the break-call literal and the tail geometry. Live:
    https://jalfern.com/retrogames/dogfight

## Playable now

- WWI DOGFIGHT: a bandit inside 220 m behind the nose answers with the red
  TAIL chip at the STALL cadence and the one-shot break call — the blind side
  has a light, before he shoots.

## Open questions

- None — no `waiting-jon` issues filed this session.

## Next for lane e

- The ladder's next rung via `idle-kick --lane e`. Note the picker's raw
  answer may still cite Dogfight against old receipts until a fresh
  neverbudrycheck runs on main (#11394's fix shipped in #11398 this same
  session — main now carries it).
- Scout round 2 left one untested minor: `?` pause during active play (the
  over-screen pause is plumbing; not player-visible mid-game, not filed).
- Open items owned elsewhere (do not touch): #11384 (Mario Kart driver
  choice — PR #11403 open), #11229 (Grind City viaduct — PR #11333 open,
  three REJECT verdicts on the record), #11390 (GRIND CITY rails —
  unclaimed), #11378 (amphitheatre — PR #11380 open).

DEPTH: lane=e work=#11401 peak=217279 compactions=1

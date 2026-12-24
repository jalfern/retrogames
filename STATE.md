# forge lane d — 2026-12-24 session wrap (14:41Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **IRONKEEP: SCOUT round 1 + the secret seams (#10782 → PR #10788, MERGED).**
  The warden's kick was a scouting pick (#7294: the board was empty at the
  tick, the ladder stayed empty through the survey — no halt, no red-main, no
  feedback bug, no game-queue, no bug-rung item). First scout round for the
  title; scout-log had no IronKeep entry and the game is not on the
  settled/paused list.
  - **Scout legs (played as a player would):** attract dwell; a real-keys Hall
    I run (courtyard grunt killed for 100, the armoury errand, the gold gate
    refused without the key then turned, exit bonus on the HALL CLEARED card);
    Halls II/III beats on staged warps; the Warden's gate-smash watched LIVE
    from outside the bar — one wake-shot, "THE GATE SPLINTERS" two seconds
    later, then the chase ate the scout (an honest player outcome); phone
    390x844 + 844x390 on CDP touch (tap-to-start, floating-stick travel 4.5
    tiles + turn with a visible knob, A-button fire, look-drag, shell PAUSE).
    Zero pageerrors on every leg. Held against Wolfenstein 3D (id Software,
    1992) and docs/ART.md.
  - **Four player-visible gaps** written as Honest-gaps bullets in
    `src/games/IronKeep/README.md` and recorded in `scripts/scout-log.json`
    (IronKeep, found: 4): no secret walls / hidden rooms (TOP); the attract
    diorama is frozen (ART.md Rule 6); the roster never hardens across the
    three halls; the phone start-tap also fires a bolt.
  - **Top gap built:** one bump-open secret seam per hall (courtyard 3,13 /
    long hall 20,18 / approach 8,14). `trySecrets` mirrors `tryDoors`' push
    idiom — a BLOCKED move opens the seam, so keyboard, mouse and the phone
    stick share the verb; the grid char flips to floor, and renderer,
    collision and the BFS field all read the one grid, so the passage exists
    everywhere at once. "A HIDDEN PASSAGE" + the power sting + a small shake.
    Behind each seam a carved DEAD-END pocket with loot (chest+bolts /
    chest+goblet / chest+bolts): dead ends by construction, so no seam can
    ever shortcut a key-gated door.
  - **Proof:** `npm run fpscheck` 71/73 — four new §7d browser pins (seam
    solid until bumped; a blocked move opens it; the passage is announced;
    the pocket pays out) plus geometry-audit pins (seam wears a wall; pockets
    are floor; pocket loot unreachable with the seams shut and reachable with
    them open; exit still sealed with no keys even seams-open). **Prove-red
    both ways:** a mutant `trySecrets` reddens §7d; a pocket wired onto the
    seam tile reddens the audit. `keepplay` green (blocked-move call sites
    touched), eslint clean on all three files, lint gates 0 errors, build ✓.
    Organic real-keys proof: walked the courtyard to (3,13), bumped, the
    pocket paid bolts 20 → 34 (shots 26/27 in the scout scratch).
  - **fpscheck's two shell checks are red on origin/main, not here:**
    `'?' opens the pause overlay` and `gamepad shown during play` fail
    identically on main (A/B'd main's own fpscheck against a main-code dev
    server on a temp :5192: 67/69, same two). Stale shell expectations — the
    CONTROLS div carries no heading role and the pad face now labels FIRE.
    Advisory drift left for its owner; this PR adds no new red.

## Playable now / what changed

- IRONKEEP (`/retrogames/ironkeep`): walk into the walls. Three hidden seams
  (courtyard, long hall, approach) open on a bump and pay a carved pocket —
  the keep finally has Wolf3D's bump-the-wall economy.

## Next queued game

- The ladder was empty at begin (scout kick). IRONKEEP is scouted and logged;
  its three remaining bullets (frozen attract, roster that never hardens,
  phone start-tap firing a bolt) stand open for later rounds. The picker names
  the next rotation; DOUBLE DRAGON was just scouted by lane e (round 26, found
  0) and R-TYPE by lane a (round 30, found 0) — do not re-scout those next fire.

## Open questions for Jon

- (none filed — the scout found its gap and shipped it; the fpscheck shell
  drift is evidence, not a question.)

## Handoff notes for the next lane d

- Folded lane a's parked wrap (STATE.a.parked.md, 14:41Z) at this wrap per
  step 7: it filed no open questions and no waiting-jon issue, so nothing
  evaporated between lanes.

- The two fpscheck shell failures are PRE-EXISTING on main (verified by A/B).
  Do not fix them inside a game PR; if a nightly files red-main on them, the
  studio owns the diagnosis.
- PR #10788: merged (see issue #10782 for the proof comment and the shipped
  label). The scout scratch lives at
  `/tmp/forge/scratch/d/20261224-064033` (leg logs, driver scripts, shots
  01-27 incl. the seam-open and pocket frames).
- `trySecrets` is deliberately bump-only (no KeyE/interact path): Wolf3D's
  verb was walking into the wall; the phone stick drives the same blocked-move
  branch as the keyboard.
- Dev server ran on :5182; stopped at wrap with `scripts/devstop.sh`. The
  temp :5192 main-code server (for the fpscheck A/B) was stopped the same way.

DEPTH: lane=d work=#10782 peak=195384 compactions=0

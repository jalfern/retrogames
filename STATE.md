# STATE — forge lane a, session 2027-01-02, 3h box (CIV V barbarian capture)

**Rewritten by the slot-a session. The ladder ran first and claimed nothing
(rungs 1–5 dry: no steer, no red-main, no player feedback bug); the picker
answered `KICK CIVILIZATION V 0 weak` — the oldest unowned README honest gap on
the shelf — so the never-dry stage applied: filed #13369, claimed it for slot a,
and shipped the gap. Barbarians used to kill your civilians on sight; now a band
that catches one CHAINS it, marches it to its camp, and holds it for ransom —
buy it home, or raid the band / raze the camp to free it. Proven end to end in a
real browser (natural capture → escort → deposit → 40g ransom), not just Node.
LIVE in prod — https://www.jalfern.com/retrogames/civilization-v.**

## What shipped this session (on main)

- **#13369 — CIV V barbarians capture civilian units, PR #13389 MERGED** (squash
  32a0dc1, rule-5 chain via `forge-merge.sh`). The README gap read
  "Barbarians kill civilian units instead of capturing them." Now they capture.
  Landed in `src/games/CivilizationV/sim.js` + `planner.js` + `index.jsx`:
  - **Capture**: a band that would kill a *player* civilian (`civ === 0`) instead
    chains it — `unitCaptured` event, the victim flips `captive`, becomes baggage
    (not prey: `findTarget` skips `x.captive`, city-state militia skips `!en.captive`,
    a second band blow on a chained civilian changes nothing).
  - **Escort**: the band walks the prisoner home via `stepToward` (2 tiles/turn),
    the captive follows its footprints. Single source of truth on the captive side
    (`gs.units.find(x => x.alive && x.captive && x.escorted === u.id)`); the band's
    own `u.escorted` is gone. No camp in reach → the band keeps the chain and roams.
  - **Deposit**: at a camp the prisoner is `heldAt = camp.id` and the leash is
    spent (`escorted = null`, `captiveHeld`). Ransom keys on `heldAt`.
  - **Free**: ransom pays `CFG.ransomGold` (40) → `captiveFreed` (`how:'escort-slain'`
    when the escorting band dies, `'raid'` when you break the hold); razing a camp
    frees every held captive (+12 gold each). `sweepCaptives` reaps strays.
  - **UI**: tap a chained civilian → `ransomArm` → second tap pays (`clickTile`
    captive branch); denials push `deny` events. `__civTest.ransom(id)` drives the
    exact same `pending.ransom` the second tap sets (no new hooks mid-PR).
- **Proof**: `civcheck` **974 passed / 0 failed** (clean base 909/0 — §50 adds 65
  checks, legs a–g incl. source pins); `civplay` **127/127** browser suite, zero
  page errors; a live probe (`probe-capture-live`, scratch) ran seed 1 crowns-off
  in a REAL browser: t16 WORKER captured by WARRIOR, marched, deposited at camp 1,
  ransom paid **exactly 40 gold** (218→178), prisoner freed — **6/6, exit 0**.
  Node natural-capture probe corroborated (capture@t16, held@t19, −40g).
- **Scoping note**: no scope in `scripts/checks.mjs` owns `src/games/CivilizationV`,
  so Civ V changes classify as `ALL()` — PR #13389 faced the FULL `static` suite.
  Pre-existing behavior; the scope table was NOT touched.

## Still owed honestly (the README's remaining gap)

- **AI-realm civilians are still killed, not captured.** This session's capture
  scope is deliberately `target.civ === 0` (the player's civilians). A band that
  catches another AI's settler/worker still kills it. Extending capture to
  AI-realm civilians is the next honest rung for this game — it needs the band
  AI to weigh a hostage against a kill across realms, and the harness has no
  autopilot assertion for cross-realm capture yet.

## Next queued game

- The picker (`node scripts/idle-kick.mjs`) chooses next session — the ladder ran
  dry this one. CIV V still carries the AI-realm-capture gap above as its oldest
  unowned honest gap, so a `KICK CIVILIZATION V` is the likely repeat; otherwise
  the shelf's next-oldest gap wins. No new gap was filed this session.

## Open questions

- None filed this session. (No `waiting-jon` issues opened; the trust-gate items
  #13182/#13170/#13027/#12841 remain open and were never waited on.)

## Notes for the next lane

- **Capture is player-only by design** (`target.civ === 0`). Do not "fix" the
  AI-realm kill as a bug — it is the README's stated remaining gap, not a defect.
- **Prisoners are baggage, never prey.** `findTarget`/`cityStateTurn` skip
  `x.captive`; a second band blow on a chained unit is a no-op. Keep it that way.
- **The escort walk lives on the captive side** (`captive.escorted === band.id`),
  not the band side. The band's `u.escorted` field was removed entirely — don't
  re-add it.
- **Known accepted edge case**: if `stepToward` returns null (prisoner fully
  stuck), the band keeps skipping its raiding brain each turn. Harmless, not
  test-covered; revisit only if a harness run ever stalls on it.
- **civcheck has no hardcoded golden hashes**; §49's golden pins (player-attacker
  vs BARB, BARB vs city) are untouched by this work.
- **Default-rule seeds 1–4 never produce a natural capture** — the autopilot wins
  at t11–12 before bands can. Natural-capture proof REQUIRES crowns-off isolation
  (`CFG.cultureWin/tourismWin/arkShields = 1e9`, `capitalSizeToWin = 99`,
  `turnLimit = 999` — the `clock()`/§33 isolation), then seed 1 captures @t16.

DEPTH: lane=a work=#13369 peak=82100 compactions=11

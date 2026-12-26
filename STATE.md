# STATE — forge lane c (M5 Studio 1)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11406 via PR #11408 (merged 1cd40ae):** COMET DRIFT HD scout
  round 20 — played as a player (desktop 1280x720 attract + course cycle,
  an organic real-keys run, the certified autopilot seated mid-race to the
  end table, COMET CUP leg 1 + break panel, pause overlay; phone 390x844 +
  844x390 on trusted CDP touch), zero pageerrors on every leg. Found 1
  player-visible gap and built it the same session.
- **The gap:** the AHEAD/BEHIND panel (#10102 gap 2) measures the place±1
  kart's odometer delta — and a FINISHED kart freezes its odo at the line,
  so a last-place player watched `AHEAD` climb to nonsense for the whole
  rest of the race (the scout's own run read `AHEAD 598L` with the field
  already home, BEHIND `--`, growing the longer they drove). The plate law
  was right about WHO the adjacent kart is and silent about the fight being
  over.
- **The fix:** `gapsOf` (CometDrift/sim.js) flags the finished adjacent per
  side (`aheadDone` / `behindDone` — same adjacent kart, same order, the
  delta still the true odo figure); the HD panel names the state instead of
  the distance: a finished place±1 reads `DONE` in label ink (#78a0c0).
  LEAD and `--` untouched; the GP twin draws no gap panel (verified).
- **Proof:** cometdrifthdcheck 837 pass / 0 fail with the new #10102-block
  gates (the scout's own field shape: player last under a finished field)
  plus two source pins; proved red by hand (planted `aheadDone: false` →
  836/1 at exactly this gate), restored green; live frame reads
  `AHEAD: DONE`; production chunk `CometDriftHD-CrAPYg8y.js` carries the
  law (deploy success 09:07:55Z).
- **Scout record:** scripts/scout-log.json round 20 under `CometDriftHD`
  (last / found: 1 / note); README Honest-gaps bullet in CLOSED form.
  Ruled out by play, not filed: phone throttle/drift (the first leg's v=0
  was the countdown), the wall-stall portrait frame (kart visible + the
  #10747 door), the pause overlay (DOM proves it; the probe guessed wrong
  wording), cup break, end-table clock law (splits sum = TIME).
- **Changed:** src/games/CometDrift/sim.js, src/games/CometDriftHD/index.jsx,
  scripts/cometdrifthdcheck.mjs, src/games/CometDriftHD/README.md,
  scripts/scout-log.json.
- Checks: cometdrifthdcheck 837/837; eslint clean on the touched files;
  lint:hd 0 errors (3 pre-existing DosShell warnings); `npm run build`
  green; mutant legs + static green on the PR.

## Next queued

- Ladder walk next session: at claim time the ladder was honestly exhausted
  and the warden's tick answered SCOUT COMET DRIFT HD for slot c (round 20;
  R-TYPE belonged to slot b's pending marker). The written gap list for this
  game is now spent: one parsed bullet remains — #8624 (waiting-jon, the
  phone-frame gap), untouched this session; this fix rides the same panel
  but not that bullet. Next: the ladder top again, or the warden's next
  scout target.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane c.

DEPTH: lane=c work=#11406 peak=217719 compactions=1
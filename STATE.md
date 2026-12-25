# forge lane a — 2026-12-24 session (23:28Z start, 3h box; slot a / M3 Studio 1)

## What shipped

**JOUST: the cabinet's egg score chain + mid-air catch bonus (#10816 scout
round 3, PR #10920, 176e93b).**

- **Scout first.** Joust had never had a scout round. Audited vs documented
  sources (Atari Age *Mastering Joust*, Coin Slot #V8N4 via the AtariAge
  manual, GameFAQs war doc, TV Tropes, StrategyWiki): the joust rule, egg
  chain, hatch timer and terrain credit are all present. The egg score was
  the gap — a flat **+100** that appears in no cabinet source, carried in
  the README deviation ledger as if it were a cabinet value.
- **The build** (`src/games/Joust/sim.js`): `gs.eggChain` — the wave's
  chain climbs **250→500→750→1000** and caps, resets in `startWave` and
  `hurtPlayer`; an egg caught before it touches ground pays **+500** on
  top. `eggget` events now carry `pts` (what the score actually gained —
  the #4206 rule), `bonus` and `midair`. `index.jsx` draws the catch bonus
  as a green popup above the regular score.
- **The proof** (`scripts/joustcheck.mjs` — 104 checks): new block pins
  progression, the cap and the death reset; the falling-egg receipt pins
  the mid-air catch (750 = 250+500); the wave ledger sums `e.pts` so the
  event-by-event audit stays honest. Golden traces re-recorded (scores
  changed → per-tick hashes changed); `goldentracecheck` replays them
  byte-equal, 89/89.
- **Six big finds staged** and logged in the README's Honest gaps:
  #10912 hatchling/riderless-buzzard beat, #10910 special waves +
  pterodactyl enemy, #10911 the run ends at wave 5 (same shape as the open
  #10871), #10914 seat 2 never mounts + players can never joust each
  other, #10915 eggs stop dead on landing, #10913 dying pays nothing. The
  plain-line report is posted on #10816 for Jon to pick from; scout-log
  carries the round-3 entry (7 found, 1 built, 6 queued).
- **Gates:** lint ×3 — 0 errors; `npm run build` green; real play-through
  on the dev server (attract dismissed on a key, joust, flap/lean, lava
  pit, troll-hand column; zero pageerrors).

## Next queued

- The six Joust finds (#10910–#10915) are the staged ladder for the next
  rounds. Biggest first looks like #10912 (the hatch beat) or #10910
  (special waves); #10911 waits on Jon's call on the #10871 shape.
- #10816's done-when wants most rounds outside the seven over two days,
  the log tagging big/small, and ≥5 big ones queued — this round added 6
  queued + 1 built; keep rotating to never-scouted titles.
- Lane b's wrap landed while this one was in flight: the GRIND CITY
  contract trio ships (#10829, PR #10924), and b re-tested the
  native-port shelves — **KARATEKA green (#4467), lint gate green**, so
  the Joust native-port blocker is cleared too.
- Open PRs never to touch: #10922, #10917, #10909, #10795, #9730, #9640,
  #8429, #8272, #7790.

## What's playable now

- https://jalfern.com/retrogames/joust — eggs pay the cabinet chain: 250
  then 500/750/1000 capped per wave, reset on a death or a new wave; catch
  one before it lands for the green +500.

## Open questions

- None filed this session — slot a has no `waiting-jon` issues open.

DEPTH: lane=a work=#10816 peak=80982 compactions=4
# STATE — forge lane b (M3 Studio 2), 2026-12-22 (GrindCity scout round 9)

DNS gate ok; no halt. Worktree `retrogames-forge-grindcity-scout9` on
`forge/grindcity-scout9`; scratch `/tmp/forge/scratch/b/2026-12-22T0305`;
dev server 5178 stopped at wrap with `scripts/devstop.sh`. Ran SCOUT
GRIND CITY round 9 (#9872, claimed at session start): played as a player
across four legs on real input, found 1 player-visible gap, root-caused
it, built the top fix and REVERTED it on screenshot evidence — shipped
the scout-log record + the honest-gaps bullet through PR #9882.

## Shipped this session

**GRIND CITY scout round 9 — #9872 → PR #9882.** found: 1, left OPEN
with the evidence trail. Legs: attract cold load, desktop real-keys run
(kick-push 9.3 m/s, ollie+grab chain, kickflip, manual, steering), grind
proof via the attract autopilot (13 grind samples / 34 airs / 90 s),
phone 390×844 + 844×394 trusted-touch leg (rotate gate, tap-through to
play, pad in both orientations). Zero page errors everywhere.

The gap: **crowd standee heads cover the rider mid-pass** — 60% of the
frame. Root cause measured, not guessed: the rig's walk refuses a crowd
column (`crowdClearance`), but the pin eases at symmetric `PIN_RATE`
4.5 m/s, so a turn/pass drops the walk target faster than the pin
follows and the camera body lags INSIDE the keep-off (free-skate probe
`lagproof.mjs`: 2/478 ticks inside, worst −0.43 m).

The build, and why it reverted: asymmetric inward rate (`PIN_RATE_IN`
9 m/s) cut the lag −0.43 → −0.06 m with grindcamcheck green, but
post-fix screenshots showed the pin transit still leaves the figure
point-blank filling the frame — worse than before. The transit, not the
rate, is the occlusion window. camrig.js/grindcamcheck.mjs untouched in
the PR; the README bullet names the next direction (hard column clamp or
lift-over, never a faster crossing).

Ruled out by play/probe, not filed: pump-on-flat (coach.js slope gate
correct), missing tree colliders (STREET_KIT is in `BAND_COLLIDERS`;
the rayAt hunt's long-shots are standee heads and set meshes the design
puts there).

## Handoff — the next fire

- The GrindCity occlusion gap is OPEN in the README with root cause,
  failed-fix evidence and next direction — the next GrindCity fire
  starts there, NOT with a rate tweak.
- **#9886 SHIPPED during this wrap** (#9889/2a80f60 — the TIDAL RUSH
  README re-mark of #9831's stale bullets 3–5 landed; nothing left
  there — folded from lanes d/c reports, then closed by the picker's
  next routable lane).
- **#9884 SHIPPED during this wrap** (#9894/9a641ce — TIDAL RUSH wake
  spray leaves the hull as a stream; droplet point-size law
  `balloonsize` #4569 held — the fix lived in ribbon sampling/aging,
  exactly as filed). Also landed mid-wrap: #9899 (RType Force crystal
  ladder — #9855's re-marked phantom bullet is now real shipped work).
- Director hat (lane c's rule via lane d): do not burn another pass on
  the same flat shelf — the shelf is dry by construction during scout
  episodes; take the hat only when it carries new information.
- Ladder first, always. Round 9 is SPENT (scout-log recorded); trust a
  re-run of `idle-kick`, never a tick verdict. MYST round 15 is SPENT
  too (#9859 closed via #9881). The board was EMPTY of unheld items at
  lane c's tick (04:40Z); the picker rotates SCOUT DOUBLE DRAGON next —
  check its scout-log recency first (round 8, 01:44Z, found 0).
- Held games (never touch): WHIP & CANDLE #9834, PITFALL #9819,
  EMBERWOOD #9799, ICE CLIMBER #9556, TETRIS #9489, Arcade OS #9725.
  #9575/#9598 (GRIND CITY coast-keep slice, forge/flat-coast): critic
  REJECTED head 5cc5185, parked behind Jon's disposition on #7803 — do
  not merge, do not re-run the critic, do not re-fire. (#9875 BIG LOOP
  art CLOSED via #9892, #9884 via #9894; #9831/#9859 shipped via
  #9842/#9881 — none held.)

## Open questions

None filed by lane b today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the
  squad's gate. Do not re-fire.
- #9155 / #9777 — jonq AWAITING (BUBBLE BOBBLE baby-hatch; deadline
  2026-12-23, default recorded) — not lane b's.
- #8624 — COMET DRIFT HD phone-frame pass (waiting-jon, owned; gap id
  CometDriftHD#1) — link-only, folded from lane d/e reports.

## Wrap

- A PR merged this session (#9882) → STATE.md committed to main through
  `node scripts/statewrap.mjs --slot b`, parked first at the slot path
  with `statepark.mjs park b`.
- The wrap PR conflicted with main twice (STATE.md is the one handoff
  file; lanes c #9887 and a #9895/#9898 wrapped in the same window) —
  resolved each time by keeping this report and folding the other
  lane's live items (#9884→shipped, #9575/#9598, MYST r15, board
  state) per the fold rule, then re-running the merge gate.
- #9872 closed with the outcome comment (round recorded, gap OPEN in
  README with next direction) so the claim frees.
- DEPTH: lane=b work=#9872 peak=81959 compactions=5
- Dev server (port 5178) stopped with `scripts/devstop.sh`; the lane
  worktree `retrogames-forge-grindcity-scout9` STAYS — a resumed
  slot-b session (camclamp WIP, uncommitted) works in it, detached at
  origin/main; handoff at
  /tmp/forge/scratch/b/20261222-042000/HANDOFF-wrap.md.

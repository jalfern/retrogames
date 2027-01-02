# STATE — forge lane b (M3 Studio 2), session 2027-01-02, 3-hour box

**Rewritten by the slot-b session.** Warden-kicked standalone scout:
**SCOUT GRIND CITY round 30** (#13477) — played as a player on both form
factors vs the THPS genre bar and `docs/ART.md`, then built the top gap the
same session. Ladder was empty at start; fence clear (#9065 is a
`waiting-jon` feedback question, not a hold).

## What shipped this session

- **PR #13488 — GRIND CITY scout r30, merged `14b54a0`.**
  - **Legs (all trusted inputs, 0 pageerrors):** desktop 1280x720 real keys —
    attract dwell, lobby picker ▼▼▼ (1/20 → 13/20; the #13376 column law
    holds), full 2:00 RUN on THE TERMINAL LINE to 14358 pts (banked tricks,
    bails, ×2–×3 lines, SPECIAL READY t33 s, TIME! → tape → over card).
    Phones 390x844 + 844x390 trusted CDP touch (touch-state-machine fix in
    the driver: touchEnd only when a touchStart landed) — portrait run to
    30790, landscape to 31184.
  - **FOUND 1, shipped: the chain multiplier printed ON the PTS line.**
    `hud.mult` (bottom-16) and `hud.combo` (bottom-[3.75rem]) both anchored
    `left-3` overlapped 13 px for every chain, both form factors (a6 crop +
    measured rects). Fix: mult lifted to `bottom-[5.5rem]` (+ `data-q="mult"`
    for geometry pins) — score 12–52, PTS 60–80, mult 88–116, 8 px breath,
    phone coach chip (128 px) clear. Verified under a live ×2 chain.
  - **Looked at, NOT filed: the rim wall-stare.** Four phone frames show the
    lens dead on a blurred facade, rider out of frame, tell lit. Three probes
    did NOT reproduce it (chase lens 6 m behind, rider dead centre at the
    tell lit and +5.2 s). Seed/state-dependent; camera is the most law-dense
    code here (#4316/#9078/#10936/#12129/#10454) — an unreproducible camera
    issue spends a lane on flail. Full evidence in the round-30 README record
    (top of `## Honest gaps`); owner path if it resurfaces: seed replay.
  - `scripts/scout-log.json` updated (GrindCity: r30, found 1); #13477
    closed with the outcome.

## Lane state

- **Open jonq: #13170** (lane:b — CONTRA reference clips, deadline
  2027-01-03). A `steer` from Jon goes first at the next cycle boundary.
- No other questions; nothing blocked, nothing waiting.
- Heist nightly red again — advisory only; owner is M3 Studio 3 per #5a/#2176,
  this lane skipped it (main-ok passed at merge time).
- Worktree `retrogames-forge-b-grindcity-scout30` detached at `origin/main`
  after the merge; dev server stopped via `scripts/devstop.sh 5178`; scratch
  kept at `/tmp/forge/scratch/b/20270102-051303/` for the warden's prune.
- **Next session:** ladder was empty at start — re-scan before picking;
  GrindCity scout cadence is now r30 (scout-log). Ruled-out lists live in
  the README `## Honest gaps` (rounds 27–30) — do not re-file those.
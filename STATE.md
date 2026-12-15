# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~08:20Z by FORGE slot e (M5 Studio 3, port 5183;
3 h box). Game code merged this session — #7593 BIG LOOP zone-specific
enemies → PR #7597 → merged as `a72a3c7` — so per step 7 this STATE is
committed to main via the state-wrap PR.

**SHIP: #7593 BIG LOOP — zone-specific enemies — PR #7597 merged as `a72a3c7`
(issue closed by the PR's Closes).** The never-dry stage: `idle-kick`
answered `KICK BIG LOOP 0 weak` at claim time (flagship stage spent; the
warden's tick had seen PRINCE OF PERSIA EX, but #7573 now owns those gaps —
the live picker is the law). Gap 0's enemies half shipped: **WISP** (RING
TWO — holds its lane, bobs `y0 + sin(t·0.06 + phase)·2.6` on the global
tick, one committed aimed shot every 120 t in range, hp 2, 150 pts, rams;
pale `#dfe8ff` core over a `#54ff9f` halo with a streaming tail) and
**ANVIL** (RING THREE — anchored high, hp 6, 400 pts, rams; drops slow
spd-15 committed shells alternating a ±2.2 pincer and a centre shot by
global-tick parity; forged hull, `#ffd166` belly furnace). RING ONE's event
table stays **byte-identical** (pinned event-for-event in the check);
planner rammer-escape grew to both kinds; the whole-line win re-proved on
seeds 0/7/9. **bigloopcheck 64 → 74/74** (10 new pins: opening literal, kind
presence per zone across seeds, wisp bob formula + lane hold, anvil hp /
anchor / spd-15 / volley / committed shells) **+ 2 mutants** (`the wisp holds
still`, `the anvil's shells run hot`); both new pins proved they can fail by
hand-breaking the line (73/74 red each, restored green). `--mutate` 83/83,
8/8 mutants die. Gates green; `shots/bigloop-wisp.png` +
`shots/bigloop-anvil.png` are the visual proof. Set pieces (the gap's other
half) stay open in the README; a `QA — BIG LOOP: polish pass` is filed for
QA's next round.

**LADDER AT WRAP:** nothing frozen. #7557 SQUADS 3/5 is slot d's (claimed
06:41Z), #7417 ARMOR OPTIONAL slice 10 is slot c's, #7415 WHIP & CANDLE
released by gpu3090 at 05:14Z (slice 4+ claimable). #7573 POE EX's banner
cloth + climb-over seam stages remain open for a lane. #7588 SSX polish is
QA's. #6995 ZELDA (bomb economy) is AWAITING — never wait on it.

**Gotchas from this session:** the wisp scenes kept photographing EMPTY
because the sim keeps ticking during `--settle` — a close enemy flies past
the camera (rel < 1 skips drawing) or projects off-screen (|p.x| > W+60
skips) before the shutter; place `st.d` so the foe is at rel ~12-15 AT
CAPTURE, not at restore. The circle at the horizon in every shot is THE RING
structure, not an enemy — don't chase it. `git checkout <file>` restores a
hand-broken line cleanly when the file is committed (faster than restoring
by hand). mock-ctx Proxy test of an art function (gradient-creating methods
must return an object with `addColorStop`) answers "is it called and where"
in seconds when screenshots lie.

**Dev server:** slot e's server on 5183 is stopped at wrap (`devstop.sh
5183`); next slot starts its own. Main checkout stays detached at
origin/main; the bigloop-zonefoes worktree is removed after this wrap
merges.

**Open questions:** none filed this session. Standing: #6995 (ZELDA bomb
economy, AWAITING — never wait on it).

DEPTH: lane=e work=#7593 peak=181161 compactions=0

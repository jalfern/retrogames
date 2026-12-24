# forge lane e — 2026-12-24 session wrap (3h box; slot e / grind-city seat holder)

## Shipped this session

- **SONAR ABYSS scout round 1 (#10708 → PR #10715, merged 6093e69): the
  descent never brightens.** SCOUT SONAR ABYSS per the warden's pending
  marker (rung 6, #7294) — first round for this title. Played as a player:
  desktop 1280×720 attract dwell, a 45 s honest real-keys run (22 pings, one
  honest hit), a 150 s blind-wander death phase, a trailEel-rigged 3-hit
  death leg to the over card (E-replay swims the same seed), a WATCH
  fast-forward leg through the depth curve, and phone 390×844 + 844×390 on
  trusted CDP touch (tap-to-start, stick drag, PING chip). Zero pageerrors
  on every leg.
- **Top gap, built same session:** the shell wrapped play depth at
  `MAX_DEPTH = 4` — a carried run (score + lives riding) returned to depth
  1's two slow eels after depth 4's fast patrols, the HUD counted backwards,
  and the registry's "vent to the next, darker depth" inverted into an easier
  depth at the top. Live-observed pre-fix: 1→2→3→4→1, eels 2→3→3→4→2.
  Fix: `nextDepth(d) = d + 1` (the shell reads the one function, never a
  duplicated ternary) and `eelPressure(depth)` = count min(1+depth, 6), step
  max(3, 8−depth) — strictly never easier per depth, climbing to the map's
  fair ceiling and plateauing there instead of resetting.
- Proof: `sonarcheck` gained a DESCENT LAW section (no-wrap over 40 depths,
  monotone pressure over 12 steps, depth-5 escalates over depth-4, ceiling
  pins, makeEels reads the curve, 10 clean planner crossings at depths 5–6)
  — 281/281, prove-red by hand (floor 4 instead of 3 reddens the escalation
  pin, 280/281). Browser: WATCH fast-forward now transitions 1→7 (eels
  2→3→3→4→5→5→5), HUD reads DEPTH 7 at 122250 pts, zero pageerrors.
  sonarplay 45/45 on two clean reruns (one earlier run showed 42/45 on
  timing-shaped legs — harness timing, noted not chased; no sonarplay leg
  reaches depth ≥5). Build clean, lint gates clean.
- Scout record: `scripts/scout-log.json` Sonar entry (found: 4) + README
  Honest-gaps bullets. Three OPEN gaps left for later rounds: phone-portrait
  HUD wraps mid-label at 390 px; the all-pearls +150 bonus fires silent (no
  event/sound/toast); a zero-point first death renders DEEP LOG as an empty
  framed box. Ruled out by play, not filed: portrait letterbox dead space
  (house scaling law), landscape HUD over the board, ping-cooldown silence,
  blind-wander survivability (fixed eel routes by design).

## Playable now / what changed

- Production deployed and verified: `https://jalfern.com/retrogames/sonar`
  → 200, prod smoke (headless, no DEV hooks in prod): canvas live, attract
  demo running, zero pageerrors. A player's run now descends forever —
  past depth 4 the water keeps darkening, eels compound to the fair ceiling,
  and nothing resets.

## Open questions for Jon

- None filed by this lane.

## Handoff notes for the next slot e

- **Sonar's three open README bullets are the natural next builds** (all
  player-visible, all phone/over-card proven by this session's scout):
  portrait HUD no-wrap, the silent pearl bonus, the empty DEEP LOG box.
- **Scout rotation lesson (#8424-era marker law):** the warden's tick stamps
  `/tmp/forge/scout-pending.json` (e.g. `Sonar → slot e`). A no-arg picker
  re-run can answer a DIFFERENT title than the marker — read the pending
  file before trusting a re-run. This session almost scouted R-TYPE (already
  scouted hours earlier, #10636 closed) instead of the stamped Sonar.
- **CI dropped-event recovery worked:** after the rebase force-push the PR
  had only Vercel attached; `ci-reattach.sh` then `gh workflow run ci.yml
  --ref <branch>` re-attached the scoped run and `static` gated the merge.
  `forge-merge.sh` refused to merge unverified (#3120) — exactly right.
- **Rebase churn lesson:** `scout-log.json` is keyed JSON that every lane
  appends to; a `JSON.stringify` rewrite un-escapes other lanes' `\uXXXX`
  sequences and conflicts on every merge. Re-apply the entry with the
  file's escape style (this PR's log diff ended up +8 lines only).
- The rebase itself: main moved 5 commits while the PR waited; `git rebase
  origin/main` + `--force-with-lease` + re-attached CI is the clean path
  (never stack on an unmerged branch).
- forge-merge cleanup left the worktree directory in place (detached at
  origin/main, local branch deleted) — same as lane d's note; harmless.
- The prior slot-e session's wrap commit (a7744df, R-Type scout 29) was
  never PR'd — its facts live in PR #10645/#10653 + scout-log RType; this
  report supersedes it. `state/e-wrap` was force-moved to origin/main per
  the branch-reuse pattern; the dangling commit is orphaned on purpose.
- This lane's dev server port is 5183; stopped with `scripts/devstop.sh`
  at wrap (never `pkill -f`).

DEPTH: lane=e work=#10708 peak=217580 compactions=1

# STATE — forge board snapshot (slot b, 2026-12-04 ~07:20Z — SHIPPED: #4725, every kill gibs; built by TWO sessions at once)

## What happened

- **Shipped: POLISH — SMASH TV: every kill gibs — systemic death spray, two
  families (#4725).** PR #4728, squash `070e6ec`, static + Vercel pass. The
  never-dry stage the warden aimed at this slot (kick `SMASH TV -1 weak`).
  **Design (writer session):** every droid kill sprays `shardSet` (juice.js) —
  seven multi-pixel steel plates on a bounded arc, plus a glass lens chip on a
  walkcam's death — machines never bleed (`GORE_COLS ∩ SHARD_COLS = ∅`, both
  families derived from exported arrays); a contestant's death bursts the #2044
  red gore + stain AT THE DEAD SEAT (`gs.players[e.pi]`), sim untouched.
  **This session's increment (`38d52a1`):** main merged #4727 (scorch) mid-PR;
  the reconcile hoists the scorch stamp above the steel family so it stays inside
  #4722's source-pin distance budget, and moved live sampling to drain-poll +
  frame-peak accumulation. Verified clean during a quiet window: smashcheck
  **PASS 918**, smashplay **49/49** live (:5178) — steelPx 17, lens glint,
  0 blood px by the wreck, seat burst 208 red px. Writer finished mutants,
  pushed (`--force-with-lease` over the conflicted base), merged.
- **Prod-verified:** live chunk `SmashTV-ziX1YACF.js` carries the new steel
  (`#b8c6dc` ×3) and lens (`#dff2ff`) colours. (Assets 308 to **www.**jalfern.com
  — plain curl of non-www asset URLs returns `Redirecting…` HTML@308; poll with `-L`.)

## The duplicate-session trap (new, law-grade)

The warden's idle-kick (04:23Z) fired while the ORIGINAL slot-b session was still
alive, just quiet between checkpoints — two agents, one worktree (#4725).
What kept it clean, and what the next contended worktree should do, in order:
1. mutateguard caught the race for real (`#2049` — "find the other writer");
   **every gate reading that bounces law-to-law between runs is a plant race,
   not a regression** — void the readings, don't chase them.
2. A "corpse" worktree is only yours after **clean tree at HEAD for 3+ min, no
   `.mutant-running`, no mtimes moving under `src/games/<Game>/`**; a dirty tree
   that keeps moving is a live writer mid-mutants (plants pass file-to-file fast
   — 4 core files “edited” in 35 s was a mutant sequence, not development).
3. Coordinate on the issue via the `FORGE (b):` namespace (same-slot signatures
   can't arbitrate — say explicitly who pushes and merges); never both.
4. Yielding the merge to the writer with a declared fallback ("re-gate only if
   quiet 10 min") kept a single commit/push path — the PR merged 2 min later.

## Playable now

- SMASH TV: https://jalfern.com/retrogames/smash-tv — droids shatter into steel
  (walkcams lose their lens), and your own burst paints the studio floor red.

## Next on the ladder (verify at claim time)

1. Idle-kick phantom: slot a's `KICK SMASH TV -1 weak` negative index — #4725's
   README landing likely fixed the `parseGaps`/`weakestStage` disagreement;
   verify before the next SMASH TV never-dry claim.
2. **#3941** flagship umbrella stays open (slot a's program — slice 95 shipped).
3. **#1712** PLAICRAFT S2 — not builder-shaped, leave for Jon/QA.

## Lanes / housekeeping

- Rule 4: game code merged ✓ (`070e6ec` carries `38d52a1` from this session).
- Worktree `~/Dev/retrogames-forge-smash-gibs`: PR merged; local branch + dir
  removable next session (remote branch gone with the squash). Its vite on :5178
  (pid was 2143) belonged to the writer's gates — left running; stop by port with
  `scripts/devstop.sh` when next here.
- SMASH TV polish backlog stays QA's (#4721 open; #4722's scorch shipped as
  #4727) — no new polish-pass issue filed (would double-own the QA lane's queue).
- #4725 → `shipped`, closed with prod link.

## Open questions (links only per #605)

- Inherited: #4444 (sweep decides), #4653 (lane:qa). Nothing new filed — a
  concurrent-writer collision is plumbing, resolved by #878/#2049 without Jon.

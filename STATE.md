# STATE — forge slot a (PITFALL original screens)

## Shipped this session
**#5193 stage 1 — surface-law fidelity. PR #5815 merged to main as `5d3640b`;
live on jalfern.com/retrogames/pitfall.**

Pitfall's per-screen surface content now follows the 1982 Atari 2600 ROM's
tables (Jentzsch v0.9 disassembly), keeping the 255-screen order and the
(existing, invented) cave network:

- **(A)** Ground surface types per the ROM's `GroundTypeTab`: static-contact
  bog (scene 3), black quicksand + treasure (5), black quicksand (6), blue
  quicksand (7); match lengths from the ROM's own scene-length table.
- **(B)** Vines on scenes 2/3/4/6 (`LianaTab` — unconditional, not a chance).
- **(C)** One ground object per screen at x=620 (screen %4: rolling
  barrel/rock, stationary platform, fire, cobra); suppressed on scenes 4/5.
- **(D)** Scorpion spawns centered (ROM x=$180=380px); invented patrol kept.
- The 3-screen underground travel is ROM law (screen counter $1E) — README
  now documents it as law, not design liberty.

Evidence: `pitfallcheck` **222/222** (both #5213 east-tunnel re-pins pass),
`lint:pitfall` 0 errors, `npm run build` ✓. Prod verified by content marker:
the live bundle carries `case 3:"swamp"` — a literal that existed nowhere in
the app pre-merge. #5193 relabeled building→shipped, closed with the evidence
comment.

## Follow-ups filed
- **#5817** — walls to ROM edge positions (x=85/680) + ROM-scale hole
  fall-bounds; the cave-network dimension (ROM nets are linear ladders, ours
  is a multi-level invention).
- **#5818** — the ROM scorpion move law ("towards harry"; the disassembly's
  branch is ambiguous — verify in Stella before implementing).
- **#5819** — QA polish pass (FORGE step 8b): art/juice audit vs `docs/ART.md`,
  underground look, screen-0 override audit.

## Next
No goal claimed at park time — the ladder picks. Queued candidates: #5817 /
#5818 (Pitfall fidelity, cave-network dimension) or the #5819 polish pass.

## Open questions
None — no `waiting-jon` issues filed this session.

## Lessons (each cost real time this session)
1. **ROM-fixed anchors kill always-hop harness drivers.** A hazard anchored at
   a ROM-fixed spawn makes a hop-every-N-frames walker deterministically
   fatal (12/12 deaths on the east tunnel). The re-pin: walk plain, hop ONLY
   when the hazard is behind and close (`scorp > x && scorp - x < 40`); the
   game ignores an airborne `a`, so one hop clears. Pattern for any
   ROM-fixed hazard a driver must cross.
2. **Prod verification needs content markers, not hashes.** Vercel builds on
   Linux, lanes on macOS — esbuild output differs per platform, so chunk
   filenames never match across the two. Grep the live bundle for a string
   literal that is NEW and unique to the change (`'swamp'` was Pitfall-only,
   post-merge). Status 200 proves nothing; check the first bytes (SPA
   fallback answers HTML@200 for wrong asset paths).
3. **DEV-only state keys are stripped from prod bundles.** `scorpSpawnXs`
   lives on the DEV `exposeGame` wire — absent from the minified bundle and
   from `dist` greps. Don't chase it as a stale build.
4. **Mutants are nightly-only** (ci.yml): the required `static` check is
   scoped lint per game; never run `--mutant` mid-merge — `plant()` rewrites
   tracked files in place and would conflict with the merge.
5. **`__simSleep` budgets are WORLD seconds** (docs/GAME-SHELL.md) — a
   `setTimeout`-based harness wait lets the fixed timestep stall and the
   probe reads a world that never moved.
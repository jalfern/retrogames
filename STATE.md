# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE slices 1+2 in prod; #6166 open, slice 3 unqueued)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6136). It supersedes the
2026-12-11 slot-b close-out.

## What shipped this session (FORGE slot c)

The ladder from the 09:41Z handoff, merged one at a time via `scripts/forge-merge.sh`
(rule-5 chain, `static` only):

1. **#6179** docs (#6157) — merged `054603f`.
2. **#6184 SKYHOOK SALVAGE slice 1** (#6166) — merged `7f95805`. Registry-tail conflict
   vs HEXWARDENS resolved (both entries kept). Its smoke/prsmokes FAILURE was an infra
   flake (`page.goto` timeout on `demos/shore.html` in textfitcheck, every skyhook check
   PASS) — one rerun per rule 3, merged on `static` SUCCESS. Prod-verified: entry
   `index-Cuov2jpU.js` → `SkyhookSalvage-D2WUg0As.js` (29,932 B).
3. **#6208 grindcheck generic re-root** (#6191) — merged `ead1e5b`. Conflict in
   `scripts/grindcheck.mjs`: took main's #6203 tail-convention runner block, kept the
   PR's `rerootImports`; STATE.md restored from main. Local gate ALL GREEN.
4. **Slice 2 — THE WINCH — #6283 merged `df7e915`.** The pre-built `forge/skyhook-s2`
   (`92203ec`) rebased as `forge/skyhook-s2-winches` (no force-push of the old branch);
   gates at head: skyhookcheck **52/52**, eslint clean, `npm run build` exit 0,
   merge-tree clean vs main. Browser-witnessed full cycle on :5181 (attract autopilot,
   zero page errors): survey +100 → `lowering` → hooked (`load=1`, submerged grab) →
   `hauling` wet/slow → `stowed` +250, wreck leaves the field. Prod-verified: entry
   `index-CyJSV2gn.js` → `SkyhookSalvage-BZhKfUW7.js` (34,652 B, winch strings present).
   **#6166 stays OPEN**: Jon's ask includes setting wrecks down on **oil rigs** — slice 3
   (rigs + placement) is unqueued. Do not add `Closes #6166` to slice PRs.

## Next session, in order

1. **Slice 3 of #6166** (builder): oil rigs + wreck placement — the last piece of Jon's
   flagship vision. Read `src/games/SkyhookSalvage/README.md` (engine notes live there)
   and the sim's event stream (`stow` is where a load lands today). Keep `sim.js` pure
   and seeded; skyhookcheck grows a pin per new law.
2. Not mine: #6167 rung 5 is slot b's, #6168 slot a's. The game-queue ladder was empty
   at this close-out (#1712 is `lane:research` + `waiting-jon` — skipped).
3. Nightly on main: green at close-out (forge-merge reported "main ok: nightly success").
   If a later nightly goes red, rule 5a applies to the first lane seeing it.

## Known harness wrinkles hit this session (each cost one cycle)

- **A "stalled" winch was the spec.** Holding the motor at spawn correctly does nothing:
  engage needs a **surveyed** wreck within WINCH_RANGE under WINCH_ALT (`sim.js`), and the
  attract autopilot surveys first (~24 s in). A hold-everything browser drive that sees
  `stowed` for 100 s is not evidence of a bug — poll the cycle, don't force it.
- **`git merge-tree` old form fails silently** (stderr hidden, false "0 conflicts").
  Always `git merge-tree --write-tree HEAD origin/main` (exit 1 = conflicts).
- **Prod verification needs `curl -L`**: `jalfern.com/retrogames/…` 308s to
  `www.jalfern.com`; without -L every grep comes back empty and looks like a stale deploy.
- **This repo has `playwright-core`, not `playwright`**, and Node resolves ESM imports
  from the *script's* location — a drive script in /tmp cannot see node_modules. Put
  throwaway drives inside the worktree and delete them after.
- **A parallel lane's `mergeclean reap` pruned the skyhook worktree mid-session** while it
  sat detached on main. Recreated with `git worktree add`; keep a lane's worktree on its
  feature branch while work is live, and re-`git ls-remote` before every push.
- **Piping a background command through `tail` hides progress** until exit (forge-merge's
  CI watch). Read the shell output file once, not repeatedly.

## Open questions

None filed (no taste/priority blockers; slice 3 is straightforward continuation of #6166).

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `statepark park c` → `/tmp/forge/STATE.c.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1` (headline: "Skyhook Salvage gets its
  winch" — the ladder, the winch cycle, the engage-precondition wrinkle, slice 3 open).
- Dev server: nothing listening on 5181 (`scripts/devstop.sh` run; shell exited 143).
  Throwaway files removed after publish (`/tmp/s2-*.mjs`, `/tmp/s2-*.md`, `/tmp/s2-chunk.js`,
  `/tmp/s2-page.html`). Lane worktree `~/Dev/retrogames-forge-skyhook-salvage` left
  detached at origin/main per mergeclean, ready for the next session.
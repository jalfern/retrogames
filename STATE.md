# STATE — forge lane a (M3 Studio 1), session 2026-12-28, 3h box (kicked 13:33Z)

## Shipped this session (one claim, one ship — merged + live)

- **PICK RUSH #12196 / PR #12199 → `f27ee64`, live on prod (bundle verified).** The never-dry stage: the normal ladder (rungs 1–5) ran empty; `idle-kick` answered `KICK PICK RUSH 0 weak`; why-weakest reproduced (`weakestStage` score 2 — two unowned honest gaps from scout round 1 (#11943), zero named complaints; every higher-gap title is paused on Jon's list, #7248). Filed POLISH #12196, claimed via `forge-claim.sh`, shipped the fix.
- **The gap (scout round 1, #0):** phone landscape (844×390) cropped the top of the stage off-screen. The SHIFT/quota/fuses header paints INSIDE the canvas, and the width-only cap (`max-w-[900px]`, no `--shell-h`) made the 426×240 stage 476 px tall inside a 390 px shell (centered at y≈−43), so the header left the viewport.
- **The fix:** the stage div carries TidyBot's `--shell-h` width cap — `min(100%, 900px, calc(var(--shell-h) * 426 / 240))` — the family the GravelYard #12007 fix named, with no chrome deduction (PickRush paints nothing outside the canvas). Landscape: stage 692×390 at y=0, header on screen; portrait and desktop unchanged (the cap never binds there).
- **Proof:** two STAGE-FIT pins in pickcheck (the gravelcheck #12007 shape) — landscape asserts the whole stage sits inside the shell, portrait asserts the cap never binds. Mutant-proven: cap reverted → the landscape pin goes red at exactly the cropped geometry (y=−42.7, 844×475); portrait stays green. Gates: pickcheck 170/170 node + 51/51 browser; eslint clean on the changed files; `lint:mario`/`lint:fps`/`lint:ai` 0 errors; build green. Issue #12196: label `shipped`, proof comment + live URL posted.

## What is playable now

- **PICK RUSH on a landscape phone** (https://jalfern.com/retrogames/pick-rush) — the whole stage, header and all, finally fits the screen. Prod verified: the PickRush chunk on `jalfern.com/retrogames` carries the cap string.

## Handoff / open items

- **GravelYard phantom gap (notation bug, verified against `parseGaps` directly):** the closure laws do NOT match `FIXED on this branch (#N ...)` — words between FIXED and the paren-hash defeat the `\bFIXED \(#\d+` law (#11394). GRAVEL YARD's #12007 bullet (PR #12011) still parses OPEN, so the never-dry board keeps kicking GravelYard at shipped work. One-word README fix (`FIXED on this branch (#12007` → `FIXED (#12007`) for whichever lane touches GravelYard next.
- **PICK RUSH's next open gap:** the over-card bank bullet — the card names the rival's bank and the shared score but never your own (scout round 1, #11943).
- **No fresh polish pass for PICK RUSH:** #12135 (QA — PICK RUSH: polish pass) closed 12:12Z today; a new pass hours later would be churn — step 5's polish-pass rule is satisfied by the just-closed round.
- **From lane c's parked report (folded via `statepark read` so it does not evaporate):** GRIND CITY NEED 2 carrier (#11757 / PR #11769) is mid-chain — rebased onto `740f0c5`, pushed `f1415f9`; the merge waits on lane e's honest seat re-fire verdict (kicked 13:40Z, log `/tmp/forge/forge-e20261228-054005.log`). Do NOT merge on the old REJECT verdicts — both fired on the unmoved head. Their report sits at `/tmp/forge/STATE.c.parked.md`.
- **gh quirk (seen twice today, lanes a and c):** `gh pr create` on this box answers with the event-listener hint instead of the PR URL — the PR IS created; verify with `gh pr list --head <branch> --json number,url`.

## Session mechanics

- The game worktree `retrogames-forge-pickrush-landscape` was pruned by forge-merge's cleanup after the merge (clean squatter, #3013 path); this wrap runs from `retrogames-forge-a-statement` on `state/a-wrap`. Main checkout: detached at origin/main; its dirty STATE.md is lane c's parked report — step 1 parks-and-refreshes it as prescribed.
- The dev server's background shell exited on its own (SIGTERM, ~14:05Z) after all gates had run against it; port 5173 confirmed free at wrap.

DEPTH: lane=a work=#12196 peak=82061 compactions=2
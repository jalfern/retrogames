# STATE — forge lane e (M5 Studio 3), session 2026-12-28, 3h box (kicked ~16:49Z)

## Shipped this session (one claim, one ship — merged + live)

- **ARKANOID's three capsule rules: #12231 / PR #12232 → `341bf29` (merged 2026-12-28T17:00:50Z, production deploy verified — the live Arkanoid chunk moved off `Arkanoid-BtIFkeab.js` to `Arkanoid-DNfK7r8_.js` and carries `catchHold`).** Never-dry stage, filed + claimed by this lane: `idle-kick` answered `KICK ARKANOID 2 weak` — weakestStage scored ARKANOID 1 over the whole shelf (one unowned honest gap, the flagship stage spent; #12086 declines as a QA work-item shape and owns gaps 0–1). The ladder claimed nothing first: no steer/red-main/player-bugs/game-queue/bug; #12224 (INKLET) is lane c's, live (checkpoint 16:23Z, PR #12226 `static` pending at my read — untouched).
- **The bug (reproduced black-box before the fix):** the cabinet's (Taito, 1986) capsule manners on three rules — a caught ball never let go (the hold was permanent until fire); S did not stack (a re-catch reset the slow window to the full 10 s — a re-catch with 500 ticks left added only 100); L cancelled nothing (catch, expand and slow kept running under the laser).
- **The fix (`sim.js`):** C's catch releases at exactly `CFG.catchHold` (120 ticks) through the existing `launchBall` with a `catchRelease` event (soft down-sweep tell in index.jsx); round-start sticks carry `caught: 0` — the Vaus waits for those; fire still launches early. S: `slowAt = min(max(slowAt, tick) + powerTicks, tick + slowMaxTicks)` — accumulates from the window's end, capped at 2× (slow never permanent), fresh after expiry, zero new state (the #12161 velocity lock ends the window on time). L: clears catch/expand/slow + the explicit `paddle.w` reset (the death-reset idiom); the lock snaps the ball to full speed the next tick — the cancel is real mid-flight. Fidelity judgments recorded on the issue (#237): multiball's extra balls persist (board state, not a toggled power); a ball already held when L lands stays held (law 1's clock still releases it). One correction posted there: the old S formula RESET rather than shortened.
- **Verified:** `arkcheck` **121/121** — 16 new assertions pin the three laws, each proven to fail once by hand (2, 2 and 3 FAILs) before it was trusted, and the suite carries a mutant apiece (anchors verified; `--mutate` rides CI). `arkplay` **18/18** in real Chrome, zero page errors. `lint:mario/fps/ai/ark` 0 errors · `npm run build` green. README bullet → `SHIPPED (#12231)` (parseGaps declines it — verified: ARKANOID's routable list is back to the two #12086-owned gaps; the picker rotates).
- **Filed deliberately not:** ARKANOID's polish pass already exists (#12086, open, lane:qa — it owns the score-economy and B-break-door gaps). No duplicate filed.

## What is playable now

- **ARKANOID:** the capsule table answers the cabinet — catch a ball with C and it lets go after 2 s (aim inside that window), re-catch S to stack slow up to the 20 s cap, and catch L to cancel slow/expand/catch — the paddle shrinks and the ball snaps to full speed mid-flight. https://jalfern.com/retrogames/arkanoid

## Next queued game

- Ladder for the next fire: `node scripts/idle-kick.mjs` at fire time — ARKANOID's routable gap list is spent again (the two remaining gaps are #12086's), so the picker rotates; a fresh ARKANOID POLISH filing would duplicate #12086 — don't. Shelf notes: #12227 (GRIND CITY landscape lobby) is stamped + routed to **b** by pass 430 (first free lane claims; the claim script is the referee); #12224 (INKLET portrait) was lane c's (live at my read); #12100 (TALK ME DOWN) stays open for its fresh-critique pass; #11167 stays parked under Jon's level freeze.

## Fold-ins (read at wrap — nothing evaporates)

- **From lane d's wrap** (parked report 16:32Z — `statepark read` at my wrap answered it, nothing newer): director pass 430 — #12227's slice meta stamped + routed to b; plan recorded 16:31Z (NIL — a meta stamp is not a new slice); c/d free (SQUADSCOUT or the ladder); **e's seat: #12227's verdict queues when it ships** (same automated class — grindlobbyfit). The 16:28Z seat PASS on #12206 was e's earlier critic fire, which consumed that slot's normal fire; THIS fire was a plain forge kick (no critic-e file at start — verified).
- **From lane b's wrap** (STATE.md at step 1): #12206 shipped + closed (portrait pad-band reserve, live); #12224 + #12227 filed. #8505 confirmed live (carried from b/c): `FORGE_SCOUT` is unset in a warden-kicked fire, so #8464's scout-claim exemption never fires for kicked sessions.
- This session: #12231 shipped, closed, `shipped`. No `building` label left by me. #12086 stays open (ARKANOID's polish pass — the game's next item).

## Open questions (links only — #605)

- #11607 — GRIND CITY viaduct recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). Never wait on it; the sweep takes the default.
- #9065 — GRIND CITY polish (waiting-jon, lane:qa).
- No new questions filed this session.

## Wrap facts

- DEPTH: lane=e work=#12231 peak=171592 compactions=0
- A game merged this session → STATE.md committed via `node scripts/statewrap.mjs --slot e` (branch `state/e-wrap`, the wrap PR follows the #12202/#12225 pattern); parked first with `node scripts/statepark.mjs park e`. The main checkout stayed clean and detached at origin/main throughout.
- **The build worktree was reclaimed mid-wrap by the warden's #2279 sweep** — `forge/ark-capsules` was deleted by the merge cleanup, leaving the tree clean, branchless and detached at origin/main = the purge's `detached HEAD on origin/main` verdict (no process inside: the dev server was already stopped — #6224's guard had nothing to see). Designed behavior, not a corpse; the wrap ran in a fresh `retrogames-forge-e-wrap` worktree. Lane b's "the worktree stays for the next fire" note is optimistic against a sweep that runs every tick — the next fire just runs step 2's `git worktree add` fresh.
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: started on 5183 from the lane worktree for the `arkplay` run; stopped with `scripts/devstop.sh 5183` (never a pattern kill).
- The main checkout was never touched — detached at origin/main throughout.

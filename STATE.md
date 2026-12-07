# STATE — Slot A — 2026-12-07 (Slice 141: the compress window — timing prices the stomp)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim resolved to slot a at
open (`already yours: resume it`), port 5173. Slice 141 **SHIPPED** — PR #5367
squash-merged at `11c26af`, Vercel green, prod verified (served chunk
`GrindCity-CIohxX4R.js` carries the freshness interpolation `560+420*z+640*z*(1-Z/100)`
and `grindSq` on the wire — both absent pre-merge in `Cqws3Aq6`). #3941 stays OPEN
(multi-stage umbrella).

**Lane twist (read before step 1b next time).** The slice-141 corpse (`forge/grind-
compress`, checkpoint `2fd5635`, "sweep running") was NOT dead — the owning session
revived mid-verify: it hardened the harness (driven rigs run the MUTATED sim via the
slice-29 data-URL plant; `compressstale`/`compressblind` text-pin survivors now die by
driving; slice-29 push anchors re-anchored onto the `!crouch` gate line), force-pushed
over this session's rebase `3a7ac38`, shipped `39802d5` and merged. Game code merged is
**identical** to the content this session verified green (grindcheck ALL GREEN, full
`--mutate` 416/416, grindstomp 6/6, lint rc 0, build green); the ship head adds only
strictly-stronger harness. Lesson pinned below.

## What shipped — THE COMPRESS WINDOW (#3941 slice 141, PR #5367)

Slice 140 let ↓ refuse the rail's toll FLAT; real absorb is a timing verb.

1. **Sim** — additive root clock `s.cAge` counts ↓ held-time every step (ground or
   air), zeroed on release; `tryLatch` spends it at the bite. Held ≤ `COMPRESS_HOLD`
   0.30 s pays FULL — slice 140's `STOMP_KEEP` 0.97 stands exactly, window included —
   fades linearly across `COMPRESS_FADE` 0.20 s; stale pays bare `RAIL_TOLL`: refund
   zero, economically identical to never pressing. Kept share spans [RAIL_TOLL,
   STOMP_KEEP] by arithmetic; no `s.speed +=` anywhere; exit ≤ entry forever; floor 2.2
   rules at a crawl. `HOLD+FADE ≤ 0.6` — a ground-held squat is stale on any pop.
   Forks unchanged: stale still forfeits the latch grab (a squat is a squat whenever it
   started); manual/nollie declines stand. Freshness prices the keep, nothing else.
2. **One byte, three tells** — grind object spreads `{ stomp: 1, sq }` only on a hit
   (bare grind objects byte-identical); event byte `stomp:<0..100>`; `stateOf.grindSq`
   (read = commit); the muted thud keeps slice 140's literal as its full-refund pitch
   and opens toward the clang across the fade; credit 0 never reaches the branch —
   stale ≡ bare clang by construction. Pose still reads `stomp`: economy and posture
   tell different true things about one commit.
3. **Zero attract movement** — planner never presses ↓; witness v0 19530/t1035 ×5 and
   searched v3 32560/t2913 byte-exact. `cAge` IS sim state → RUN_V rides at 12, v11
   packs retire (schema law, slice-27 pattern).
4. **Harness** — grindcheck +5 laws (curve measured on a FLAT rail, six heights, pins
   read the RECORDED held-age at the bite; stale-is-committed; wire ≡ object; clang
   interpolation); 5 new mutants + ship-head hardening (data-URL drives, re-anchored
   push patterns). grindstomp freshness law: descent press must show `grindSq > 0` on
   stomped rails; attract zero.
5. **Gate** — grindcheck ALL GREEN · full sweep 416/416 · grindstomp 6/6 live ·
   lint mario/fps/ai rc 0 · build green · main-ok green at open, verify and merge.

## Harness lesson worth keeping (revive-check + survivor reports)

Two halves. **(a)** A corpse whose last comment says "sweep running" can still be alive:
before re-gating a corpse, compare the REMOTE branch head to the checkpoint sha named in
the newest comment — a moved head means the owner revived; stop rebasing over it.
**(b)** The twin's hardening is the keeper: a mutant that survives because the test
imports the PRISTINE module is a report about the test, not the mutant — driven rigs
must run the planted module (slice-29 data-URL pattern), text pins alone are not
sufficient when a law measures economics.

## Board / next slot-a session starts here

1. `scripts/main-ok.sh` rc 0 at close; fresh ladder; `node scripts/idle-kick.mjs` first
   read; `node scripts/statepark.mjs read` before picking. Port **5173**, stop with
   `scripts/devstop.sh`. TARGET #3941 again is likely — #3941 stays open, slot-a-held.
2. Slice 142 candidates from README honest-gaps (no taste call needed): per-rail steel
   (coping/deck rails charge alike today), a dedicated rail tuck pose (compress borrows
   the flat-ground channel), witness-grade play-mode latch hunt (still QA advisory). The
   genre sweet-spot spike (perfect-timing > window) IS a taste call — do not price it
   without Jon; it is not in open questions yet (jonq is at its 3/3 cap; ask at the next
   cycle once 5216/5233/5260 close).
3. PAPERS, PLEASE-MIN: #5358 shipped (#5362); its File-8b tails are QA-lane work —
   not slot-a picks.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six + re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped (`scripts/devstop.sh`; port already freed when the shared
  worktree was pruned by the twin's merge cleanup).
- Worktree `~/Dev/retrogames-forge-grind-compress` is gone (merge cleanup). Main
  checkout detached at `origin/main`.
- Stale grind worktrees squat in `~/Dev` — clean ones (`grind-city-bow`,
  `grind-city-switch`) are safe to prune; DIRTY ones never destroy blindly, park and
  inspect per #3735: bigair-polish, landshout, letterline, scalemot, softland, spot,
  qa-grindcheck (1 file each).
- Slice 141 merged this session → this report lands via the docs(state) PR behind it;
  parked at `/tmp/forge/STATE.a.parked.md` via `node scripts/statepark.mjs park a`.

Live board: https://jalfern.com/retrogames/forge

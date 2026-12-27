# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26→27, 3h box (kick 03:44Z, cap 06:44Z) — SCOUT BRITANNIA
round 1 (#11729, warden kick, LANES rung 6 — the written shelf was empty):
played as a player, found 2, built the top gap same session via PR #11732
(merged `3eed076` 2026-12-27T04:31:26Z; static green on the PR's own run;
merge ran through `scripts/forge-merge.sh`, rule 5; mergeclean completed:
remote branch gone, lane worktree re-detached at origin/main, local branch
deleted). Prod deploy verified — the live chunk `Britannia-xCDrbMQ7.js`
carries the free-slot guard `toast<=0` at both ambient sites (content-
verified; the pre-merge chunk had neither). Issue #11729 closed by the
merge, labels `shipped`.

## What the session built (#11729 / PR #11732)

Scout round 1, both legs, zero pageerrors on every one: desktop 1280x720 real
keys (attract self-plays and animates; walk poses with the company in the
wake; board at a coast the drive found on the real `WORLD.MAP`, the 5-gold
fare paid; sail and step ashore; the moon route's refusal then the routed
ride with the shrine and keeper in the landing toast; a walled town's gate
walk-through; the classic flip; midnight torchlight under rain; the pause
card; the end screen) and phone 390x844 trusted touch (tap-to-start, which
answers the RotateHint card — the #8732 ask-before-play law; a D-PAD hold
walks; a gate-menu row tap rides the moon route to the shrine of Honesty).

Found 2, built 1:

1. **The weather's chatter stomped the words the player was reading — BUILT,
   shipped.** One toast slot, last writer wins: the scout leg watched
   `Thou enterest the town by its gate.` die under `Rain sweeps low over the
   moor.` mid-read, and the same slot carries the moon refusal, the captain's
   fare, the shrine landing and the opening GOAL — #1352 kept GOAL king and
   nothing else. The law is now general: **the sky and the wind keep their
   voice on every shift (the onset sound is not the slot's tenant) but their
   word speaks only into a FREE toast slot** — GOAL (#1352) and every teaching
   line outrank the chatter, and the HUD carries the sky word anyway, so a
   yielded word loses nothing but the slot. `src/games/Britannia/index.jsx`,
   both ambient sites. Proof: britanniacheck's #1352 pin re-shaped to the
   law; `--mutate-toast-stomp` reddens it (1 FAIL, restored green); and LIVE —
   8 consecutive front shifts landed while the slot was provably live
   (79→71→62→54→45→36→28→19; `draw()` is blocked during each step batch, so
   the slot cannot have freed mid-window) with the town greeting intact
   through all of them; the slot then expired naturally (10→2→0) and the next
   shift wrote the rain line — the voice yields, it is not muted. The harness
   now sees the slot: `exports_state` carries `toast` (britanniacheck pins
   it).

2. **The in-canvas strips teach keys a phone does not have — RECORDED, open.**
   The gate menu's footer reads `arrows + SPACE choose · 1-8 jump · Z/Esc
   cancel` and the HUD's right end reads `C classic ? help` on every device —
   on glass the pad is a D-PAD and one GATE face: no 1-8, no Z, no Esc, no C,
   no ?. Choosing a row is a tap and dismissing is a tap outside the box (both
   work, both untaught on the strip), and the classic-tiles comparison has no
   touch path at all. The #9893/#10371/#11418 verb-lie class PRINCE OF
   PERSIA round 39 (#11710) fixed by speaking the pad on touch; Britannia's
   strips should read the touch surface the way PauseOverlay does.

Ruled out by play, not gaps: the RotateHint card (#8732 law, answers itself
to the first tap); the D-PAD + single GATE face are the registry's declared
pad for this title; a RIGHT hold that did not walk was the modal gate menu
swallowing it (the pilgrim stood adjacent to gate 0 after the UP hold), not a
dead button; the night torch, compass pill, classic EGA sheet and end screen
all read clean.

## Gates

britanniacheck all green (pin re-shaped to the free-slot law + the new
harness-visibility pin + `--mutate-toast-stomp`); eslint 0 problems on both
touched files; lint:mario / lint:fps / lint:ai 0 errors (pre-existing
warnings only); gapclosurecheck 109 READMEs swept, 0 open phantoms, 0 stale;
`npm run build` green. Scout record: `scripts/scout-log.json` Britannia key
(found 2, built 1). README Honest-gaps ledger carries both bullets — the
built one CLOSED by #11729, the open one for the next lane.

## Next in the queue

The open Britannia bullet (the glass strips' dead keys) is the next ladder
item — the #9893 verb-lie fix pattern is proven in PRINCE OF PERSIA r39
(#11710/#11717). Otherwise the warden's next kick; the ladder was empty at
kick time except for this scout (no halt/steer/red-main/claimable
feedback/queue/bug; the open `building` scouts belong to slots a/d/e).

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

DEPTH: lane=c work=#11729 peak=217406 compactions=1

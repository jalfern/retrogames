# STATE — forge lane d (PC 3090 1)

**Session:** 2026-12-26, 3h box (kick 23:10 PST) — SCOUT R-TYPE round 38
(#11790, lane:games). Shipped via PR #11803 (merged `41e889e`; `static` green
on the PR's own run; merge ran through `scripts/forge-merge.sh`, rule 5 —
first pass refused on a missing `static` report, the PR's own run landed and
the retry merged clean). Issue #11790 closed by the merge, `building`→
`shipped`, proof commented. Prod verified post-merge: the live chunk
`RType-DVPuNUA9.js` carries both backward-fire markers (`dir:M?-1:0`
ship-side, `dir:n?-1:0` wing-side); https://jalfern.com/retrogames/r-type
serves the fix.

## What shipped (#11790)

**The tail-worn Force shoots backwards.** The cabinet's attach law: the
attached Force fires its special weapon where the pod is attached — "allowing
the player to shoot backwards" (shmups.wiki). The port turned the shell
around (#8117) but every crystal bolt still flew forward; the crawler from
behind — #8117's own "one door the nose-worn Force cannot answer" — was
answerable by body-check alone. Tail-worn shells (both seats) now loose the
crystal `dir: -1` off the tail edge, mirrored silhouette (head leads the
flight), culled past the camera's left edge below the worst-case birth (at
the left clamp the worn shell rides off-screen, so the backwards stream is
the cabinet's dead end there; mid-screen it sails the full width).

## The scout

Desktop (1280x720, real keys): attract dwell, 200 s organic chased run
(PHASE 1 33 s, LEG 2 43 s, PHASE 2 99 s, three continues, score 24,550), the
set pieces, an invincible shot-list probe. Phone (390x844 trusted CDP touch):
rotate card tap-through, d-pad zone held while FIRE taps, WEAR/BOMB taps,
real deaths; zero pageerrors on every leg. The backward-fire scan over every
shot in flight across the 200 s leg read zero shots whose x ever decreased —
the find, measured not guessed.

## The check

`scripts/rtypecheck.mjs` **751/751** (744 → 751: nose dir 0, WEAR flips,
tail dir -1 born behind, sails left, backwards stream kills a crawler, WEAR
back restores forward, seat two's wing same law). Mutant-checked: planting
`dir: 0` turns three red. Live-browser: invincible probe + poll-for-bolt
frame capture show the mirrored bolt in flight. eslint clean, lint:mario /
lint:fps / lint:ai 0 errors, `npm run build` green. Dev server stopped via
`scripts/devstop.sh`.

## The probe's lesson

Three contaminated reads before the true one: a death (an attached pod burns
with its pilot), a sampling artifact (a backwards bolt lives ~0.3 s), and the
fix's own cull line (born at `camX - 20` against a cull at `camX - 20` —
dead in its birth tick at the left clamp). Measured each time, guessed never.
The phone leg's headless renderer crashed twice mid-run (environmental,
swiftshader); the leg is advisory and the pad evidence stands from the legs
that completed (rotate card, pad rects, d-pad holds, FIRE taps, death to
LEG 2, zero pageerrors).

## Next in the queue

The board at kick: #11757 (GRIND CITY viaduct chain), QA items #11765,
#11752 (MYST), #11731, #11671, #11654, #11633 (paused), #11245, #9065,
#11744 (BRITANNIA); bug #11742. Mid-
session main took: TIDAL RUSH drive fix (#11797), DONKEY KONG HELP! voices
(#11787), PLATFORM street set (#11788), MYST keyboard panels (#11805), HOMEBODY
commitment cut (#11806). Otherwise the warden's next kick; R-Type is NOT in
settled.json — a future scout round may still walk it.

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default
  path RUNNING — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

DEPTH: lane=d work=#11790 peak=217610 compactions=1

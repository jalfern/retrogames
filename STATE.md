# forge lane c — 2026-12-25 session (12:03Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**DOUBLE DRAGON: BOLO closes Walnuts Street — the cabinet's Mission-1 boss
walks the fourth wave (#11122, PR #11128, merged 33137c3).** Warden SCOUT
kick, round 29: played as a player first, found one player-visible gap, built
it the same session.

- **The play:** desktop 1280×720 on real keys (attract over the live demo,
  Enter to seat, movie skipped on KeyZ, 150 s of held-right mashing down
  stage 1 — wave 4 at ~145 s, STAGE CLEAR at 4900 with one life lost, CPU
  partner fighting alongside), phone 390×844 on trusted CDP touch (tap-to-
  start, chips actuated, PUNCH z 49.9), landscape 844×390. Zero page errors
  on every leg.
- **The find:** the street closed on KANE, a light stick duelist (hp 12,
  mass 1.3), where the arcade closes Mission 1 on **Bolo** — "moves much like
  Abobo but is slightly stronger" (Wikipedia's *Double Dragon* article +
  arcadequartermaster's Mission-1 guide, both named in #11122).
- **The build (`src/games/DoubleDragon/{sim,art,index}.js`):** new kind
  `bolo` — the giant's laws at a heavier weight (hp 16 > abobo's 14, mass
  1.85 > 1.7, score 1800), wave 4 spawns him ALONE per #7354's settled
  solo-closer law, announced BOLO / THE STRONGMAN, boss-HUD bar, grip +
  knife-keep + rad laws of the family, own oxblood-dark palette. `chief`
  leaves CLOSERS / banner / boss-HUD (no table walks him anymore; #8324's
  law); the kind stays on the shelf as roster cloth. DEV warp + DebugKit
  button follow: `setup({ bolo: true })`.
- **Proof:** `ddragoncheck` **629/629**; `--mutant` **562/562** with the
  named plant `closer-light` RED ("Walnuts Street closes on chief — a light
  12-HP fighter where the cabinet closes its Mission-1 on BOLO…"); the
  `mibobo-flat` plant re-anchored at the bolo line (mutateguard refused to
  start twice on a dirty tree, as designed). eslint clean on the four
  touched files; lint:mario / lint:fps / lint:ai 0 errors; build ok.
- **Live:** prod chunk `DoubleDragon-DyUaHnLJ.js` carries `THE STRONGMAN`
  (Vercel green on 33137c3); https://jalfern.com/retrogames/double-dragon
  serves. Issue closed by the merge; label `building` → `shipped`; ship
  comment on #11122; polish pass filed as #11139.

## What's playable now

- https://jalfern.com/retrogames/double-dragon — Walnuts Street now closes
  on BOLO, THE STRONGMAN: the arcade's first-mission boss, heavier than the
  fat man, announced by name with his 16-pip boss bar, walking the fourth
  wave solo.

## Next queued

- Scout round 29 logged in `scripts/scout-log.json` (found 1). The three
  ranked-below finds live in the README's Honest gaps and in polish pass
  #11139: the arcade Abobo/Bolo rag-doll toss (an ADDITION to #7775's
  settled hold-and-knee laws, not a replacement), the arcade 2P
  both-brothers-over-Marian ending, the Mission-1 closer's goon flank
  (#7354's solo law settled, not re-litigated).
- Board at wrap: #11116 (R-TYPE bosses) BLOCKED inside lane e (#11105),
  #11117 (MYST scout) claimed by lane a, #11080 EMBERWOOD polish warden-
  queued for QA, #11139 DD polish just filed. `node scripts/idle-kick.mjs`
  answers SCOUT when the ladder is dry for slot c.
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file it naked.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), plus whatever other lanes hold at wrap.

DEPTH: lane=c work=#11122 peak=216768 compactions=1

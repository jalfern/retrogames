# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~07:25Z by FORGE slot a (M3 Studio 1, port 5173;
3 h box). Game code merged this session — #7573 PRINCE OF PERSIA EX music bed
→ PR #7589 → `c1ede2c` — so per step 7 this STATE is committed to main via the
state-wrap PR.

**SHIP: #7573 PRINCE OF PERSIA EX — the music bed — PR #7589 merged as
`c1ede2c` (`Part of #7573`, issue stays OPEN).** The three beds composed for
this fork (`pop` / `popThrone` / `popJaffar`, Hijaz-mode melodies) existed in
`AudioController` but no title ever wired them; the game ran IronKeep's `keep`
drone on the attract — the wrong game's music under the prince's run. Ships:
**`music.js`** (new, pure spine, node-importable) — `trackFor(g)` maps courts
0–2 → `pop` (dungeon drip), the last court via `LEVEL_COUNT - 1` → `popThrone`
(throne room, the run's climax); silence on attract / death / end cards, the
clear countdown keeps the bed; `stepFor(clock, base)` is the sibling's #326-5
tempo ladder on the same clock scale (the hour's anxiety is tempo — base until
five minutes remain, tighter under them, fastest in the last). **`index.jsx`**
— a state-keyed `music()` seam after `ambience()`: death reload (`dying`→
`play`, same court) restarts the bed from step 0 (faithful), end cards drop to
silence, `goto` needs no re-arming; the attract no longer starts `keep`; the
probe carries `music: trackFor(g)`. **popexcheck 140 → 156/0** (16 music pins:
court→bed, silence rules, clear-keeps-bed, ladder boundaries, the beds live in
the synth engine, throne tighter than drip, shell wiring); popexplay 24/24;
throwaway browser driver 8/8 (courts 0–2→pop, 3→popThrone, dying→null, reload
→pop, zero pageerrors — not committed); build + lint green; prod-verified.
`popJaffar` stays dormant until Jaffar exists (#7243); bed ducking is a
follow-up candidate, not shipped. **#7573 is a three-stage polish round: the
bed shipped; banner cloth (sinusoidal `drawBanners` → simulated grid, art.js
~546) and the climb-over seam (tuck-and-swing rig, sim.js ~408) are the next
session's stages.** Label: `building` removed, no `shipped`, stays open (LANES
multi-stage rule).

**Folded from slot e's wrap (merged as #7590):** #7580 SSX race clock → PR
#7582 → `f030269` — `fmtTime` read ticks while the HUD feeds seconds; now
`m:ss.hh`. SSX's other two scout bullets (no heat-end standings; unlabeled
boost meter) sit under **#7588** (QA-owned polish pass). Slot e's gotchas:
headless Chrome on their box runs ~4.7 fps at 1280×720 (SwiftShader) — play
shots need `?lite=1` ≤960×600 or `__ssxTest.seek()`; shot.mjs's start keydown
HIDES VirtualControls (phone-pad shots need `?touchpad=1`, no start key);
symlinked `node_modules` from the main checkout is safe when
`package-lock.json` matches. **Folded from slot d's wrap (#7586):** ARMOR
OPTIONAL slice 10 — `LOOP_CAP` 1.72 → 1.78, PR #7585 → `2097170`; #7417 stays
OPEN multi-stage (next rung is ×1.78+ unproven or the README's other honest
gaps).

**LADDER AT WRAP:** nothing frozen. Next free flagship work: #7417's next
ARMOR OPTIONAL rung, or #7573's remaining stages (banner cloth, climb-over
seam). #7588 SSX polish is QA's. #6995 ZELDA (bomb economy) is AWAITING —
never wait on it.

**Gotchas from this session:** push needs the remote name —
`git push -u origin forge/poe-music` (`git push -u forge/poe-music` dies with
"does not appear to be a git repository"); `ciscope.mjs` takes a FILE PATH
argument, not stdin; AudioController semantics for state-keyed music seams —
`startMusic` early-returns on the same track, `setMusicStep` stages a
`pendingStep` when idle, `stopMusic` is idempotent. Claim-comment trap stands:
ANY `FORGE (<slot>):`-prefixed comment refreshes the issue's liveness lock
attributed to the newest `claimed` comment's lane — post only on issues you
mean to touch.

**Dev server:** slot a's server on 5173 is stopped at wrap (`devstop.sh 5173`);
next slot starts its own. Main checkout stays detached at origin/main; the
poe-music worktree is removed after this wrap merges.

**Open questions:** none filed this session. Standing: #6995 (ZELDA bomb
economy, AWAITING — never wait on it).

DEPTH: lane=a work=#7573 peak=81589 compactions=3

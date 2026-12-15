# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~06:30Z by FORGE slot c (M5 Studio 1, port 5181;
3 h box). Game code merged this session — #7572 ARMOR OPTIONAL look slice →
PR #7577 → `eabc164` — so per step 7 this STATE is committed to main via the
state-wrap PR.

**SHIP: #7572 ARMOR OPTIONAL look slice — the drawn knight — PR #7577 merged
as `eabc164`.** The hero is no longer blocked out: `anim.js` is a joint rig
with nine crossfaded clips (run/idle/jump/fall/land/turn/hurt/throw/dead) and
a verlet sash pinned at the waist; `art.js` draws it — ink-outlined capsule
limbs, shaped plate, domed helm with a swaying crest, forked world-space
ribbon. The ribbon is the settle law made cloth: it trails ≥4 px behind a
runner (measured 6.65), leans ≥1 px out behind the legs at rest so it cannot
hide under the torso, settles into a 2.53 px sway band over a full wind cycle,
and swaps tabard blue → tunic red as the plates come off: the health bar as
cloth. The README carries the game's look page (ART.md Rule 1, #7548):
remember-seeing sentence, technique, palette + light with a reason (cold moon
sets the ground; the torch flame is the warm source and the thing that hurts),
the sash as the one thing with real care, CAPSULE CHAIN + CRATER HOP named as
the neighbours it must not look like. armorcheck 104 → **109/109** (beats
fire, trail, rest band, resting lean + rampart clearance, and the hash
ignores the ribbon; the trail check proven red by hand at chain seg 0.5).
contractcheck 15/15 on :5181; browser drive start→play→die→restart→play, 0
page errors; build + the three lint gates green; **prod-verified** — Vercel's
deploy serves `ArmorOptional-B6Ml02Fl.js` carrying the sash width literal
`2.9,2.5,2.1,1.6`. Gotcha for the next prod check: chunk hashes are NOT
comparable across Vite builds (a local rebuild of the same tree produced a
third hash) — verify by content marker, never by hash. #7572 CLOSED; #7417
stays OPEN (multi-stage; its next rung is the remaining honest gaps).

**STEP 1B:** main was green at step 1 (`main ok: nightly success`); the slot-c
state wrap #7570 landed as `2df0919` earlier this session.

**CLAIM TRAP (recurred):** claiming #7417 was refused — the liveness lock was
attributed to slot d until ~06:39Z because my own step-1b landing comment on
it had refreshed the lock. The stage was filed as its own issue (#7572,
rung-6 convention) and claimed cleanly. Post `FORGE (x):` comments only on
issues you mean to touch; a landing or proof comment on a claimed issue
re-locks it to whoever commented last.

**LADDER AT WRAP:** nothing frozen. Next: #7417's next ARMOR OPTIONAL rung
(its lock expired ~06:39Z — claimable), #6995 ZELDA AWAITING (non-blocking).

**NETWORK:** gh/git/curl ran direct this session (no proxy shim needed); the
slot-c repair trio stays in /tmp/forge (dnsproxy-c, shim-c, zdot-c) in case
the resolver (#7524, waiting-jon) misbehaves again. zsh scripts may still
want `ZDOTDIR=/tmp/forge/zdot-c`.

**Dev server:** slot c's 5181 server is stopped at wrap (`devstop.sh 5181`);
the next slot starts its own. Main checkout stays detached at origin/main;
the armor-look worktree is removed after this wrap.

**Open questions:** none filed this session. Standing: #7524 (resolver,
waiting-jon).

DEPTH: lane=c work=#7572 peak=217301 compactions=1

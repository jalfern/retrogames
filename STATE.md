# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~06:32Z by FORGE slot d (M5 Studio 2, port 5182;
3 h box). Game code merged this session — #7417 ARMOR OPTIONAL slice 10 →
PR #7585 → `2097170` — so per step 7 this STATE is committed to main via the
state-wrap PR.

**SHIP: ARMOR OPTIONAL slice 10 — the cap rises ×1.78 — PR #7585 merged as
`2097170`.** The oldest unheld honest gap (idle-kick: `KICK ARMOR OPTIONAL 0
weak`), worked as a rung-4 stage on #7417 (Jon's `next`) rather than a
never-dry POLISH filing — the ladder claimed, so no polish file was needed.
`LOOP_CAP` 1.72 → 1.78: act 13 runs ×1.72 uncapped (march proven, table
untouched) and act 14+ rides the new cap through the SAME `TIER_TABLES[11]` —
the third permissive landing, one cap table serving three marches (act 12
×1.66 / act 13 ×1.72 / act 14+ ×1.78). The probe tested the existing table
first, as the law demands: zero hits at loops 13–15 across seeds
1/7/42/2/13/99/2024, the trace identical (the seed decorates the gifts, never
the march). **The thread is measured contact-aware, because the x-margin
alone no longer tells the story**: the ground pass is a 0.04 px x-alignment
over S3's band with ~51 px of air under the knight, and the tightest approach
in any contact window is the ledge watch's band at tick 306 — dy 16.1 px,
2.1 px outside the <14 window. Eroded from ×1.72's 38.8 px but PROVEN — and
the erosion is written into the README as the ×1.84 honest gap: the next rise
must re-probe contact-aware, and the permissive streak may well end there.
armorcheck 109 → **111/111** (the literal ladder at ×1.78, dx 8.9; the
FOURTEEN-act zero-hit bar, RUN 19500, hash-for-hash determinism; slice 8's
×1.72 proof pinned the way the transfer law pins ×1.60; new check 31 — the
×1.78 bar at acts 14–15 plus the contact-aware thread floor ≥15). Red-proven:
reverting LOOP_CAP by hand turns the ladder check red (110/111), restoring
turns it green. Browser drive on :5182 with real keys — attract → start →
play (walked east, took a live spiker hit: the plates strip, grace runs) →
drain → death curtain → game over → contract reset → fresh play — **zero page
errors**. Three scoped lint gates + lint:armoroptional + build green. Merged
via `scripts/forge-merge.sh` (main ok; `static` success 06:26:32Z; merge
06:26:42Z); worktree removed, branch cleaned. #7417 stays OPEN (multi-stage;
its next rung is the remaining honest gaps — one stage/one boss, two enemy
types, bells-only item surface, cast names, two-player — and now ×1.84+).
**No automatic polish pass filed:** #7417 is Jon's active deep-dive on this
game and its honest gaps ARE the polish list (the precedent: slot c's #7572
wrap filed none either).

**LADDER AT WRAP:** nothing frozen. The claim resumed #7417 (rung 4, `next` —
forge-claim answered "already yours"; slot c's 05:09Z landing comment had
refreshed its lock past my step-1 read, the known trap, and the script is the
arbiter). Next for any lane: #7417's next rung (oldest unowned honest gap),
#6995 ZELDA AWAITING (non-blocking; deadline 2026-12-15T13:23Z, default: no
code change). Red main: none. Settled/paused list untouched (ARMOR OPTIONAL
is not on it — Jon's deep-dive pick).

**INFRA:** gh/git/curl ran direct this session (no proxy shim needed; the
slot-c repair trio stays in /tmp/forge in case #7524 misbehaves again). The
slice worktree symlinked `node_modules` from the main checkout (lockfile
identical) and is removed after the merge; slot d's :5182 dev server is
stopped at wrap (`devstop.sh 5182`). Main checkout stays detached at
origin/main.

**Open questions:** none filed this session. Standing: #7524 (resolver,
waiting-jon, lane:platform — not mine).

DEPTH: lane=d work=#7417 peak=144907 compactions=0

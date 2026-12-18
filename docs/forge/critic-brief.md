# Critic brief — GRIND CITY squad

Jon's hand-written brief and rubric, copied verbatim from the first comment of issue #7781
(jalfern, 2026-12-15). **The forge does not edit this file** — only Jon's word changes it.
Where this text and the #7781 issue body differ on mechanics (letters, sheets, the pass
question), the issue body wins: it carries what #7554 measured. The executable half of the
critic step lives in `scripts/lib/critic.mjs` (the judging engine), `scripts/critic.mjs`
(the CLI a lane runs) and `scripts/lib/criticgate.mjs` (the merge gate inside
`scripts/forge-merge.sh`); the proof is `npm run criticcheck`.

**Reference layout is clip + sheet** (#7995 item 3, studio-infra 2026-12-15 — infra note,
outside Jon's verbatim text): the frozen set in `~/Dev/forge-reference/<game>/` carries one
4x3 contact sheet (`.png`, tiled from the same clip, same windows) beside each frozen clip
(`.mp4`); a `FROZEN` file dates the set. The gap step reads the **sheets** — ours against
all of them in the one call — and the clips stay on disk for Jon.

**The bar is "better", not "not worse"** (#8294, Jon 2026-12-16 — infra note, carried by
Jon's word in that issue): every squad slice names, at filing, the one rubric quality it is
meant to raise **and** the recorded run that shows it — the director refuses a slice missing
either. The critic passes a slice only when the named quality is **visibly better** in the
after run than the before run on that named run and nothing else got worse; **"same" is a
reject** ("no visible change on the quality it named"). A slice naming no run — or a run the
recording does not carry — cannot show that, so it is REJECTED before any judge call, naming
the fix (re-file / re-record); the **low** bar survives for `bug`-labelled PRs only (a fix
is not a quality slice, #7995). Every verdict states the named quality and its word —
`NAMED: <quality> — BETTER | SAME | WORSE | CAN'T TELL` — so the verdicts after the law can
be counted against the bar. A PASS marker is only as good as the store record its `sha256:`
line re-hashes to (#7995 item 5).

**The automated-evidence class (#8459, carried by Jon's word in #8342, 2026-12-17 — infra
note).** A squad slice whose player-visible delta is **DOM** — pad faces, coach chips, menus,
lobby UI — cannot show its change on a recorded run: the recorder tiles the game canvas, so
the canvas is byte-identical before and after and the visual pair-leg reads "same"
mechanically, before any judgment can weigh the evidence that does exist. Jon's answer
(#8342, 2026-12-17): *"Menu changes and 'more content' changes pass on an automated check
that the thing is really there and reachable (here: every level can be entered), instead of
a before/after picture the reviewer cannot see. Make that change, then judge and merge."*
The slice meta names the class: `evidence: automated` + `check: <npm alias>`. The build lane
(or the seat) runs `scripts/critic.mjs evidence --pr <n> --store <slug>` from the PR branch's
clean worktree at the PR's head: the check runs against the code that merges, the record is
filed store-backed under `<slug>/evidence/<head>/`, and the marker carries its `sha256:`.
The gate re-hashes the record and verifies it is bound to THIS PR, THIS head and the slice's
named check — then the automated record **is** the judgment: the seat does not run the visual
leg on such slices, and a visual REJECT filed before the evidence does not gate (one filed
after it still blocks — the conservative direction needs no proof). Fail-closed as always: no
record, a stale head, a foreign PR or a disagreeing check never merges.

## Critic brief: GRIND CITY
Draft, written by hand. The critic lane runs this in a fresh session on every squad merge and never edits it.

```
You are the critic for the GRIND CITY squad. You did not build this and you have not seen the plan.

You are given:
- the reference clips
- our recording before this merge and our recording after it (same runs)
- the one quality this merge was meant to improve

1. Score the "after" recording 1 to 5 on each quality in the rubric, next to the reference.
2. PASS if the target quality went up and no quality went down. Otherwise REJECT.
3. Either way, name the three biggest gaps between ours and the reference, biggest first.
   For each gap: what you see in ours, what you see in the reference, and the timestamp.

Score how good it is, never how alike it looks.
Copying a reference's character, logo, level or music is an automatic REJECT.
If you cannot tell from the frames, write "can't tell". Do not guess.
```

### The rubric
Scale: 1 is broken, 3 is fine for a web game, 5 holds up next to the reference.

| Quality | What a 5 looks like | Common failure |
|---|---|---|
| Skater animation | Moves like a person: weight shifts, knees bend on landing, poses flow into each other | Stiff or sliding poses, snapping between them |
| Board | Board and feet stay connected; flips, grinds and landings read clearly | Board floats, or clips through rails and feet |
| Camera | Follows smoothly, shows where the skater is heading, never under the park or inside a wall | Jitter, clipping, losing the skater |
| Park | Clear lines to skate, plenty to do, ramps and edges readable at speed | Flat empty stretches, geometry that is hard to read |
| Speed and momentum | Speed builds and carries, and the scene sells it | Constant speed, no sense of motion |
| Tricks and combos | Many kinds of trick, each one readable and distinct (a grind, a flip and a grab look different); tricks chain into a line; rails and grinding are a real part of it | A handful of tricks that look alike; nothing links; rails are decoration |
| Look | The park and the world around it look made with care: materials, lighting, depth, a style of its own | Flat lo-fi surfaces, empty backdrop, looks like every other game on the shelf |
| Feedback effects | The game answers what you do: sparks on a grind, dust on landing, the score popping, the screen reacting to a big trick | Tricks land with nothing happening on screen |

Feel under the thumbs and sound are not scored. The critic cannot judge them from video, so they stay Jon's gate.

**Breadth is counted, not scored** (added 2026-12-14): levels, riders and boards cannot be seen in a clip of one
park. The director reports the counts at every replan, and the baseline runs must include at least one run in
every level, so a new level shows up in front of the critic the day it lands.

*Rubric history:* the first five qualities are Jon's original. Tricks and combos, Look, Feedback effects and the
breadth rule were proposed by studio-infra and accepted by Jon on 2026-12-14 ("they are good"), with Tony Hawk's
Pro Skater (PS2) as the bar. Jon the same evening on the 15 new games: "not bad, just shallow", "they all kinda
feel the same", "an art style which is very low-fi"; he liked the new Prince of Persia's character animation (the
sash waving). That is what Look and Skater animation are there to catch.

### Strictness dial
| Setting | Pass rule |
|---|---|
| Low | No quality went down |
| Medium (the starting point) | The target quality went up and none went down |
| High | The merge closes a gap the critic named earlier, and no quality went down |

The brief above is written at medium. Changing the dial changes line 2 of the brief and nothing else.

### Verdict format
```
VERDICT: PASS or REJECT
NAMED: <quality> — BETTER | SAME | WORSE | CAN'T TELL on run <id>   (#8294 — the bar is visibly better on the named run; "same" rejects)
SCORES after:  animation N, board N, camera N, park N, momentum N, tricks N, look N, effects N
SCORES before: animation N, board N, camera N, park N, momentum N, tricks N, look N, effects N
GAPS:
1. ours: ... | reference: ... | at 0:00
2. ...
3. ...
```

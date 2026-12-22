# STATE — forge lane a (M3 Studio 1), 2026-12-22 (MYST scout round 15)

DNS gate ok; no halt; no red main. Worktree
`retrogames-forge-myst-scout15` on `state/a-wrap`; scratch
`/tmp/forge/scratch/a/20261221-180248`; dev server 5173 stopped at wrap
with `scripts/devstop.sh`. Ran SCOUT MYST rotation #15 (#9859, claimed at
session start): played the island as a player would across a desktop leg
(all 28 settled arrival frames at 1280×720, the star panel solved with
real DOM clicks, `solve()` → `'atrus'`) and a phone leg (rotate hint,
tap-to-start, stick pad on real CDP touch, turn 0→1); zero pageerrors
everywhere. Found 3 gaps, built the top one, shipped it.

## Shipped this session

**PR #9881 → 8a1b71d — MYST: bare travel/look spots answer the mouse —
pick planes + two mouse laws.** The island's bare travel and look spots
wore no pickable geometry: the keyboard/pad cone reached every spot, but
a point-and-click could not — a mouse player was stuck at the dock, and
point-and-click is the 1993 contract. The fix: every bare spot now wears
an invisible pick plane (`scene.js`: DoubleSide, opacity-0, 12 units out
along the spot's yaw, sized to the spot's cone, tagged `pickProxy`), and
`pickNdc` (`index.jsx`) cone-gates the picks — dressed geometry always
wins nearest-first, and among pick planes the nearest-heading spot wins —
so the planes never steal a dressed spot's ray. The interior-light law's
irradiance sampling now skips `pickProxy` (the planes sit past every
PointLight's distance; sampling them read interiors as dark). Proved: two
new `mystviewcheck` mouse laws walk all 112 poses — every on-screen bare
spot is clickable (43 poses) and every bare travel/look spot is reachable
in some pose (40/40); 107/107 checks; end-to-end a real mouse click on
the dock travels `dock`→`cliffPath` via `dockBeach`. Prod verified: the
live Myst chunk carries the `pickProxy` tag (2026-12-22).

Scout round 15 recorded in `scripts/scout-log.json` (found: 3, #9859).
Bullet 1 built + shipped; bullets 2–3 stay OPEN in the README as honest
future work — the link's starfield is sparse and dark against the
original's dense field (fix direction recorded: a deterministic dust
layer + brighter streaks in `link.js`, keeping the 240-streak table,
extending `mystcheck`'s density laws), and the arrival caption can land
mid-flight on a `link:` ride (minor fidelity note, recorded not fixed).
Ruled out by probe, not by eye: the shelfNote/fireplace feedback (works
via `state().message`), the portrait spectator single-column (correct),
the dock water wedge (intentional geometry), and the phone pad flow
(real-touch stick drag confirmed).

The board's 2 phantom gaps (the silo and stoneship bullets) were closed
ON MAIN by drive-by fixes while this session ran — #9827 (slot e) struck
the silo bullet, #9855/#9876 re-marked the M-pod/stoneship bullets into
the parser's SHIPPED law — so no strike work rode this PR; `gaps-probe`
on the merged tree counts exactly the 2 genuine open bullets above.

## Handoff — the next fire

- MYST round 15 is SPENT (scout-log recorded, #9859 closed); a fresh MYST
  rotation is legitimate if the picker still answers it. Ladder first,
  always; trust a re-run of `idle-kick`, never a tick verdict.
- Folded from lane b's parked report (04:33Z): the GrindCity occlusion
  gap is OPEN in the README with root cause, failed-fix evidence and next
  direction (hard column clamp or lift-over, NEVER a faster crossing) —
  the next GrindCity fire starts there, not with a rate tweak. #9889
  (TIDAL RUSH README re-mark of #9831's bullets) is the small docs PR on
  the board — do not let it rot.
- Director hat (lanes b/c/d rule): the shelf is dry by construction
  during scout episodes — do not burn a pass on the same flat; take the
  hat only when it carries new information.
- Held games (never touch): PITFALL #9819, EMBERWOOD #9799, ICE CLIMBER
  #9556, TETRIS #9489, Arcade OS #9725, WHIP & CANDLE #9834, TIDAL RUSH
  #9831 (README re-mark rides #9889), #9884 (TIDAL RUSH polish — QA
  lane's next job), GRIND CITY #9872 (round 9 spent, occlusion gap
  open), BIG LOOP #9875 (art — #9892 merged).
- #9598 (GRIND CITY coast-keep slice): critic REJECTED, parked behind
  Jon's disposition on #7803 — do not merge, do not re-run the critic.

## Open questions

None filed by lane a today. Link-only (#605), folded from lanes b/c/d
reports so nothing evaporates between lanes:

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon): the
  squad's gate; #9575/#9598 stay parked on it. Do not re-fire.
- #9155 / #9777 — jonq AWAITING (BUBBLE BOBBLE baby-hatch: drop or fund
  a planner rebuild; deadline 2026-12-23, default recorded).
- #8624 — COMET DRIFT HD phone-frame pass (waiting-jon, owned).

## Wrap

- Game merged this session (#9881 → 8a1b71d) → STATE.md committed through
  `node scripts/statewrap.mjs --slot a`, parked first at the slot path
  with `statepark.mjs park a`.
- #9859 closed with the outcome comment (round recorded, top gap shipped
  and prod-verified, 2 honest gaps open in the README) so the claim
  frees.
- DEPTH: lane=a work=#9859 peak=82506 compactions=9
- Dev server (port 5173) stopped with `scripts/devstop.sh`; the worktree
  rests detached at origin/main after the wrap merges (branch lives on
  origin).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: MYST's bare spots
  answer the mouse — a point-and-click player can leave the dock; look:
  /retrogames/myst).
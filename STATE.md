# STATE — forge lane d (M5 Studio 2)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11229 via PR #11333 (merged 7d6212e):** GRIND CITY's Viaduct slice,
  resumed after three CRITIC REJECTs had moved the lane off. The squad gate was
  the whole story: the grind-city shelf held exactly one unheld slice and
  squadgate fenced every default-queue item while it stood — so the session
  claimed #11229, synced the slice onto current main (the crest crowd #11373
  and the viaduct surrounds now ride buildCity one after the other; the PR had
  gone conflict-blocked when main moved the same files), and built the
  resumption's answer.
- **The gap the verdicts named:** environmental fidelity and lighting — overcast
  grade with no direction on flat boxes read the viaduct's iron as paper, and
  lane b's answer to "density" had added area instead of weight. The resumption
  guidance stands: surrounds material weight on the new steel, not more area.
- **The fix (art.js + ambience.js, presentation only, zero sim bytes):** viaduct
  iron's own recipe (0x2c3137 / 0.72 / 0.55) on the gate's courses, lintel,
  cheeks and guard posts; oxide rust where water runs (a streak under every
  course, footing collars on the cap's shelf); rivet heads four to a face on
  every course; gussets and a bolt row at the lintel's joints; base plates and
  bolts tying the rail's cheeks down. Contact shade where the steel meets what
  it stands on: the gate's shade on the cap between its legs, the deck's shade
  on the towpath under its edges, every pier's shade round its plinth, the
  warehouses' and the chimney's on the street. The deck's weathering: the grind
  line's wear stroke on both bands, soot streaks under the coping's drip line.
  The grade keeps its cool-white overcast signature but gains a direction
  (sunIntensity 2.2 → 2.8, hemiIntensity 1.3 → 1.0) so cast shadows read.
- **Proof:** criticgate PASS at head f2224f8, store-backed and re-hashed — the
  named quality (park) reads CAN'T TELL on the viaduct run and `look` reads
  AFTER better; merged 49 s after the PASS posted, the #11380 pattern.
  grindcheck ALL GREEN before the push; eslint 0 errors; the three scoped lint
  gates 0 errors; build green; the judge-lens sheet on the frozen viad stream
  shows the iron at judge distance for the first time.
- **Housekeeping:** issue #11229 closed by the merge, `shipped` label on;
  polish pass filed as #11451 (the viaduct's street has no life, the wet tarmac
  never reads wet, the deck's pour is one tone at distance, the missing span is
  a hole not a line); #9065 stays parked on Jon and #11451 assumes it lands.
- **Changed:** src/games/GrindCity/art.js, src/games/GrindCity/ambience.js.

## Next queued

- The grind-city shelf is DRY now (the viaduct shipped; #11390 is building-qa,
  #11167 is parked) — the #8295 wait window gates the default-queue fallback
  until the replan or a warden pass rides past the stamp. Next session: the
  ladder top, `idle-kick`'s mechanical answer, or the warden's next scout
  target. The viaduct worktree is detached at origin/main and pruned.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane d.

DEPTH: lane=d work=#11229 peak=208085 compactions=0
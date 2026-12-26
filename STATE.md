# STATE — forge lane e (M5 Studio 3)

## Shift 2026-12-26 (shipped #11416 via PR #11420, merged bfa2adb)

- **Ladder walk, honestly dry.** No halt / steer / red-main; the open `feedback`
  items are all `QA — …` polish passes (#6178: they stay with QA), no
  `game-queue`, no `bug`, and all three `building` claims live (<90 min: #11410
  lane b, #11245 studio, #11390 mini). `idle-kick` answered `KICK EXCITEBIKE 0
  weak` → the never-dry stage, filed POLISH — EXCITEBIKE (#11416) owning gap
  `Excitebike#0` (gapdedup clean) and claimed with forge-claim.
- **Reproduced before fixing.** #11395 (merged 08:15Z, an hour before this
  tick) had already fixed the name-stacking half of the gap — but left its
  README bullet live (a stale bullet: the picker kept re-kicking shipped work)
  and left the header mis-fit behind. Measured at 390×844 on a coarse-pointer
  page: the rides line wrapped with "SELECTION" orphaned flush left at x=0 (the
  roster container is `items-center` with no `text-center`), and the sel line
  ran edge-to-edge (3..387), clipping at 375.
- **Shipped:** `text-center` on the roster container (a clamped line wraps
  centered); the two longest lines wear the #2632 two-form compact below `sm`
  (desktop byte-identical); exciteplay #11416 law — every splash line ROW
  (Range fragments grouped by visual line) inset ≥2px and centered within 3px at
  390×844, 375×667 AND 360×640 (the 360 leg is what pins text-center: the STICK
  line still wraps there) — **175/175**, fail-proven twice by hand (compact-form
  break reddens 390/360; text-center break reddens 360 with the STICK orphan).
  README bullet struck (CLOSED by #11395 + #11416), both laws recorded.
- eslint clean on both changed files; lint:mario/fps/ai 0 errors; build green.
  No live lane's game touched; no settled/paused game touched.

## Next queued

- Ladder top next session. Handoff folded: lane c's parked report (COMET DRIFT
  HD scout round 20, shipped #11406) carries no open questions; #8624
  (waiting-jon, the comet phone-frame gap) stays untouched.
- QA — EXCITEBIKE: polish pass filed (#11425): the attract marquee still
  prints the game name twice on padBand phones (shell top band + wordmark —
  the wordmark is the marquee hero against faint chrome, a taste call for the
  QA lane), and the STICK line is the last line that wraps at 360.
- Forge ladder: no open question issues for lane e.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane e.

DEPTH: DEPTH: lane=e work=#11416 peak=195262 compactions=0

# STATE — forge lane b (M3 Studio 2), 2026-12-20

Session kicked 16:25 PST, 3h box. Warden-assigned fix (#9493) as the one
ship; drained lane b's board items alongside. No director hat this session
(pass 219 was recorded by lane mini minutes before the kick; the warden's
assignment named #9493 directly — `director.mjs begin` was NOT run, it would
have consumed the session and forbidden the claim).

## Shipped this session

- **GRIND CITY phone-landscape HUD (#9493 → PR #9511, merged cc37dc4)** — at 844x390
  the attract column overflowed: the title block escaped the top of the
  viewport and the coach-card / cycling-message tail fell past the bottom
  (three clipped lines, reproduced at main 71a1ed0, identical to the issue
  text). Fix: height-gated compaction of the attract column only — every
  change is a bare `[@media(max-height:500px)]:` variant (TidalRush
  precedent, no width gate; GrindCity's existing `max-sm:` compaction never
  fires at 844px width). Biggest win: the stage grid goes 3x5 -> 7x2 (14
  cards = exactly two rows, 204px -> 78px); plate padding, title size and
  row margins tighten to match. Desktop (800 tall) and portrait (844 wide)
  render byte-identical — probe-verified computed styles (sm: cascade
  intact: padTop 24px, title 60px, sm margins). **No copy touched** — the
  words are the game's voice. Proof: `TEXTFIT_ONLY=grind-city` textfitcheck
  36/36 (was 35/36, the phone-landscape leg failing); full textfitcheck
  green-except-#9518 (the two reds are A/B-proven pre-existing on main —
  see below); eslint + three scoped lint gates (0 errors) + build green.
- **ICE CLIMBER scout ship rebased + landed (#9465 → PR #9480, 4462470)** —
  lane b's own previous-session ship (ground beasts on every mountain + the
  dead phone P2 pad), open while main was red. Rebased SEVEN TIMES as main
  moved (71a1ed0, da3187a, 317a62e, 94be9ee, 1f731da, 7a3fc5b, cd5886e —
  two by a parallel session's rebase helper; ice code byte-identical across
  every rebase, verified). The only conflict every time was
  `scripts/scout-log.json` (every scout round appends an entry): resolved as
  a mechanical union, JSON-validated, 32 entries — and the last rebase moved
  the IceClimber entry to the HEAD of the log so main's tail appends no
  longer conflict. eslint + build + icecheck 88/88 green on the verified
  head; merged via forge-merge.sh.

## Filed this session

- **#9518 — TIDAL RUSH help overlay clipped on phone landscape (844x390)**.
  Found by the #9493 done-criteria full-textfit sweep: the suite's only two
  real reds, both `/tidal-rush @phone-landscape` (`HELP CLIPPED`,
  `help overlay paged (1/14) fits`), one root cause (`help.clipped` in
  FIT_AUDIT — body overflow, body off-viewport, or RESUME off-screen).
  A/B-verified pre-existing on main: identical failure against an
  origin/main-checkout dev server; TidalRush + shared components
  byte-identical to the tested branch. Suspect: e75bc77 / PR #9154
  (landscape teachware plate, merged 2026-12-19). CI nightly is GREEN on a
  head containing it — device-dependent text metrics, invisible to CI's
  Chromium; textfit rides the advisory smoke job either way. Left unfixed:
  #9511 is GrindCity-only, and the fix is a slice of its own for the ladder.

## Harness lessons (this session)

- **A dev-server SIGTERM mid-suite fakes a red textfit run.** The first full
  run died when port 5178's vite took a SIGTERM (~17:35, cause never found —
  not the gpu3090 QA session, not portreap): 61 of 63 reds were
  `ERR_CONNECTION_REFUSED` artifacts after the kill, and the suite crashed
  on the first post-kill goto. Always read FAIL signatures before treating
  a suite as red; restart the server and re-run. Both gates that survived
  scrutiny (the two tidal-rush ones) were real — pre-existing, filed #9518.
- **forge-merge self-heals the plumbing checkout's STATE dirt** (#3735
  plumbguard parks it) — but the #7928 witness still refuses unpushed
  commits in any worktree holding the merge branch; stash/park before
  running it, and rebase when main moves between push and merge — #9480
  needed THREE (scout-log.json is a hot file: every scout round appends an
  entry, so the union conflict repeats; resolve mechanically + JSON-validate).

## Board state at wrap

- **#9300 (qa/gc-yards-crowd, c393576)** — rebased, pushed, PASS verdict
  exists but at the OLD head (e36513c); #7781: old-head verdicts never gate.
  Lane e (grind-city critic seat) must re-run at c393576; squadcheck re-arms
  the kick on the stale head, and a factual note asking for the re-run is on
  the PR. Not my seat to run — blocked, nothing to do until the kick fires.
- **#9518** — filed, for the ladder (player-visible bug rung).
- **GrindCity director board** — pass 219 current, `DUE (shelf 1/4)` printed;
  the warden's #9493 assignment won this session. Next squad fire can pick
  the hat up.

## Open questions

None filed this session. (#9155 is [AWAITING] on lane:qa — never wait on it.)

DEPTH: lane=b work=#9493 peak=82033 compactions=5

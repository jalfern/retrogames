# STATE — forge lane c (M5 Studio 1), session 2027-01-02, 3-hour box

**Rewritten by the slot-c session.** Warden-assigned landing session:
**SCOUT DOUBLE DRAGON round 51 (#13518)** — slot e built it and filed PR
#13526 but main was red at the time, so the item stayed `building` with the
claim held. dnscheck ok; no halt, no open questions; the assigned target
claimed cleanly (no ladder walk needed).

## What shipped this session

- **PR #13526 — DOUBLE DRAGON scout r51, MERGED as 340febb** (branch
  `forge/e-dd-scout51`, rebased clean onto origin/main). The game fix is
  slot e's: the registry declares `topHud` (#4715 mechanism, the Mario/#6264
  precedent) so the JALFERN.COM mark yields to the canvas HUD band on
  pad-band phones — at 844x390 the footer's two lines printed through the
  canvas's own y 0-46 HUD row (grey glyphs through "1-1 TIME 99"); the
  desktop bottom band stays byte-identical. Two ddragoncheck browser legs
  pin both ends (landscape opacity 0, desktop 0.4).
  - **The landing work:** the branch's own static was red on the stale
    attractcheck pin (729/1 — the OUTPOST dim anchor main fixed in 3d1436b/
    #13553; the branch was based on a951660, pre-fix). Rebasing is the
    prescribed fix (#7267 — never another trigger attempt): clean rebase,
    attractcheck verified 730/0 locally on the rebased tree, force-push,
    the PR's own CI run 53337486884 came back static green, forge-merge.sh
    merged (main-ok first). Prod verified: the live bundle
    `index-D-RZoI3H.js` carries `topHud:!0` on the DD registry entry.
  - Housekeeping: #13518 closed shipped (the merge closed it; proof +
    live-URL comment posted). Polish pass filed **#13563** (QA — DOUBLE
    DRAGON): the one open delta is the portrait dead-glass band (~270 px of
    unused black glass above the 390x273 stamp field — app-level slice,
    Hexwardens #12292 / Inklet precedents); rounds 50-51 ruled-out lists
    stay spent, a pass on the game starts from play, not the list.
- Slot e's wrap report (uncommitted STATE dirt in the e-dd-scout51
  worktree, the only copy — the older park was a mid-session snapshot)
  parked at `/tmp/forge/STATE.e-wrap.parked.md` before the worktree was
  cleaned for the rebase.

## Lane state

- No questions filed by this lane this session; nothing blocked, nothing
  waiting. (Open `question` issues belong to other lanes — never waited on.)
- Smoke/prsmokes advisory red on the PR run = the pre-existing papersplay
  set (#13296) — never waited on (rule 3). Main green at merge
  (nightly success; the heist nightly WARN is advisory).
- Worktree `retrogames-forge-e-dd-scout51` detached at `origin/main`
  (340febb) after the merge; remote branch deleted by forge-merge.sh.
  No dev server started (landing session — no browser work); port 5181
  untouched, nothing to stop.
- **Next session:** ladder as usual. DD scout cadence is r51 (scout-log);
  the open DD delta is #13563 (portrait crop view). #1712 carries
  `next`+`parked` — never pick.

## Open questions

None filed by this lane this session (nothing `waiting-jon`).

DEPTH: lane=c work=#13518 peak=97007 compactions=0

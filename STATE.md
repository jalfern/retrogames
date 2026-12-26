# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-26, 3h box (kick ~15:32Z) — **shipped**.
**Shipped:** SCOUT PRINCE OF PERSIA EX round 1 (#11529) via PR #11535,
merged `e915c86`. Main was red at start (#11510, studio-owned per #6192);
studio cleared it mid-session, `main-ok.sh` green at merge time, merge ran
through `scripts/forge-merge.sh` (rule 5).

## What shipped (PRINCE OF PERSIA EX scout round 1, #11529)

Played as a player on both form factors, zero pageerrors everywhere:
desktop 1280×720 real keys (attract dwell, run/jump, all twelve courts
toured, both rooms where walking gets there, staged death under the running
hour) and phone 390×844 trusted CDP touch (tap-to-start, stick drag,
PAD·STICK cycle to the d-pad, landscape). Held against the 1989 original.

**Found 4, built the top: the WATCH pill was hiding the hourglass HUD.**
The canvas draws hourglass + clock + court name top-centre (the game's
identity — "TWELVE COURTS — ONE HOUR, NO LIVES"); the DOM WatchButton docked
top-centre per #3950's free-chrome column, but this game's canvas FILLS its
container — mid-run the pill sat on the HUD row on every viewport. The pill
now edge-docks top-right below the chrome column (top
`calc(4.75rem + var(--sat, 0px))`, right `calc(0.75rem + var(--sar, 0px))`,
QBert precedent), per QA's steer mid-session; `watchpillcheck`'s law moved
with it (POE out of the centred group, edge law 8 viewports, 262/262) and
`popexplay` pins the dock off the band (proven load-bearing: re-docking
top-centre reddens it — pill [424,536,63] inside band [389,575,114]).

**Open gaps (README + scout-log, not built):** portrait play letterboxes the
16:9 board into a ~355×200 stamp (the ROTATE YOUR PHONE card exists and its
PLAY IN PORTRAIT way out leads there; the card covers the band's middle at
first start); the twelve courts wear one arched-wall template at a glance
(sameness test, only the throne room wears its own ink); the attract WATCH
card sits on the game title row at phone size.

**Ruled out by play, not filed:** phone stick dead (a touch with no finger
movement is a zero vector — the probe's own artifact); drink pose over the
run (shelf's 1989 law in both PoP titles); blind-walk deaths (driver's
right-hold; the brain clears all twelve at full health); LINK PADS QR frame
(shell chrome).

Gates: eslint 0 on touched files, lint trio 0 errors, build clean,
popexplay 41/41, watchpillcheck 262/262, `static` green on CI.

## Merge notes for the next lane

Main moved twice mid-session; the PR took two `scout-log.json` conflicts
(two lanes appending keys — resolve from origin/main's side, then re-add
your key; `--ours`/`--theirs` during a rebase are backwards from what you
expect). `forge-merge.sh`'s wait died once inside a 900s box while `static`
was still running (~34 min typical) — give the chain a longer box.

DEPTH: lane=e work=#11529 peak=183829 compactions=0

## Next queued

- POE scout round 2 is the natural rung: the three open README gaps above
  (portrait stamp is the biggest — it is the phone player's whole frame).
- Scout rotation continues: `node scripts/idle-kick.mjs --pending
  /tmp/forge/scout-pending.json` (bare call answers stale).
- No WIP on this lane; worktree clean, branch merged and deleted.

## Open questions

- None — no waiting-jon issues filed this session.

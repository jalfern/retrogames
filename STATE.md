# forge lane a — 2026-12-23 session wrap (23:16Z start, 3h box; slot a)

## Shipped this session

- **SCOUT TIDAL RUSH round 14 (#10532) — the rulebook learned STUNT, PR
  #10544, merged 40415b5.** The ladder re-run was empty (no halt/steer/
  red-main/claimable feedback/game-queue/bug); the scout kick stood. Played
  as a player on desktop 1280×720 (real keys) and phone 390×844 / 844×390
  (real CDP touch), zero pageerrors on every leg: the picker in all four
  modes, a real desktop STUNT run entered by clicking the STUNT chip and
  ridden with a gate-follow beat to the horn — organic BARREL ROLL +200 off
  a crest, 564 banked, sheet read STUNT · SUNNY · FIXED COURSE · 120s ·
  POINTS · 564, **NEW RECORD — FIRST RUN ON THIS MACHINE** — the pause card
  paged open mid-run, the picker walk re-probed with exact tagline
  extraction, and a real phone STUNT run via chip tap. Clean rematch
  verified: Space on the horn sheet re-ran STUNT (REC 564 book, 1:59.1
  counting — same mode, not a reset).
- **Found 1: STUNT was invisible in the rulebook.** The picker grew STUNT
  (#10438) but the registry text PauseOverlay renders never learned the
  fourth mode: the description stopped at TIME TRIALS, the controls'
  mode-walk line omitted STUNT, and there was no scoring row — `?` mid-STUNT
  taught nothing about the 120 s clock, the horn, the points or the POINTS
  BOOK. The arcade menu's tagline is a first-sentence teaser by design
  (`tagline()` splits at the first period), so the pause card is the only
  surface rendering the full mode list — and it was silent.
- **Built the same session (registry text only, `src/config/games.js`):**
  the description gains a STUNT RUN sentence (THE CUT striking the field to
  a solo rider, 120 s, the horn the only judge, points against the
  per-course POINTS BOOK); the controls gain the STUNT scoring row; the
  mode-walk line names all four modes. Proven in live play, not by source
  pin: the pause card paged mid-STUNT — page 2/5 carries the sentence, 4/5
  the row, 5/5 the walk line. README round-14 honest-gaps section +
  `scout-log.json` (found: 1) in the same commit. Gates: eslint clean,
  three scoped lints 0 errors, build ✓, tidalcheck 710/710.

## Lessons for the next slot-a session

- **Read the handler before declaring a dropped key.** This round's first
  driver read three ▼ presses as "only one landed" — it measured against the
  wrong direction. The attract handler steps ArrowDown by `order.length − 1`
  and ArrowUp by 1 (both wrap): ▲ walks RACE → BAY SERIES → TIME TRIAL →
  STUNT, ▼ the mirror. Six discrete presses advanced exactly one mode each;
  the walk was correct all along.
- **Chip selection can be class-based, not inline-styled.** Style-probing
  the mode chips returned null everywhere; the tagline (innerText, exact
  prefix match) is the source of truth for "which mode is selected".
- **Release every key before a terminal event.** The sheet and picker take
  ANY key; held steering keydowns leaked through the horn sheet's ~0.35 s
  window and re-seated a fresh RACE run. Poll `screen === 'over'` at 40 ms
  with all keys up — the clean sheet (and rematch contract) then reads true.
- **JSON files here carry `\u2014` escapes, not literal em dashes** — edit
  tools need the exact bytes; `cat -et` first when a match fails.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`); this session
  consumed the TIDAL RUSH scout kick (scout-log recorded, round 14).

## Open questions

- None from this session. (`statepark read` at wrap surfaced slot c's 00:56Z
  report — the GRIND CITY L11 wrap — folded: it carries no open questions.
  Main moved again mid-wrap — slot c's wrap #10557, DOUBLE DRAGON round 21
  record, FORGE d EAST DISTRICT, art myst — so `state/a-wrap` rebased onto
  1cf3ee5 with STATE.md resolved to this report, the newest handoff.)

## Wrap facts

- PR #10544 merged 40415b5; #10532 closed COMPLETED by the merge's Closes;
  `shipped` label posted, `building` removed (precedent #10438/#10272);
  wrap comment with the DEPTH line posted on the issue. **Prod proof:** the
  production bundle `/retrogames/assets/index-mcFNfGRK.js` (Vercel deploy of
  40415b5) carries `STUNT RUN (#10438)` ×1, `POINTS BOOK` ×2 and the
  controls row verbatim — the rulebook teaches STUNT in prod.
- Worktree `retrogames-forge-tidal-scout-r14`: forge-merge cleanup detached
  it at origin/main and deleted the remote branch; this wrap rides
  `state/a-wrap` (cut from 06b12f8, rebased onto 1cf3ee5 after main moved —
  the first merge attempt refused on a never-reported `static`, #7267 shape;
  `ci-reattach` named the conflicting PR, the rebase + fresh synchronize
  re-attached the run).
- Dev server :5173 stopped with `devstop.sh`. Main checkout untouched
  (plumbing); it re-detaches at the new origin/main after this PR merges.
- STATE.md commits via its own `state/a-wrap` PR (statewrap from the slot
  park), then the main checkout re-detaches at the new origin/main.
- depth recorded once at the true wrap (`/tmp/forge/depth.jsonl`).

DEPTH: lane=a work=#10532 peak=82547 compactions=5

// IDLE — what the builder does when the board holds nothing to claim (#841,
// extended to the whole shelf by #1571).
//
// The old rule STOPped the studio on an empty queue. The new tail of the
// claim order (after claimOrder misses and after the builder feedback rung —
// #6178: player bug reports are claimed directly by the builder, and the
// QA lane's own `QA —` passes stay with QA, never landing here) is two
// rungs: first Jon's flagship polish stage —
// one of his flagship games, oldest item in its README's honest-gaps list
// that no open QA issue already owns; then (#1571) the NEVER-DRY rung: the
// weakest game on the SHELF, judged by open QA feedback naming it plus the
// README honest gaps nobody owns. File the stage as its own issue, then
// claim it normally. STOP is legal only when the whole shelf is gap-free
// and unheld — and then the only question Jon ever sees is "which new
// flagship title?", at most once a week (lib/jonq.mjs caps it).
//
// Flagship order is Jon's (#841, extended by his answered dry-shelf question
// #2795 of 2026-11-20 — "both flagships starting with double dragon"):
// SSX, Emberwood, COMET DRIFT HD, Myst, DOUBLE DRAGON, R-TYPE.
//
// #7248: every picker in this file honors Jon's settled/paused list
// (scripts/settled.json, lib/settled.mjs) — a listed game is never returned
// by flagshipStage, qaIdleStage or weakestStage, in either state, however
// weak it scores. Running dry BECAUSE of the list is allowed: the lane goes
// deeper on an unlisted game or stops; it never falls back to a listed one.

import { settledState, listState, namesSettled } from './settled.mjs'
import { squadMatch, issueSquadSlug, titleSquadSlug } from './squads.mjs'
import { parseGapId } from './gapdedup.mjs'

export const FLAGSHIPS = ['SSX', 'Emberwood', 'COMET DRIFT HD', 'Myst', 'DOUBLE DRAGON', 'R-TYPE']

export const FLAGSHIP_DIRS = {
    'SSX': 'SSX',
    'Emberwood': 'Emberwood',
    'COMET DRIFT HD': 'CometDriftHD',
    'Myst': 'Myst',
    'DOUBLE DRAGON': 'DoubleDragon',
    'R-TYPE': 'RType',
}

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()

// #4120: punctuation fold — the #3788 law ("punctuation is folded to spaces
// first so `qa(contra):` still names CONTRA") applied to the matchers it
// skipped. Holds and gap-ownership compare issue titles against registry
// names; with punctuation preserved, twin spellings break them silently:
// the registry label `Q*BERT` vs a QA title writing `Q-BERT` missed the
// building-qa hold (2026-11-29, #4117) and idle-kick aimed slot b at the
// exact game QA was inside — phantom `KICK Q*BERT -1 weak`, the score
// produced entirely by the issue that held the game. Folding is a strict
// widening: any norm-substring match survives it (fold is substring-
// monotone), so it can only ADD holds and ADD ownership — the same safe
// asymmetry #3074 documents. It can never rekindle a suppressed gap or
// release a held game.
const fold = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()

// #12139: the bold-heading extractor — a bullet's declaration block, the
// leading `**…**`. '' when the bullet does not lead with one, so a
// heading-scoped law never fires on an undeclared bullet (fail-open, the
// #961 spirit: a record that does not declare names nothing).
const boldHeading = (g) => (String(g).match(/^\*{2}([\s\S]*?)\*{2}/) || ['', ''])[1]

// Parse a game README's "## Honest gaps" section into ordered gap strings.
// Top-level "- " bullets are gaps; indented continuation lines and sub-bullets
// belong to the gap they follow ("oldest" = first in README order).
// A bullet marked "**CLOSED by #<n>**" is shipped work, not a gap: keeping it
// re-kicks free lanes onto closed work (#961: Emberwood's portrait gap #0,
// closed by #959/#960, kept getting kicked because the marker was decorative).
// The by-less twin `CLOSED (#<n>)` declines the same way — #3813, at the filter.
// A bullet marked "**BLOCKED**" is the mirror case: fidelity-blocked work —
// behaviour whose spec is the original, where the original material that would
// define it is not in the repo and LANES.md's network boundary ("GitHub, npm,
// and docs you already use") says don't guess. It stays honest prose but must
// not score for weakestStage: a gap no lane may build is not weakness.
// Without this, every free session re-runs the same "is this gap actually
// buildable?" investigation before it can decline the kick (this session's
// #1571 kick named BOULDER DASH gap 0 — the amoeba reactivity law the slot-a
// lane had already ruled original-blocked on 2026-11-16, in its own STATE).
// Unlike CLOSED, BLOCKED names no PR — it owns nothing, it only declines.
// A bullet marked "**DISCLAIMER**" is the third class: a documented judgement
// call — a solver disclaimer (why FORGE's slack rule cannot apply), a decided
// state (a jonq answer or audit closed the question), or a non-feature by Jon's
// own rule. The prose stays in the README (it is still honest reporting), but a
// behaviour the maintainers chose on purpose is not weakness and must not score
// (#2488: GardenGuard's "No puzzle-slack solver" + auto-bank prose kept
// topping the ladder at 2 while the whole shelf waited for real work).
// Only the bold marker declines — the bare word must not, same law as BLOCKED.
// A `### Restored …` subsection inside Honest gaps is shipped history, not
// an open gap: that h3 class ends the section, and a bullet reading "Restored
// in the #N pass" is the same class as CLOSED by #N.
// Evidence (#3553, 2026-11-26): ADVENTURE scored 13 on never-dry where the
// honest count was 1 — nine of thirteen came from Restored subsections or the
// variant-selector line whose own SELECT GAME text names its shipping pass.
// #8546 (2026-12-18): the h3 stop is narrowed to the Restored CLASS. The old
// `/^##+\s/` break ended the section at ANY h3, and SSX carries five
// `### Scout #7294 round …` subsections inside Honest gaps — every bullet
// under them (round 3's two OPEN bullets included: #8544, #8543) was
// invisible to the picker, so `parseGaps(SSX)` read 0 while real work sat
// unread and the next scout tick re-answered SCOUT SSX. Scout-round h3s now
// stay INSIDE the section (their bullets score); only `### Restored …` still
// ends it. The #3553 Pitfall/ADVENTURE decline is kept by the Restored-h3
// break plus the "Restored in the #N" bullet filter below.
// #7122: numbered-list gaps count too. MarbleRush's whole honest list was
// written `1. …`-style, invisible to the dash-only matcher, so the never-dry
// board read dry while items 2–6 sat unworked (lane c found item 1 by hand
// 2026-12-13 and shipped #7116; RobotLab and BubbleBobble carried three
// numbered gaps each). A column-0 `N. ` starts a gap and an indented one
// continues the previous gap — the same law as `- ` bullets, so a nested
// numbered sub-item stays attached to its parent.
export function parseGaps(md) {
    const out = []
    let inSection = false
    for (const line of String(md || '').split('\n')) {
        if (/^##\s+Honest gaps/i.test(line)) { inSection = true; continue }
        if (inSection && (/^##\s/.test(line) || /^###\s+Restored/i.test(line))) break
        if (!inSection) continue
        const bullet = line.match(/^\s*(?:-|\d+\.) (.+)/)
        if (bullet) {
            if (/^(?:-|\d+\.) /.test(line)) out.push(bullet[1].trim())
            else if (out.length) out[out.length - 1] += ' ' + bullet[1].trim()
        } else if (/^\s+\S/.test(line) && out.length) {
            out[out.length - 1] += ' ' + line.trim()
        }
    }
    // #3672: strikethrough is the repo's dominant closed-gap notation —
    // `~~gap~~ #NNNN: what shipped instead` in ≥10 READMEs. Evidence
    // (2026-11-26): idle-kick scored CENTIPEDE 5 with three struck-through
    // bullets (#3620/#3631/#3632) and Pac-Man gap 0 the same shape; a
    // free lane had to recompute by hand to dodge it (#3661's note). A
    // top-level bullet that STARTS with ~~ is shipped work, not a gap;
    // a mid-bullet ~~ must not close the rest (the strikethroughs stay in
    // the README as history — the parser declines, the prose remains).
    // #3813: `CLOSED (#NNNN` is the by-less twin of CLOSED by #NNNN — the hash
    // carries the meaning, the preposition is decorative. Evidence (2026-11-27):
    // Pinball's shipped #3789-item-1 bullet (ball ghosts, live in index.jsx,
    // three pinballcheck pins, sibling issues closed) starts `**CLOSED (#3789
    // item 1)` and was the ONLY thing keeping idle-kick at `KICK PINBALL 0 weak`
    // on an otherwise fully-owned shelf — a free lane would file POLISH against
    // completed work. Same class as #961/#3672. The hash stays required: a bare
    // `CLOSED (` names nothing and must not decline.
    // #6989: a named-unit closure — `CLOSED by slice 2`, `CLOSED by rung 46`
    // — names the unit that closed it even without a `#hash`. Evidence
    // (2026-12-13): TIDAL RUSH's BAY SERIES bullet (every clause struck or
    // `CLOSED by slice/rung N`) phantom-kicked the never-dry stage `0 weak`
    // twice in one afternoon (#6989 filed 13:12Z; slot a's duplicate #7043
    // 14:38Z) — a free lane following the kick files POLISH against completed
    // work, the #3672/#3813 failure mode in its eighth shape. The unit word
    // stays REQUIRED: `CLOSED by 959` (no unit, no hash — #961's own pin)
    // still names nothing and must not decline. Whole-bullet like every
    // other CLOSED-by law here: a bullet carrying a named-unit closure is
    // shipped history, the prose remains in the README.
    // #7870: the SHIPPED twin of #3813 — `**SHIPPED (#<n>)` — names shipped,
    // README-documented work the way CLOSED (#<n>) does. Evidence (2026-12-15):
    // R-Type's Honest-gaps section carries `**SHIPPED (#7730) — …**` evidence
    // bullets, and idle-kick declined CLOSED (#N but not SHIPPED (#N, so the
    // fully-owned shelf phantom-kicked `KICK R-TYPE 0`. Same #961 law as every
    // clause above: the hash stays required — a bare `SHIPPED (` names nothing
    // and must not decline.
    // #9961: the inverted word order — HASH-THEN-WORD. Every law above is
    // CLAIM-WORD-THEN-HASH, so ICE CLIMBER's two evidence bullets — written
    // `**The thief's window (#9940, shipped).**` / `**The stage clock (#9940,
    // shipped).**` by PR 539a316 — survived parseGaps AND the #9710 sweep, and
    // idle-kick answered `KICK ICE CLIMBER CO-OP 0 weak` on a shelf whose
    // honest list was spent (lane e's never-dry session filed POLISH against
    // completed work — the #3672/#3813/#7870 failure mode inverted). The paren
    // anchor-then-word form declines the same way: `(#<n>` + a claim word
    // (closed/shipped/struck) with a comma/colon/dash/space between. The hash
    // stays required and the claim word stays required — `(#9940)` alone is a
    // reference, not a closure, and a claim with no anchor names nothing (#961
    // law). Whole-bullet like every law above: a bullet carrying `(#N,
    // shipped)` is shipped history, the prose remains in the README.
    // #9966: `CLOSED by this PR (#N)` — the closure marker with the PR named
    // in prose and the hash just outside the bold (`— **CLOSED by this PR**
    // (#9929):`). Evidence (2026-12-22): Emberwood's two scout-round closures
    // (#9929 bow cue, #9799 ice-blue glare) matched no law — `CLOSED by #\d+`
    // needs the hash adjacent, `CLOSED \(#\d+` needs the paren, and FIXED was
    // not in the vocabulary at all — so they survived as phantom gaps and
    // idle-kick answered `KICK Emberwood 0`, short-circuiting the
    // flagship/weakest/scout chain and masking the real answer (SCOUT MYST).
    // The hash stays required, same law as #961/#3813/#7870: a bare `by this
    // PR` names no shipped work and must not decline. FIXED joins CLOSED and
    // SHIPPED in the marker vocabulary; SHIPPED by this PR is the twin shape.
    // #10035 hole 1: the CLAIM-COLON form — `… nowhere on the card. CLOSED:
    // the pause card now carries a journey map` (Emberwood's shipped
    // journey-map bullet, 5b92790 / #10024). Every law above needs the hash
    // ADJACENT to the claim word or a named unit; this bullet records its
    // closure as a bare colon whose only anchor (#9799, the scout ref) sits
    // ~200 chars BEFORE it, past claimsClosure's 60-char window — so it
    // survived as an open gap and idle-kick answered `KICK Emberwood 0`,
    // short-circuiting the flagship/weakest/scout chain (the #9966 shape, one
    // notation newer). The colon IS the marker — a deliberate closure
    // declaration, not incidental prose — so a claim word + colon declines
    // WHEN the bullet also carries an issue anchor in its head window. The
    // #961 anchor law stays (a bare `CLOSED:` with no # anywhere names
    // nothing and must not decline); the anchor may sit anywhere in the head
    // (the "claim word with a hash in the head window" family the #9710 sweep
    // measures), not just adjacent to the colon.
    // #10035 hole 2: a scout RECEIPT is not a gap — `**Round 5 (scout slot c
    // 2026-12-22, #10009): coverage closed, no new gap — the rest ruled out
    // by play**` (CometDriftHD). Counting the receipt shifted the real
    // phone-frame bullet from index 0 to 1, staling #8624's `gap:
    // CometDriftHD#0` mechanical id: the id channel read `cometdrifthd#0`
    // (the receipt, not a gap) as owned and the real gap at index 1 — owned
    // by #8624 in prose, waiting-jon behind a real-device pass — as free, so
    // the warden fired `KICK COMET DRIFT HD 1` at work that was already
    // owned. Declining the receipt is correct on its own merits (a bullet
    // whose whole content is "this round found nothing" is history, not work)
    // AND it keeps the honest-gap indices stable for the id channel, so a
    // receipt prepended above a real gap can never stale its `#<n>` again.
    // #10136 (2026-12-22): the receipt family's ninth shape — the NOUN varies.
    // DoubleDragon's Round 2 verification receipt (QA lane gpu3090) reads
    // "played the issue's five checkpoints, no new delta found" — a natural
    // variation of hole 2's "no new gap" that `/no new gap/i` missed, so the
    // receipt parsed as gap 0, idle-kick answered `KICK DOUBLE DRAGON 0`
    // against a list the README itself declares "stands fully closed", and the
    // warden's tick read the same phantom ("weakest stage it saw: DOUBLE
    // DRAGON 0") — the #3672/#3813/#7870/#9961/#9966/#10035 failure mode in
    // its ninth shape (it misfired slot c's 2026-12-22 20:11Z session). The
    // receipt idiom is "no new <noun>": the clause now covers the observed
    // family (gap|delta); a tenth shape extends the family with its own
    // fixture, never a blanket decline.
    // #10147 (2026-12-22): the HASH-SANDWICH form — claim word, "by", an
    // article, the anchor, then a ship noun: Emberwood's boss-lair bullet
    // (`— **CLOSED by the #10124 ship**: bossHint signs at d1-e2 …`, shipped
    // in 466e575 / #10124) matched NO law. `CLOSED by #\d+` needs the hash
    // ADJACENT to "by" — the article between them is #9705's class (words
    // between "by" and the hash); `CLOSED \(#\d+` needs the paren, and the
    // bullet's only paren is the scout ref `(scout …, #10124 round 18)`
    // followed by " round", not a claim word; `by this PR` needs those exact
    // words; the claim-colon law's colon sits after "ship", not after the
    // claim word. So the shipped bullet parsed as gap 0 and idle-kick
    // answered `KICK Emberwood 0` (observed 2026-12-22T20:44Z, masked three
    // minutes later only by #10139's building-qa hold) — the #3672/#3813
    // failure mode in a new notation shape, and the predicted twin (the next
    // ship closing a bullet in the SAME idiom) would have manufactured a
    // second phantom beside it. The fix widens the adjacency law's filler
    // only: claim word + "by" + optional article + ADJACENT hash. FIXED and
    // SHIPPED join CLOSED (the #9966 vocabulary); the ship noun after the
    // hash is decoration — the anchor is the closure. The #961 anchor law is
    // untouched: `CLOSED by the key` (no hash) names nothing and stays a
    // gap, and `CLOSED by 959` (no #) still names nothing (jonqcheck pins).
    // #10449 (2026-12-23): the receipt family's TENTH shape — an adjectival
    // filler between "new" and the noun. DoubleDragon's Round 20 scout
    // receipt (slot c, #10434) reads "no new player-visible delta. Found:
    // 0." — one hyphenated adjective between "new" and "delta", past the
    // `no new (?:gap|delta)` adjacency law, so the receipt parsed as gap 0
    // and idle-kick answered `KICK DOUBLE DRAGON 0` against a list the
    // round itself declares found-0 (observed 2026-12-23T17:13Z on eada044;
    // the warden's tick read the same phantom into the session prompt) — the
    // #10035-hole-2/#10136 lineage in its tenth shape. The clause's own
    // comment named the prescription: "a tenth shape extends the family
    // with its own fixture, never a blanket decline." So the filler is
    // BOUNDED — at most two adjectival words (`[\w-]+`, hyphen included)
    // between "new" and the noun — and the noun vocabulary (gap|delta), the
    // substring law and the whole-bullet shape are untouched: "no new
    // mechanics" is not a receipt and stays a gap (neverbudrycheck pins both
    // boundaries).
    // #10509 (2026-12-23): the LEAD-DASH form — the dash twin of #10035
    // hole 1's colon law. CometDriftHD's camera-occlusion receipt (db948d9,
    // the #10447 ship; scout slot a witnesses 2026-12-23, #10431 rotation
    // round 11) records its closure as `**SHIPPED — the chase camera had no
    // occlusion law …** (#10447; scout slot a witnesses …)`: the claim word
    // LEADS the bullet, an em dash separates, and the anchor paren sits ~150
    // chars out — past the colon law's `:\s` (the bullet's only colons
    // follow "scenery" and "round 11)", never the claim word) and past
    // claimsClosure's 60-char bridge, so the picker AND the sweep were both
    // silent. The receipt parsed as gap 0 and idle-kick answered `KICK
    // COMET DRIFT HD 0` — observed twice within minutes of the merge (slot
    // a's derivation, slot b's warden kick) — the #3672/…/#10449 lineage in
    // its eleventh shape. THE LAW IS LEAD-SCOPED ON PURPOSE: mid-bullet, a
    // claim word followed by a dash is ordinary prose — the measured #9710
    // false-positive pair lives in this very README (the OPEN phone-audit
    // bullet's "the blind spot is closed —", char ~1120, with #7294 in the
    // head), and an anywhere-scoped `\b…\b` dash law would phantom-reject
    // exactly that bullet. So only a claim word at the bullet's LEAD (after
    // an optional bold marker, dash immediately after the word) declines —
    // and only with a `#\d+` in the 400-char head window; the #961 anchor
    // law stands: a bare lead-dash claim names nothing and stays a gap
    // (neverbudrycheck pins both boundaries).
    // #10666: `**Round 23, slot d's parallel play (…) — corroborates
    // found: 0.**` — DoubleDragon's zero-findings receipt declares its
    // count INSIDE the bold heading and carries no claim word and no
    // `no new <noun>` clause, so nothing above matched and the receipt
    // slipped through as gap 0 → `KICK DOUBLE DRAGON 0` against a found-0
    // list (observed 2026-12-23, gpu3090; the #3672/#3813/#7870/#9961/
    // #9966/#10035/#10136/#10147/#10449/#10509 lineage, twelfth shape).
    // A count declaration TERMINATING the heading — `found: 0` at the
    // bold-close — is a receipt, not work. The bold-close is the scope:
    // a mid-heading mention ("the last audit found: 0 of them measured,
    // and the gap stands.**") is not terminal and survives. Bounded to
    // the literal 0 (the #9966 measured law: a nonzero count is never a
    // receipt), same 400-char head window as the #9710 laws.
    // #10767: Galaga's honest-gaps list records two shipped bullets as
    // `**The run ended at stage three — BUILT (#10716).**` / `**No Challenging
    // Stage — BUILT (#10736).**` (L98/L103) — BUILT is the repo's ship verb
    // (TidalRush's changelog carries `BUILT (#N, …)` at L4049+), but the
    // vocabulary above knows CLOSED/SHIPPED/FIXED/STRUCK and not BUILT, so
    // both bullets survived as phantoms: idle-kick answered `KICK GALAGA 0
    // weak` and weakestStage scored the phantoms as unowned gaps (observed
    // 2026-12-24, slot b; the #3672/…/#10509/#10666 lineage, thirteenth
    // shape). The law is the #9966 FIXED shape scoped to the MEASURED PAREN
    // form: `BUILT` + `(#\d+` declines anywhere in the bullet — Galaga's
    // forms sit mid-bullet inside the bold heading, TidalRush's comma form
    // opens the same paren. The #961 anchor law stands: a bare `BUILT (` with
    // no hash names nothing and stays a gap (neverbudrycheck pins both).
    // #10800: IronKeep's secret-seams receipt writes `**Top gap — BUILT in this
    // PR (#10782): …**` — verb and anchor 12 chars apart, so the adjacent form
    // above missed it and the shipped bullet phantom-kicked `KICK IRONKEEP 0
    // weak` (observed 2026-12-24 ~15:45Z, forge slot d; the #961/…/#10767
    // lineage, fourteenth shape). The law widens to a MEASURED phrase window:
    // `BUILT` + up to four plain words + `(#\d+` declines; five or more words
    // between verb and anchor is prose and stays a gap (neverbudrycheck pins
    // the window's both edges and the real IronKeep README).
    // #10876: MOMENTUM RUNNER's scout-round-1 receipt (#10785/#10790,
    // f2be1f9, 2026-12-24) closes its two shipped bullets in notations no
    // law knew: `BUILT this session: … (#10785).` — the anchor measures at
    // char 409 of the 417-char bullet, 14 plain words past the verb, outside
    // #10800's {0,4}-word window AND 9 chars past the 400-char head window
    // the claim laws use — and `FIXED in the same PR: …` with no `#\d+`
    // anchor at all (the `by this PR` law demands hash, and the README never
    // cites f2be1f9's number). Both survived as phantoms: idle-kick answered
    // `KICK MOMENTUM RUNNER 0 weak` and weakestStage scored the two phantoms
    // as unowned gaps (observed 2026-12-24, QA gpu3090; the #961/…/#10767/
    // #10800 lineage, fifteenth and sixteenth shapes). Two bounded laws, and
    // a sweep of every game README measured the blast radius at exactly the
    // two phantoms: the SESSION-PHRASE receipt — `BUILT (this|the same)
    // (session|PR|pass)` + `#\d+` declines whatever follows the colon; the
    // phrase is the bounded scope (receipt vocabulary, not a generic claim
    // word), so the anchor is tested over the whole bullet — the measured one
    // outlives the head window by 9 chars — and the #961 edge stands: the
    // phrase with no anchor names nothing and stays a gap, and a near-miss
    // window (`BUILT during this session, after the audit sweep: … (#N)`) is
    // prose under both laws and stays one too — and the SAME-PR receipt, the
    // #6989 named-unit precedent extended: `(CLOSED|FIXED|SHIPPED) in the
    // same PR` declines without a hash, because the PR that carries the
    // bullet IS the anchor (neverbudrycheck pins both edges of both laws and
    // the real MomentumRunner README).
    // #11252: the receipt family's SEVENTEENTH shape — the BUILD-RECEIPT
    // idiom. DoubleDragon's Round 33 build receipt (2026-12-25, QA lane
    // gpu3090, built from #11139 item 3) heads its bullet
    // `**Round 33 (…) — Bolo's flank walks as an additional wave. Found: 0
    // (a ladder item, not a scout find). Built: 1.**` — the found-0 law
    // (#10666) demands `found: 0` at the BOLD-CLOSE and this heading instead
    // terminates on a build count, and the BUILT laws (#10767/#10800) demand
    // the `(#\d+` paren the idiom never writes ("built from #11139 item 3"
    // names its anchor bare). The shipped receipt parsed as gap 0 and
    // idle-kick answered `KICK DOUBLE DRAGON 0` — two lanes kicked on it in
    // one tick (slot c 20:30Z, slot b the same evening, 2026-12-25; the
    // #961/…/#10876 lineage, seventeenth shape). The law is the measured
    // idiom: `built from` + an optional article + an ADJACENT `#\d+` in the
    // head window declines — the phrase is build-report vocabulary (the round
    // names the ladder item it built from), and the #961 anchor law stands:
    // "built from a ladder item" with no hash names nothing and stays a gap
    // (neverbudrycheck pins both edges and the real Round 33 bullet).
    // #11394 (the eighteenth shape) added two laws off one measured receipt:
    // Dogfight's shipped steering fix records itself as
    // `**~~…~~** Fixed (#11230 gap 3, QA lane studio, 2026-12-26): …` — the
    // bold wrapper defeats the leading-`~~` strikethrough law, and the
    // word-then-paren-hash `Fixed (#N` form matches no claim law (the paren
    // family had CLOSED/SHIPPED only, the "by" law demands its preposition,
    // the colon law demands `FIXED:`). Slot b's never-dry kick answered
    // `KICK WWI DOGFIGHT 0 weak` on 2026-12-26 — a free lane aimed at closed
    // work. The two laws below are that measured idiom; the #961 anchor law
    // still guards both (a struck bullet needs no anchor — struck means
    // resolved — but "fixed" with no `(#N` names nothing and stays a gap).
    return out.filter((g) => !/CLOSED by #\d+/i.test(g) && !/CLOSED \(#\d+/i.test(g)
        && !/SHIPPED \(#\d+/i.test(g)
        && !/\bFIXED \(#\d+/i.test(g)
        && !/\bbuilt from (?:the )?#\d+/i.test(g.slice(0, 400))
        && !/BUILT(?:\s+[A-Za-z][A-Za-z0-9'’-]*){0,4}\s*\(#[0-9]+/i.test(g)
        && !(/\bBUILT (?:this|the same) (?:session|PR|pass)\b/i.test(g) && /#\d+/.test(g))
        && !/\(\s*#\d+\s*[,;:—-]?\s*(?:closed|shipped|struck)\b/i.test(g)
        && !/CLOSED by (slice|rung|step|batch|item|shake|sweep)\b/i.test(g)
        && !/\b(CLOSED|FIXED|SHIPPED) by this PR\b[\s\S]{0,12}#\d+/i.test(g)
        && !/\b(?:CLOSED|FIXED|SHIPPED) in the same PR\b/i.test(g)
        && !/\b(?:CLOSED|FIXED|SHIPPED)\b by (?:the )?#\d+/i.test(g)
        && !(/\b(?:CLOSED|FIXED|SHIPPED|STRUCK):\s/i.test(g) && /#\d+/.test(g.slice(0, 400)))
        && !(/^\*{0,2}(?:CLOSED|SHIPPED|FIXED|STRUCK)\s*[—–-]\s/.test(g.trim()) && /#\d+/.test(g.slice(0, 400)))
        && !/no new (?:[\w-]+[ -]+){0,2}(?:gap|delta)/i.test(g)
        && !/\bfound:\s*0\s*\.?\s*\*{2}/i.test(g.slice(0, 400))
        && !/\*\*BLOCKED\*\*/.test(g) && !/\*\*DISCLAIMER\*\*/.test(g)
        // #11963: the HEAD-DECLARATION idiom — a top-level bullet that LEADS
        // with `CHASED AND RULED OUT` is a disproof record, not a gap: same
        // species as **BLOCKED**/**DISCLAIMER** above, where the declaration IS
        // the marker and the parenthetical (slot/issue refs) is volatile
        // wrapping (#11306 — a bullet's wrapping is not its substance). The
        // scout playbook writes this idiom, and its work is the scout round
        // itself — already played and merged; re-chasing without new evidence
        // is what the record exists to prevent. Evidence (2026-12-27):
        // CometDriftHD's Honest gaps carried exactly two such records (studio
        // round 26's black slab + slot b round 28's refuted phone legs), each
        // with its `Do not re-chase` law at char ~1825 of ~1970 — past every
        // 400-char head window — and flagshipStage fired `KICK COMET DRIFT HD
        // 1` on a shelf whose honest list was spent. A mid-bullet "chased and
        // ruled out" phrase WITHOUT the head declaration stays a gap.
        && !/^\*{0,2}CHASED AND RULED OUT\b/i.test(g.trim())
        // #11963: the scout-round CLOSURE record — the #7294/#9961 scout shape
        // with a bold closure declaration: `(#N, scout round N) — **CLOSED by
        // the scout's build**: …`. The round label + issue reference is the
        // record's wrapping (#11306), the bold CLOSED is its declaration; the
        // `CLOSED by #N` law above needs the agent to BE the number, and this
        // agent is "the scout's build". Evidence (2026-12-27): PickRush's gap 0
        // — this exact bullet, #11943 CLOSED with the `shipped` label — parsed
        // as an open gap the moment the disproof records declined, and
        // idle-kick answered `KICK PICK RUSH 0 weak` on shipped work. Swept
        // repo-wide: exactly one bullet matches (the measured phantom), so the
        // law declines nothing else. `**OPEN** (scout round N, #N)` records are
        // NOT declined — the declaration must be a closure word.
        && !/\(\s*#\d+[^)]*\bscout round \d+[^)]*\)\s*[—–-]\s*\*\*(?:CLOSED|FIXED|SHIPPED)\b/i.test(g)
        && !/Restored (in|by)( the)? #\d+/i.test(g)
        // #11394: struck means resolved even when the markup bold-wraps the
        // strike (`**~~title~~**` — the measured Dogfight receipt shape); the
        // leading-`~~` test alone missed the bold prefix.
        && !/^\*{0,2}~~/.test(g.trim())
        // #11856: a disproof is a WHOLE-BULLET law. The CometDriftHD phone-legs
        // gap carried its do-not-claim record at char 2890 of a 4042-char
        // bullet — past every 400-char head window above — and the picker still
        // fired `KICK COMET DRIFT HD 1` on a doubly-owned gap (#8624 waiting-jon
        // + the README's own disproof bullet). A bullet that records `disproven`
        // work (the mechanical work is disproven, not undone) or an explicit
        // `do not re-file`/`do not re-claim` names nothing, wherever in the
        // bullet the record sits. claimsClosure (sweep-only) is untouched: the
        // sweep must still SEE disproven bullets to drain tolerated lists.
        && !/\bdisproven\b/i.test(g)
        // #11963: the measured verb extends file|claim → file|claim|chase —
        // both CometDriftHD disproof records say "Do not re-chase the slab
        // without new evidence" (the scout playbook's verb), and the #11856
        // position law (whole-bullet, past head windows) is exactly the law
        // that must see it: the record sat at char ~1825, the same deep-record
        // shape #11856 was filed for. The bare word "chase" never declines.
        && !/\bdo not re-(?:file|claim|chase)\b/i.test(g)
        // #12139: the FOUND-AND-BUILT heading declaration — the receipt
        // family's nineteenth shape. DoubleDragon's Round 43 scout record
        // (2026-12-27, scout #12029, slot c, SOUND lens) heads its bullet
        // `**Round 43 (…) — one real gap found and built: the blue seat's
        // death cry. Found: 1.**` — the heading declares its find was BUILT
        // and the colon clause names it. Every BUILT law demands a `#\d+`
        // anchor the idiom never writes (no paren, no "built from"), and the
        // found-count law (#10666) is bounded to the literal 0 (#9966's
        // measured law: a nonzero count is never a receipt) — but the nonzero
        // `Found: 1.` here completes a declaration that already says the find
        // was built, which is shipped history by the section's own title ("the
        // whole commission shipped; what's still short"). The receipt parsed
        // as gap 0 and idle-kick answered `KICK DOUBLE DRAGON 0` (observed
        // 2026-12-28 ~05:55Z; the warden's tick read the same phantom into
        // the session prompts — the third slot-c misfire after #10136/#10449,
        // and the next kicked lane would have filed POLISH against completed
        // work). THE LAW IS HEADING-SCOPED ON PURPOSE: the bold heading is
        // the record's declaration and `found and built` inside it is
        // build-report vocabulary; the same phrase in a bullet's PROSE merely
        // mentions a past build and stays a gap (an anywhere-scoped law would
        // phantom-reject exactly that bullet — the #10509 lead-scoping
        // precedent), and a bullet with NO bold heading is fail-open (a
        // non-bold record is a new shape, never a blanket decline). The #961
        // anchor law's purpose is served by the declaration itself: the colon
        // clause NAMES the built item, so the receipt cannot decline work it
        // does not name. Repo-wide sweep measured the blast radius at exactly
        // the one phantom (Round 29's twin idiom was already declined by the
        // #10876 session-phrase law).
        && !/\bfound and built\b/i.test(boldHeading(g))
        // #13174: the BUILT-HERE heading declaration — the receipt family's
        // twentieth shape. DoubleDragon's Round 47 scout record (2027-01-01,
        // scout #13160, slot a) heads its bullet `**Round 47 (…) — one gap,
        // built here. … Found: 1.**` — the lead clause declares the round's
        // own find was built INSIDE the round, and no BUILT law reaches it:
        // the #12139 law needs the literal `found and built` (this idiom
        // writes `gap, built here`), and every anchored law (#11394 and
        // siblings) demands a `#\d+` the receipt never gives. The receipt
        // parsed as gap 0 and the picker phantomed `KICK DOUBLE DRAGON 0`
        // (observed 2027-01-01, issue #13174). Heading-scoped and
        // count-anchored on purpose, same scoping law as #12139: the bold
        // heading is the record's declaration; the count (digit or
        // one/two/three) must sit within 32 chars of the built-verb with no
        // `.`/`;` boundary and no `not` between (negation survives —
        // TidalRush's `gap 2, not built here` OPEN records are noun-first
        // AND negated, both out of the law's reach); a bullet with no bold
        // heading is fail-open. `Round NN — one gap open: …` still scores
        // (no verb phrase). Repo-wide sweep measured the blast radius at
        // exactly the one phantom: Round 45's partial receipt (`The small
        // one is built here`) sits behind a period boundary and is already
        // declined by the #11394 BUILT-(`#N`) law via its nested `STRUCK —
        // built this session (#12682)`.
        && !/\b(?:one|two|three|\d+)\s+gaps?\b(?:(?!\bnot\b)[^.;]){0,32}?\b(?:built here|built this round|shipped here|built in this session)\b/i.test(boldHeading(g)))
}

// The #9710 sweep's claim law (gapclosurecheck consumes it here so the picker
// and the sweep share ONE law, and fixtures can pin it): a bullet CLAIMS
// closure when its HEAD (first 400 chars) carries a claim word near an issue
// anchor, in EITHER word order — word-then-hash ("CLOSED — X (#N)", "Closed by
// X (#N)", "STRUCK — shipped … (#N)") or the #9961 hash-then-word form, with
// or without parens ("(#N, shipped)", measured on ICE CLIMBER's evidence
// bullets; the bare "#N, shipped" mid-sentence counts too — parseGaps declines
// only the paren form, so the sweep must see both or the net has a hole). The
// head window is the law, measured 2026-12-21: every known phantom form leads
// with its claim inside the first 320 chars (MarbleMadness #9437 at 320,
// Centipede #9554 at 0, EraHop #7476 at ~130), while the measured
// false-positive pair buries theirs deep in long prose — CometDriftHD's
// OPEN-flagged audit bullet at char 1120, BubbleBobble's 22K-char
// pilot-ceiling changelog at 4132. The 400 window keeps a 2.8x margin over
// the nearest FP. Known limitation (v1): a claim buried past char 400 slips
// through; the tolerant list and the weekly audit are the safety net. A bare
// "CLOSED" with no anchor names nothing by design (#961 law) and is not swept.
// Vocabulary (#12212): closed|shipped|struck|fixed — FIXED joined the DECLINE
// marker vocabulary in #9966 ("FIXED joins CLOSED and SHIPPED in the marker
// vocabulary") but the sweep's claim law was never synced, so a FIXED-form
// claim no decline law reaches ("FIXED on this branch (#N" — GravelYard's two
// shipped-work bullets, #12007/PR #12011) survived parseGaps AND stayed
// invisible to the sweep whose whole job is catching it: idle-kick answered
// `KICK GRAVEL YARD 0 weak` on a game with zero open gaps. Measured at the
// sync: +fixed newly flags exactly those two bullets across all 109 swept
// READMEs and nothing else.
export function claimsClosure(g) {
    const head = g.slice(0, 400)
    return /(?:closed|shipped|struck|fixed)[^.]{0,60}#\d+/i.test(head)
        || /#\d+\s*[,;:—-]?\s*(?:closed|shipped|struck|fixed)\b/i.test(head)
}

// A gap is OWNED when an open QA issue already says it: the issue names its
// game (title or body) AND repeats the gap's opening words. When the match is
// ambiguous the builder treats the gap as owned — polish is QA's lane and this
// stage exists only for what QA has not reached (LANES.md rung 6).
//
// #11306: the bullet's WRAPPING is not its substance. A markdown fence and a
// round label (`SCOUT ROUND N —`, the #7294 scout shape) are volatile: a
// quoting issue may drop the label while repeating the substance verbatim —
// LANES.md rung 6 says an issue owns a gap when its body "repeats the gap's
// opening WORDS", and the wrap is not words. Measured on the 2026-12-26 board:
// #11296 quotes PapersPleaseMin's three scout bullets verbatim MINUS
// `**SCOUT ROUND 1 — `, so the old 40-char folded handle
// (`scout round 1 no interrogation the origi`) was absent from #11296, all
// three gaps read unowned, and idle-kick answered `KICK PAPERS, PLEASE-MIN
// 0 weak` every tick — breaking #3074's asymmetry (the declined work item
// must SUPPRESS the gaps it names). slot e re-derived the ownership by hand
// (~20 min); slot b hit the same board minutes earlier and filed #11301.
// ownsGap therefore tests TWO handles: the verbatim folded head (the old law
// — every existing ownership survives) and the substance head (the bullet
// folded with its volatile wrapping stripped). Monotone by construction:
// ownership may only GROW (#3074) — a quoted gap can never rekindle a kick.
const VOLATILE_HEAD = /^[\s*_`]+(?:\b(?:scout\s+)?round\s+\d+\b[\s—–:;-]*)?/i

// The gap bullet minus its volatile wrapping: leading markdown fences and a
// round label (`SCOUT ROUND 1 —`, `ROUND 2:`). Everything else is untouched —
// a plain or bold-label bullet (`**No magic.** …`) keeps its full head, so
// the substance handle equals the verbatim one for every shape but the
// round-label class. Evidence for the strip list is the board itself: the six
// ROUND-N bullets (PapersPleaseMin, Excitebike) are the only measured victims.
export function stripGapWrapping(g) {
    return String(g ?? '').replace(VOLATILE_HEAD, '')
}

export function ownsGap(qaIssues, game, gap, handleLen = 40) {
    // #4120: fold both sides — a verbatim handle always survives the fold,
    // twin punctuation ("Q*BERT" label vs `Q-BERT` title) now matches too.
    const handle = fold(gap).slice(0, handleLen)
    if (!handle) return true
    // #11306: the substance handle — the same window folded from the bullet
    // with its volatile wrapping stripped. The floor keeps the test a
    // substance test: under 12 folded chars (~two words) a handle proves no
    // repetition, only a label's ghost — a degenerate all-label bullet then
    // falls back to the verbatim handle's terms, the old law untouched.
    const substance = fold(stripGapWrapping(gap)).slice(0, handleLen)
    // #13054: the short-quote shape — a THIRD handle, the gap's leading bold
    // title folded on its own. 2027-01-01: #13027 quotes Arena Archery's gap
    // title verbatim ('One duel shape against the depth bar', 36 folded
    // chars) and stops there; both 40-char windows overshoot the quote into
    // the bullet's volatile wrapping (`** (scout round 2, #12982):`), so the
    // question issue — work Jon parked — was invisible to ownsGap and
    // idle-kick answered `KICK ARENA ARCHERY 0 weak` on it (#3672/#3813
    // phantom family, aimed at a parked question instead of shipped work).
    // A quoted handle that ends BEFORE char handleLen can never match a
    // window that straddles it; the title handle is the whole quote. The
    // substance floor applies (under 12 folded chars a title proves no
    // repetition, only a label's ghost) and the window cap holds (a title
    // longer than handleLen is already covered by the substance handle).
    // Monotone by construction: ownership may only GROW (#3074) — a quoted
    // gap can never rekindle a kick.
    const boldTitle = /^\*{2}(.+?)\*{2}/.exec(String(gap ?? ''))
    const title = boldTitle ? fold(boldTitle[1]) : ''
    const gameName = fold(game)
    return qaIssues.some((q) => {
        const text = `${q.title || ''} ${q.body || ''}`
        const n = fold(text)
        if (!n.includes(gameName)) return false
        return n.includes(handle)
            || (substance.length >= 12 && n.includes(substance))
            || (title.length >= 12 && title.length <= handleLen && n.includes(title))
    })
}

// #8721: the MECHANICAL ownership channel. `gap: <Dir>#<n>` on its own body
// line (the gapdedup id law) says "this issue owns that gap" even when the
// issue's title is about something else and its labels sit outside
// feedback/building-qa — #8624 owns `gap: CometDriftHD#0` while waiting on
// Jon under `waiting-jon` + `lane:games`, invisible to the qaIssues filter,
// and idle-kick still answered `KICK COMET DRIFT HD 0`. So the picker also
// consults ids, against ALL open issues (the caller's full list), matched on
// dir (case-insensitive, the parseGapId law) + index. Same safe direction as
// ownsGap: ownership may only GROW — an id can suppress a kick, never
// rekindle one (#3074). A missing/unparseable id owns nothing (fail open).
export function ownedGapIds(issues = []) {
    const ids = new Set()
    for (const i of issues) {
        const id = parseGapId(i.body)
        if (id) ids.add(`${id.dirLc}#${id.index}`)
    }
    return ids
}

// Flagship names held by open `building-qa` issues — QA is inside those games
// and the idle stage must never touch them. Derived live (#869: the warden
// needs the same skip the FORGE playbook promises, from the issue list).
export function heldGames(buildingQaIssues) {
    return FLAGSHIPS.filter((g) => buildingQaIssues.some(
        // #2571: title-only — QA/POLISH issue TITLES always name their game,
        // while bodies are exactly where why-weakest derivations verbatim-name
        // the SKIPPED candidates ("SSX/Emberwood/COMET/Myst gap-free"). Body
        // matching phantom-held every quoted title out of idle-kick.
        // #4120: fold both sides — twin punctuation must not miss a hold.
        (q) => fold(q.title || '').includes(fold(g))))
}

// Pick the flagship polish stage. gapsByGame: { <FLAGSHIPS name>: string[] }
// (README order = oldest first). qaIssues: open issues on the QA lanes
// (feedback/building-qa) as {title, body}. buildingQa: flagship names the QA
// lane currently holds — never touch those games. settled (#7248): parsed
// scripts/settled.json entries — a listed flagship is skipped (settled AND
// paused; only a jalfern `steer` overrides, and a steer never rides here).
// squadGames (#7557): squad slugs — a squad's game declines EVERY stage pick
// for lanes outside the squad (the fence: no pick, no scout, no polish).
// Returns { game, gap, index } or null (every gap owned => STOP is finally
// legal — and so is dry-because-listed). allIssues (#8721): the FULL open
// issue list — the mechanical `gap:` id channel reads bodies regardless of
// label, so the qaIssues filter must not hide an owner.
// jonIssues (#11856): open `waiting-jon` issues — until Jon answers, they own
// the gap they name (the boundary of #3074: ownership may only GROW). This is
// the title/body channel, not the id channel: #8624's stale `gap:
// CometDriftHD#0` id names ruled-out gap 0, never the phone-legs gap 1, so the
// id channel cannot see it — the waiting-jon issue's WORDS must. ownsGap's
// folded game-name + handle match keeps this boundary-safe: a waiting-jon
// issue that owns nothing matches nothing (#3074).
export function flagshipStage({ gapsByGame = {}, qaIssues = [], jonIssues = [], buildingQa = [], settled = [], squadGames = [], allIssues = [] } = {}) {
    const held = new Set(buildingQa.map(norm))
    const ownedIds = ownedGapIds(allIssues)
    const owners = qaIssues.concat(jonIssues)
    for (const game of FLAGSHIPS) {
        if (held.has(norm(game))) continue
        if (settledState(game, settled)) continue // #7248: Jon's list declines it
        if (squadGames.some((s) => squadMatch({ label: game }, s))) continue // #7557: the squad owns it
        const gaps = gapsByGame[game] || []
        const dirLc = String(FLAGSHIP_DIRS[game] || game).toLowerCase()
        for (let i = 0; i < gaps.length; i++) {
            if (ownedIds.has(`${dirLc}#${i}`)) continue // #8721: an open issue's mechanical id owns this gap
            if (!ownsGap(owners, game, gaps[i])) return { game, gap: gaps[i], index: i }
        }
    }
    return null
}

// #878 — the unified queue for a free QA lane. Builder and QA used to pull from
// separate queues, so a lane idled whenever its own queue ran dry: on Oct 23 the
// Studio QA stream sat idle for hours with feedback empty while SSX's honest gaps
// were unowned (the builder's flagship path, #869 idle-kick, only fires when the
// whole builder is free, so a busy builder left the flagship gaps to nobody).
//
// qaIdleStage is the pure half of that fix: name the flagship polish stage a
// free QA lane may take when there is no claimable feedback, or null. The
// unified order is steer/next/queue/feedback first (the caller asks only on a
// feedback miss), then the flagship stage. One lane per game is kept: every game
// another lane is already inside — a `building` title (the builder's live game)
// or a `building-qa` title (any QA lane) — is skipped, so the builder and a QA
// lane can never be sent at the same flagship. settled (#7248): parsed
// scripts/settled.json entries — a listed flagship is skipped in BOTH states
// (the automatic polish pass dies with the list; a player `feedback` bug on a
// settled game is still claimable feedback, so it keeps the QA lanes off the
// flagship stage via claimableFeedback above).
export function qaIdleStage({ issues = [], gapsByGame = {}, settled = [], squadGames = [] } = {}) {
    const lbl = (i, l) => (i.labels || []).includes(l)
    // #3093: `lane:manual` feedback belongs to a hand-run lane (docs/MANUAL-LANE.md) —
    // not claimable QA work, and it must not count as feedback that keeps the QA
    // lanes off flagship stages either.
    // #7557: a squad game's `squad:<game>` feedback routes to the squad — it is
    // not claimable by a QA lane, and it must not hold the QA lanes off the
    // flagship stage either. Two carriers: the label, and the game the title
    // names (an unlabeled player report on a squad game is squad work).
    const squadIssues = squadGames.map((g) => ({ game: g }))
    const squadIssue = (i) => squadGames.includes(issueSquadSlug(i)) || titleSquadSlug(i.title, squadIssues) != null
    const claimableFeedback = issues.some((i) => lbl(i, 'feedback') && !squadIssue(i)
        && !lbl(i, 'building-qa') && !lbl(i, 'waiting-jon') && !lbl(i, 'needs-approval') && !lbl(i, 'lane:manual'))
    if (claimableFeedback) return null
    const qaIssues = issues.filter((i) => (lbl(i, 'feedback') || lbl(i, 'building-qa')) && !squadIssue(i))
    const held = heldGames(issues.filter((i) => lbl(i, 'building') || lbl(i, 'building-qa')))
    // #8721: the id channel reads the FULL list — an owner labeled
    // waiting-jon/lane:games is exactly who the qaIssues filter hides.
    // #11856: and so does the title/body channel now — a waiting-jon issue
    // owns the gap its words name until Jon answers (ownership may only grow).
    const jonIssues = issues.filter((i) => lbl(i, 'waiting-jon'))
    return flagshipStage({ gapsByGame, qaIssues, jonIssues, buildingQa: held, settled, squadGames, allIssues: issues })
}

// ---- the never-dry rung (#1571) ----------------------------------------
// Jon's standing rule (#1544/#1557): the lanes never run dry. When the
// ladder (player-feedback rung included, #6178) and the flagship stage all
// miss, pick the weakest
// game on the shelf and ship one real gameplay fix. Weakest is judged by
// what the board can honestly see: open QA feedback naming the game, plus
// README honest gaps no QA issue owns. Ties break toward the older title
// (registry order — first registered weakens first), and one lane per game
// still holds: any title a `building` or `building-qa` issue is inside is
// skipped, exactly like flagshipStage skips QA-held flagships.

// Parse the registry's raw text into shelf order: [{dir, label}]. The
// registry imports each game by directory and each route entry carries the
// player-facing label; matching component aliases back to dirs lets the
// score name games the way feedback issues name them ("COMET DRIFT HD",
// not src/games/CometDrift). Plain Node cannot import the registry (JSX),
// so this is the honest static read — same shape modelindexcheck uses.
export function parseRegistry(text) {
    const aliasToDir = new Map()
    const out = []
    const seen = new Set()
    for (const line of String(text || '').split('\n')) {
        // #3479: the alias slot needs `\w+` — every *default* import
        // (`import DefenderGame from '../games/Defender'`) failed the old
        // optional-braces group, silently dropping 21 statically-imported
        // titles off the never-dry shelf (phantom idle-kick, 2026-11-26).
        const imp = line.match(/import\s+(?:\{[^}]*\}|\w+)\s+from\s+'\.\.\/games\/([\w]+)'/)
        if (imp) {
            const alias = line.match(/import\s+(\w+)\s+from/)?.[1]
            if (alias) aliasToDir.set(alias, imp[1])
            // #4142: named imports bind many components to one dir
            // (`import { ZorkI, ZorkII } from '../games/Zork'`) — map every
            // binding, the first label then sticks (one shelf entry per dir).
            else for (const nm of (line.match(/\{([^}]*)\}/)?.[1] || '').split(',')) {
                const n = nm.trim().split(/\s+as\s+/).pop().trim()
                if (n) aliasToDir.set(n, imp[1])
            }
            if (!seen.has(imp[1])) { seen.add(imp[1]); out.push({ dir: imp[1], label: null }) }
            continue
        }
        const lazy = line.match(/const\s+(\w+)\s*=\s*lazy\(\(\)\s*=>\s*import\('\.\.\/games\/([\w]+)'\)/)
        if (lazy) {
            aliasToDir.set(lazy[1], lazy[2])
            if (!seen.has(lazy[2])) { seen.add(lazy[2]); out.push({ dir: lazy[2], label: null }) }
        }
    }
    // Route entries are multi-line objects; scan the whole text so a
    // `component: X,` on one line and its `label: '…'` several lines down
    // still pair up (line-based matching silently labeled nothing, #1571).
    // #4142: BOTH quote styles. The js-dos block registers `label: "ULTIMA I"`
    // with double quotes; the single-quote-only regex silently dropped 8/93
    // labels, so those titles scored under raw dir identifiers (`ultima1`) and
    // Roman-numeral issue titles could neither hold nor name them.
    for (const m of String(text || '').matchAll(/component:\s*(\w+)\s*,\s*(?:[\w:'"\s\[\]{}.,-]*?\n\s*)?label:\s*(?:'([^']+)'|"([^"]+)")/g)) {
        const dir = aliasToDir.get(m[1])
        const hit = dir && out.find((g) => g.dir === dir)
        if (hit && hit.label == null) hit.label = m[2] || m[3]
    }
    return out
}

// "CometDrift" reads as "comet drift" — feedback issues name games in words.
const dirWords = (dir) => norm(String(dir).replace(/([a-z0-9])([A-Z])/g, '$1 $2'))

// games: registry order [{dir, label}] with gaps attached by the caller:
//   { dir, label, gaps: string[] }  (README order = oldest first)
// qaIssues: open feedback/building-qa issues {title, body, labels}.
//   Naming reads TITLES only (#4146 — #2571's law: bodies quote siblings and
//   commit scopes); gap ownership still matches title+body, substring-
//   conservative (#3074).
//   `waiting-jon` issues still OWN gaps (suppression, safe direction) but do
//   not NAMED-count toward weakness (#3074 — see the law in the loop).
//   QA's own work-item records (`QA — <GAME>: polish pass` and friends)
//   likewise do not NAMED-count (#2910 — #6178: those passes stay with QA)
//   but still own gaps (suppression stays).
// heldDirs: dirs another lane is inside (building / building-qa titles).
// jonIssues (#11856): open `waiting-jon` issues — they OWN the gaps they name
// (suppression, the safe direction of #3074: ownership may only grow) but do
// not NAMED-count toward weakness, same as qaIssues below. The title/body
// channel: ownsGap's folded game-name + handle match keeps a non-owner
// waiting-jon issue from declining anything.
// settled (#7248): parsed scripts/settled.json entries — a listed game is
// never the weakest pick, in either state, however weak it scores (a player
// `feedback` bug on it is still fixed through the ladder's feedback rung, not
// through this never-dry rung). Returns { game, dir, gap, index, score, weak: true } — gap/index point at
// the oldest UNOWNED README gap (gap null + index -1 when the game is only
// named by feedback and its gap list is empty), or null when nothing on the
// shelf is weak enough to matter (every score 0 — only then is STOP legal).
export function weakestStage({ games = [], qaIssues = [], jonIssues = [], heldDirs = [], settled = [], squadGames = [], allIssues = [] } = {}) {
    const held = new Set(heldDirs.map(norm))
    const ownedIds = ownedGapIds(allIssues) // #8721: mechanical `gap:` ids own gaps, any labels
    const owners = qaIssues.concat(jonIssues)
    let best = null
    for (const g of games) {
        if (held.has(norm(g.dir))) continue
        const name = g.label || dirWords(g.dir)
        if (/^demos?\b/i.test(name)) continue
        // #7248: Jon's settled/paused list declines the game for the
        // never-dry rung in BOTH states — every name form it carries (label,
        // raw dir, spaced dir words) is checked against the list.
        if (listState([g.label, g.dir, dirWords(g.dir)], settled)) continue
        // #7557: a squad's game declines the never-dry rung for lanes outside
        // the squad — the squad ships the game's plan, not the shelf's weakest.
        if (squadGames.some((s) => squadMatch(g, s))) continue
        // #4142: ownership ORs the game's name variants (label / camel-split /
        // raw dir). Before this fix `name` was all ownsGap ever saw; once labels
        // parse (#4142 fix A), an issue that owned the gap by dir-form reference
        // (`art(ultima4)` in prose) must KEEP owning it. Ownership may only
        // grow — no suppressed gap rekindles (#3074 law).
        // #8721: + the mechanical channel — a `gap: <dir>#<n>` id line on any
        // open issue owns that index, whatever the labels say.
        const owned = (x, i) => ownsGap(owners, name, x)
            || ownsGap(owners, dirWords(g.dir), x)
            || ownsGap(owners, g.dir, x)
            || ownedIds.has(`${String(g.dir).toLowerCase()}#${i}`)
        const gaps = (g.gaps || []).filter((x, i) => !owned(x, i))
        // #4142: TWO naming channels, #4146: BOTH title-only. Prose names
        // (the registry label, a camel-split dir — "GrindCity" → "grind city")
        // and unsplit dir identifiers ("ultima1") name the game from its
        // TITLE (#2571: titles name their game; bodies quote things). The
        // body channel scored a sibling phantom on every e″ rotation pass:
        // #4145 `QA — ULTIMA III` said "oldest cohort on the shelf alongside
        // Ultima IV/V" and made ULTIMA IV `-1 weak` with zero gaps and zero
        // complaints — derivation prose cross-references siblings, it does
        // not complain about them. QA/POLISH/feedback conventions always
        // title-name their game, and #3788's word-boundary fold still guards
        // the title. Ownership/held matching STAYS title+body substring
        // conservative (#3074): only false weakness is removed here.
        const prose = []
        const ident = [norm(g.dir)]
        if (g.label) prose.push(norm(g.label))
        const dwords = dirWords(g.dir)
        ;(dwords.includes(' ') ? prose : ident).push(dwords)
        // #3074: a `waiting-jon` feedback names weakness no lane may act on.
        // The library's own law — BLOCKED gaps ("a gap no lane may build is
        // not weakness") and #2488's DISCLAIMER rule — declines unactionable
        // README bullets; the named count must honour the same law or a frozen
        // QA item keeps its title weakest forever. Evidence: Nov 23, idle-kick
        // answered `KICK CONTRA -1 weak` on a shelf with zero unowned gaps,
        // the score produced entirely by #2971 (feedback + waiting-jon) —
        // both builder slots re-kick at CONTRA every tick until Jon's phone
        // lands, and three same-source overrides (#3064/#3066/#3067) were all
        // this phantom rung. NOTE the asymmetry: ownership STAYS label-blind
        // (above) — a waiting-jon issue still suppresses the gaps it owns, so
        // this filter can never turn a suppressed gap into a fresh kick.
        const named = qaIssues.filter((q) => {
            if ((q.labels || []).includes('waiting-jon')) return false
            // #3093: same law — a fix owned by a hand-run lane (`lane:manual`)
            // is weakness no automatic lane may act on.
            if ((q.labels || []).includes('lane:manual')) return false
            // #2910: QA's own work items are not builder weakness. FORGE-QA
            // files polish work as `QA — <GAME>: <work item>` — polish pass,
            // art & fidelity pass, polish round N, first-time player pass —
            // with the `feedback` label, and #6178 keeps those passes with
            // QA: the builder feedback rung claims PLAYER bug reports. Counting
            // them scored the kick at the exact work a builder may not take:
            // 2026-12-13, `KICK TIDAL RUSH -1 weak` on a gap-free README whose
            // only named source was #6513 (`QA — TIDAL RUSH: polish pass
            // (rung 14 — the gate approach)`), and the same shelf answered
            // NONE the moment QA claimed the item (building-qa hold) — the
            // kick alternated between KICK and NONE with the lane that filed
            // it. The decline is the work-item SHAPE, not the `QA —` prefix:
            // a complaint wearing the prefix still names weakness (`QA — PONG:
            // kickback feel is dead` is #3981's own boundary; `QA — contra:
            // scroll lock` is lanecheck A11e2). #3074 asymmetry holds: only
            // false weakness is removed — ownership and holds are untouched,
            // so a declined work item still SUPPRESSES the gaps it names.
            // #9063/#9075 (2026-12-19): the same leak in QA's RANKED ART-GAP
            // shape — `QA — QBERT: art gaps 2-5 from the #9058 pass` scored
            // `KICK Q*BERT -1 weak` (index -1: named-only, README gap-free)
            // and held the SCOUT rung (#7294) shut behind false weakness:
            // weakestStage never misses while a phantom kick scores. A ranked
            // gap list pulled from an internal pass is a work-item record
            // like the polish passes above — a player complaint neither
            // numbers gaps nor cites a forge pass number. Same prefix law:
            // only the QA-record shape declines; real art complaints wearing
            // `QA —` keep their full power (#3981 boundary).
            if (/^QA\s*[—–-]/.test(q.title || '')
                && /\b(polish pass(es)?|polish round|polish carry|fidelity pass|first-time player pass|art gaps? \d|from the #\d+ pass)\b/i.test(q.title || '')) return false
            // #3981: the phantom's own reporter is not weakness. Meta-issues
            // about the kick machinery quote the verdict (`KICK <GAME> …` in
            // caps, the kick's output format) or open with `idle-kick:` — and
            // the quote names its own game, so a filed phantom keeps manufacturing
            // itself after its real cause is fixed: on 2026-11-29, once the
            // unreproducible fetch state was gone, `node scripts/idle-kick.mjs`
            // still answered `KICK BRITANNIA -1 weak` — score 1, named entirely
            // by #3981's title. A game cannot be weak because an issue exists
            // about kicking it. Title-only (same law as #2571/#3074: titles are
            // the shape); real feedback (`QA — <GAME>: …`) never matches.
            if (/idle-kick/i.test(q.title || '') || /\bKICK\s+[A-Z0-9]/.test(q.title || '')) return false
            // #3788: word-boundary naming. Substring matching manufactured a
            // phantom `KICK CONTRA -1 weak` on 2026-11-27 — a QA issue said
            // "parity-pinned art-kit contract", and "contract" CONTAINS
            // "contra". Weakness must be named, not embedded. Punctuation is
            // folded to spaces first so `qa(contra):` still names CONTRA.
            // Ownership/held matching stays substring-conservative (#3074):
            // this asymmetry only removes false weakness, never rekindles a
            // suppressed gap or an unheld-but-adjacent title.
            // #3788: word-boundary naming. Substring matching manufactured a
            // phantom `KICK CONTRA -1 weak` on 2026-11-27 — "parity-pinned
            // art-kit contract" CONTAINS "contra". Weakness must be named, not
            // embedded. Punctuation is folded to spaces first so `qa(contra):`
            // still names CONTRA. (#4146: the fold now applies to the title,
            // the only channel — bodies quote siblings and commit scopes.)
            const nt = ` ${norm(q.title || '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ')} `
            return prose.some((w) => w.length > 2 && nt.includes(` ${w} `))
                || ident.some((w) => w.length > 3 && nt.includes(` ${w} `))
        }).length
        const score = gaps.length + named
        if (score > 0 && (!best || score > best.score)) {
            best = {
                game: name, dir: g.dir,
                gap: gaps[0] || null,
                index: gaps.length ? (g.gaps || []).indexOf(gaps[0]) : -1,
                score, weak: true,
            }
        }
    }
    return best
}

// #10461 fix 1 — a squad lane's OWN-game scout stage, run ONLY for lanes on
// the squad (the #7557 fence is per-lane, not a ban on the game): when the
// squad's shelf is empty the lane scouts the squad's own game ahead of any
// other game — Jon's goal-issue words first, the shipped reference capture
// second, the README third — and lands what is furthest from them as slices
// with a quality and a run onto the squad's shelf (director.mjs slice). It
// does NOT need the README's Honest gaps to be non-empty, and #8391's
// capture ordering never runs here (the goal issue is the top source, not
// whatever forge-reference happens to carry).
// shelf = the registry entries ({dir, label}) — the squad's game is looked up
// by squadMatch so the stage can name the registry dir (the scout-log key);
// a squad whose game is not on the registry still answers (the slug names
// it). Returns { game: <slug>, dir, squadScout: true } or null when the lane
// is on no squad — the caller (idle-kick.mjs --lane) checks shelf dryness
// first: this stage fires only for a dry shelf.
export function squadScoutStage(squads, lane, shelf, pending = {}) {
    const mine = (squads || []).find((s) => (s.lanes || []).includes(lane))
    if (!mine) return null
    const entry = (shelf || []).find((g) => squadMatch(g, mine.game))
    // #10647: the squad's own game already answered as SCOUT (a fresh
    // pending marker) falls through to null, so the lane takes the regular
    // ladder instead of scouting the same game twice. An off-registry squad
    // resolves dir '' — never treated as pending, nothing to dedupe on.
    const dir = entry ? entry.dir : ''
    if (dir && scoutPendingFresh(pending, dir)) return null
    return { game: mine.game, dir, squadScout: true }
}

// ---- the scouting stage (#7294, Jon 2026-12-14) --------------------------
// The honest-gap list is FINITE: lanes close its bullets (CLOSED by #N,
// strike-through, named-unit closures) far faster than anyone writes new
// ones, and a board with zero open gaps is not dry work — it is an empty
// list. Evidence (Jon, #7294): on the night of 2026-12-13/14 three M5
// Studio lanes sat idle up to 1h45m while idle-kick answered NONE; at the
// tip that morning 97 registry games carried 9 open gaps in 2 games, both
// held, and the queue had 0 game-queue / 0 steer. A finite list cannot be
// a never-dry rung, so the picker does not stop on it: it SCOUTS. A
// scouting session plays the named game as a player would, holds it against
// the original it is modelled on and the bar in docs/ART.md, and writes
// what a player would notice as new Honest-gaps bullets — then builds the
// top one (LANES.md rung 6). The written list refills from play, and the
// next tick's ladder has real work again.
//
// Jon's order (#7294): his flagships FIRST — Grind City, Tidal Rush,
// Double Dragon, R-TYPE, then the FLAGSHIPS list (deduped) — then the least
// recently scouted UNLISTED game. Never a settled/paused game (#7248, both
// states, every name form), never a game a live lane is inside (heldDirs —
// one lane per game), never a demo. Rotation: scripts/scout-log.json
// records when each game was last scouted and what it found
// ({ "<Dir>": { last, found, note } }); within a tier the least recently
// scouted goes first (never-scouted = oldest), so a dry game is not
// re-scouted every tick. The picker only READS the log — scouting sessions
// write it and commit it with their PR; a missing or malformed file fails
// open to {} at the caller (settled.json's law), and an unreadable entry
// reads as never-scouted.
//
// games: registry order [{dir, label}] (gaps irrelevant — scouting names a
// game, not a gap; when this stage fires the written list is empty by
// definition). heldDirs: dirs another lane is inside (building /
// building-qa titles). settled: parsed scripts/settled.json entries.
// scoutLog: parsed scripts/scout-log.json. pending: parsed
// $LOG_DIR/scout-pending.json — { "<Dir>": { slot, ts } }, the marker
// idle-kick stamps when it answers SCOUT <GAME>, so two parallel lanes three
// minutes apart do not both get the same game (#10647). Entries older than
// SCOUT_PENDING_TTL_MS are ignored (fail-open, both directions).
// Returns { game, dir, scout: true } — or null when EVERY candidate is held
// by a live lane, declined by Jon's list, or already scouted-pending: the
// lone legal NONE (#7294 Done-when — "never NONE, unless every unlisted game
// is held by a live lane" or pending in flight).

// #10647: pending-scout markers live in the warden's $LOG_DIR
// (scout-pending.json, keyed by registry dir — machine-local, never a repo
// file: the warden checks out origin/main and a locally-written tracked file
// would conflict). Shape { "<Dir>": { slot, ts } }. A marker older than one
// scout round (3h) is ignored: a stale marker must not dry the shelf, and a
// crashed session's marker expires on its own. TTL only — a scout-log commit
// never clears a marker, so rotation cannot re-pick a just-scouted game.
export const SCOUT_PENDING_TTL_MS = 3 * 3600 * 1000

export function scoutPendingFresh(pending, dir, now = Date.now()) {
    if (!dir) return false
    const e = pending && typeof pending === 'object' ? pending[dir] : null
    if (!e || typeof e !== 'object') return false
    const t = typeof e.ts === 'string' ? Date.parse(e.ts) : Number(e.ts)
    return Number.isFinite(t) && now - t < SCOUT_PENDING_TTL_MS
}

// Jon's scouting order (#7294): the flagships he named, in the order he
// named them, then the FLAGSHIPS list (#841, extended by #2795) deduped
// behind them.
export const SCOUT_ORDER = (() => {
    const named = ['GRIND CITY', 'TIDAL RUSH', 'DOUBLE DRAGON', 'R-TYPE']
    const out = []
    for (const n of [...named, ...FLAGSHIPS]) if (!out.includes(n)) out.push(n)
    return out
})()

export function scoutStage({ games = [], heldDirs = [], settled = [], scoutLog = {}, squadGames = [], pending = {} } = {}) {
    const held = new Set(heldDirs.map(norm))
    // -1 = never scouted (or an unreadable entry): older than any real
    // timestamp, and -1 - -1 = 0 keeps the comparator total (a -Infinity
    // sentinel would make the comparison NaN).
    const lastOf = (dir) => {
        const e = scoutLog && typeof scoutLog === 'object' ? scoutLog[dir] : null
        const t = e && typeof e.last === 'string' ? Date.parse(e.last) : NaN
        return Number.isFinite(t) ? t : -1
    }
    // A candidate is scoutable when no lane is inside it, it is not a demo,
    // Jon's list does not decline it (#7248 — every name form it carries,
    // same law as weakestStage), no squad owns it (#7557 — a squad's
    // game is scouted by the squad, never by a lane outside the fence),
    // and no lane was answered SCOUT for it moments ago (#10647 — a fresh
    // pending marker; an expired one reads as scoutable again).
    const scoutable = (g) => !held.has(norm(g.dir))
        && !/^demos?\b/i.test(g.label || dirWords(g.dir))
        && !listState([g.label, g.dir, dirWords(g.dir)], settled)
        && !squadGames.some((s) => squadMatch(g, s))
        && !scoutPendingFresh(pending, g.dir)
    const tier1 = []
    const taken = new Set()
    for (const w of SCOUT_ORDER) {
        const g = games.find((x) => !taken.has(x.dir) && scoutable(x)
            && [fold(x.label || ''), fold(dirWords(x.dir)), fold(x.dir)].includes(fold(w)))
        // A flagship with no registry entry is skipped: the picker scouts
        // the shelf as it is, not from memory (#4142's law).
        if (g) { taken.add(g.dir); tier1.push(g) }
    }
    const tier2 = games.filter((g) => !taken.has(g.dir) && scoutable(g))
    // Tier first — Jon's flagships outrank the unlisted shelf — then
    // rotation WITHIN each tier: least recently scouted first. Stable
    // sorts keep the insertion order (SCOUT_ORDER / registry) on ties, so
    // an empty log scouts the flagship list top to bottom.
    const byAge = (a, b) => lastOf(a.dir) - lastOf(b.dir)
    const pool = [...tier1.sort(byAge), ...tier2.sort(byAge)]
    if (!pool.length) return null
    const g = pool[0]
    return { game: g.label || dirWords(g.dir), dir: g.dir, scout: true }
}

// Dirs held by open building/building-qa issues — same one-lane-per-game law
// heldGames() applies to the flagships, for the whole shelf.
export function heldDirs(games, issues) {
    // #7289: every name form a game carries — label, camel-split dir words,
    // raw dir — folded (#4120). The suffix rule below extends a NAMED form.
    const formsOf = (g) => {
        const f = []
        if (g.label) f.push(fold(g.label))
        f.push(fold(dirWords(g.dir)))
        f.push(fold(g.dir))
        return f
    }
    // #7289: per building-issue title, the registry name forms the title
    // fully contains — per named game only its LONGEST contained form, so a
    // title naming `SUPER MARIO BROS` extends from the full label and not
    // from the shorter camel-split dir form `super mario` (which would also
    // hold `SUPER MARIO KART`, a different game — a false hold starves the
    // kick, #3074). Suffix variants escaped the hold entirely: #7243's
    // title names `PRINCE OF PERSIA` while the registry also carries
    // `PRINCE OF PERSIA EX` (dir PrinceOfPersiaEx, the #7243 fork) — the
    // title never contains the full EX label/dir form, so the EX dir was
    // never held and the never-dry kick aimed free lanes at the exact game
    // another lane was inside (`KICK PRINCE OF PERSIA EX 0 weak`,
    // 2026-12-14). A title naming a game now holds every registry entry
    // whose name form EXTENDS a named form by suffix words (`… EX`, `… HD`,
    // `… II`). Over-holding is the safe asymmetry (#3074): a false hold
    // starves a kick, a false release collides lanes. Title-only (#2571),
    // substring-conservative (#3074), folded (#4120) — those laws are
    // unchanged; holds only grow.
    const namedCache = new Map()
    const namedForms = (q) => {
        const n = fold(q.title || '')
        if (namedCache.has(n)) return namedCache.get(n)
        const set = new Set()
        for (const g of games) {
            let best = ''
            for (const f of formsOf(g)) {
                if (f && n.includes(f) && f.length > best.length) best = f
            }
            if (best) set.add(best)
        }
        namedCache.set(n, set)
        return set
    }
    return games.filter((g) => issues.some((q) => {
        const lbl = q.labels || []
        if (!lbl.includes('building') && !lbl.includes('building-qa')) return false
        // #2571: title-only, same law as heldGames — bodies quote ladders.
        // #4120: fold both sides — a title writing `Q-BERT` must hold the
        // registry label `Q*BERT`; norm preserved the punctuation difference
        // and the phantom kick fired at the game QA was inside.
        const n = fold(q.title || '')
        if ((g.label && n.includes(fold(g.label))) || n.includes(fold(dirWords(g.dir))) || n.includes(fold(g.dir))) return true
        // #7289: suffix-variant hold — a named registry form that is a
        // proper word-prefix of this game's name form holds it too. (A form
        // of g itself can never land here: if the title contained it, the
        // check above already held g.)
        for (const f of formsOf(g)) {
            for (const p of namedForms(q)) {
                if (f.length > p.length && f.startsWith(p + ' ')) return true
            }
        }
        return false
    })).map((g) => g.dir)
}

// ---- per-slot never-dry eligibility (#1615) --------------------------
// The #869 idle-kick predates the second builder slot: the warden asked it
// under `ALIVE == no` (slot a's pgrep) and kickstarted com.jalfern.forge
// only, so on Nov 5 the pulse sat at builders=0/2 queue=0 with slot b free
// and never aimed at a stage. #1615: EVERY free builder slot earns the
// never-dry kick when its ladder came up empty, throttled to one such kick
// per slot per 30 minutes so a slot that keeps finding nothing worth doing
// cannot loop, and a halt still freezes the whole thing.
// slots: [{ id, free, loaded, target, lastKick }] —
//   free    no session of this slot is running (and no QA item in its slot)
//   loaded  its launchd job is installed (the #1258 trial is retired, #5440)
//   target  step 4 handed this slot real work THIS tick — step 4 owns it
//   lastKick epoch seconds of this slot's last never-dry kick, null = never
// Returns the eligible slots in slot order; "queue has a stage" stays
// idle-kick.mjs's answer — this only says who may be asked to hear it.
export function neverDrySlots({ halted = false, slots = [], now = 0, throttleSec = 1800 } = {}) {
    if (halted) return []
    return slots.filter((s) => s && s.free === true
        && s.loaded !== false
        && !s.target
        && (s.lastKick == null || now - s.lastKick >= throttleSec))
}

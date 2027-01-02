#!/usr/bin/env node
// #7557 — proof that forge squads fence the factory. The done-whens from the
// issue, one by one, against the REAL libs and the REAL binaries:
//
//   1. a squad lane never plans a non-squad item (builderLadder's per-lane
//      fence, lib/lanes.mjs — both carriers: the `squad:<game>` label AND
//      the game the title names);
//   2. a non-squad lane never plans, scouts, never-dry-picks or polishes the
//      squad's game (builderLadder, flagshipStage/weakestStage/scoutStage/
//      qaIdleStage in lib/idle.mjs, and the claim gate scripts/squadgate.mjs);
//   3. `unfocus` restores today's behaviour exactly (squads=[] deep-equals
//      the no-squads plan, which equals the pre-#7557 shared-shift ladder;
//      a stale `squad:<game>` label with no config is plain queue work);
//   4. item 6: a squad lane whose shelf is dry falls back to the default
//      queue and the bin says so (SQUAD_FALLBACK — the warden's pulse line);
//      the bin's plan output is exactly 14 lines, the warden eval's window;
//   5. item 4: `--lanes N` prefers the M5 Studio lanes + the M5 mini, and
//      the config may name lanes explicitly;
//   6. `forge focus grind-city --lanes 4` writes a valid config with four
//      named lanes and `forge unfocus` removes it — and NEITHER command can
//      kill a session (structural: squadcli spawns nothing, signals nothing;
//      forge's focus/unfocus arm is pure delegation). `forge status` shows
//      the squads off the checkout's own tree (pinned in section 10 — the
//      status line itself needs the live main checkout + gh, which a CI
//      fixture cannot carry; the CLI + pins prove the pieces);
//   7. the config schema is loud: a malformed file is named, never silently
//      skipped (the settled.mjs law, #7248) — while every production reader
//      of the dir fails OPEN (a bad config never bricks the factory);
//   8. the wiring is pinned where it lives: the warden + forge lane-table
//      closures carry lib/squads.mjs, both claim scripts run the gate,
//      package.json/ci.yml/checks.mjs carry squadcheck.
//
// #7941 adds the critic seat's law (section 12): the `critic` config field is
// validated and refused when it is a build lane — the seat takes no build
// work from the squad by construction — and both displays (forge status, the
// warden pulse) carry it. The trigger's own proofs ride section 13.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    SQUAD_LANE_ORDER, parseSquadFile, parseSquadsDir, squadSlug, squadLabel, squadDisplay,
    squadGamesOf, pickSquadLanes, resolveSquadLanes, squadMatch, squadNorm,
    titleSquadSlug, squadOfIssue, issueSquadSlug, hasSquadLabel,
} from './lib/squads.mjs';
import { flagshipStage, weakestStage, scoutStage, squadScoutStage, qaIdleStage } from './lib/idle.mjs';
import { builderLadder, lanePlan } from './lib/lanes.mjs';
import { passState } from './lib/squadplan.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fails = [];
const ok = (cond, what) => { if (!cond) fails.push(what); };
const throws = (fn, what) => {
    try { fn(); fails.push(`${what}: did not throw`); } catch { /* expected */ }
};

const dir = mkdtempSync(join(tmpdir(), 'squadcheck-'));

// ---------- fixtures ----------
// One squad on the M5-first lanes, one game it owns, issues on both sides of
// the fence. Two carriers per squad work: the label (901, 903) and the title
// alone (904) — item 2 routes player feedback to the squad however it arrives.
const SQUAD = { game: 'grind-city', lanes: ['c', 'd', 'e', 'mini'], criticStrictness: 'medium', replanHours: 24, referencePull: false };
const mk = (number, title, labels, over = {}) => ({
    number, title, body: 'B', state: 'open', created_at: '2026-12-01T00:00:00Z',
    labels: labels.map((name) => ({ name })), ...over,
});
const squadQ = mk(901, 'SQUADS: slice — rails and grinding', ['game-queue', 'lane:games', 'squad:grind-city']);
const plainQ = mk(902, 'WHIP & CANDLE: slice 2 — the candle spread', ['game-queue', 'lane:games']);
const squadFb = mk(903, 'Player: grind spark missing on the rail', ['feedback', 'squad:grind-city']);
const squadFbTitle = mk(904, 'GRIND CITY: flicker at the checkpoint', ['feedback']);
const plainFb = mk(905, 'Player: coin SFX cuts out mid-level', ['feedback']);
const allIssues = [squadQ, plainQ, squadFb, squadFbTitle, plainFb];
const dryShelf = [plainQ, plainFb]; // the squad's shelf holds nothing open
const inSquad = (n) => [901, 903, 904].includes(n);

const squadsDir = join(dir, 'squads');
mkdirSync(squadsDir);
writeFileSync(join(squadsDir, 'grind-city.json'), `${JSON.stringify(SQUAD, null, 2)}\n`);
// The real settled.json can pause either fixture game; the bin proofs pin a
// settled fixture of their own so the fence — not Jon's list — is what moves.
const settledFixture = join(dir, 'settled-empty.json');
writeFileSync(settledFixture, '[]');

// ---------- 1. the config schema is loud ----------
const parsed = parseSquadFile({ game: 'grind-city', lanes: ['c'] });
ok(parsed.criticStrictness === 'medium' && parsed.replanHours === 24 && parsed.referencePull === false,
    'missing settings take the documented defaults (briefs 4/5 read them off the file)');
ok(parseSquadFile({ game: 'Grind City', lanes: ['c'] }).game === 'grind-city', 'the game slug normalises');
throws(() => parseSquadFile({}), 'a config without a game');
throws(() => parseSquadFile({ game: '...', lanes: ['c'] }), 'a game that reduces to nothing');
throws(() => parseSquadFile({ game: 'x', lanes: [] }), 'empty lanes');
throws(() => parseSquadFile({ game: 'x', lanes: ['zz'] }), 'an unknown lane id');
throws(() => parseSquadFile({ game: 'x', lanes: ['c', 'c'] }), 'a lane listed twice');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], criticStrictness: 'ultra' }), 'a bad criticStrictness');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], replanHours: 0 }), 'replanHours 0');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], replanHours: '24' }), 'a non-integer replanHours');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], referencePull: 'yes' }), 'a non-boolean referencePull');
// #13356: the exhibit set — the structural law (key resolution against the
// eight lives with the reader, lib/critic.mjs squadExhibitKeys).
ok(parseSquadFile({ game: 'x', lanes: ['c'] }).qualities === null, 'no qualities = the standard eight judge exactly as before (null)');
ok(parseSquadFile({ game: 'x', lanes: ['c'], qualities: ['camera', 'look'] }).qualities.join() === 'camera,look', 'qualities rides the config verbatim');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], qualities: [] }), 'an empty qualities set (it would judge nothing)');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], qualities: 'camera' }), 'a non-array qualities');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], qualities: ['camera', 'camera'] }), 'a quality listed twice');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], qualities: [''] }), 'an empty quality token');
throws(() => parseSquadFile({ game: 'x', lanes: ['c'], qualities: [42] }), 'a non-string quality');
// The real contra config carries the field — the #13356 fix's data half (a
// run-and-gun game cannot exhibit skater animation, board, park or tricks).
const contraReal = parseSquadFile(JSON.parse(readFileSync(join(ROOT, 'scripts', 'squads', 'contra.json'), 'utf8')), 'contra.json');
ok(contraReal.qualities && contraReal.qualities.join() === 'camera,momentum,look,effects', 'the real contra.json names its exhibit set (#13356)');
ok(parseSquadsDir(join(dir, 'no-such-dir')).length === 0, 'a missing dir = no squads (fail-open, the settled.json shape)');
const badDir = join(dir, 'bad'); mkdirSync(badDir);
writeFileSync(join(badDir, 'x.json'), '{oops');
throws(() => parseSquadsDir(badDir), 'malformed JSON is named, never silently skipped');
const mismatchDir = join(dir, 'mismatch'); mkdirSync(mismatchDir);
writeFileSync(join(mismatchDir, 'other.json'), JSON.stringify({ game: 'grind-city', lanes: ['c'] }));
throws(() => parseSquadsDir(mismatchDir), 'the file name must match the game slug');
const twoDir = join(dir, 'twolanes'); mkdirSync(twoDir);
writeFileSync(join(twoDir, 'a-game.json'), JSON.stringify({ game: 'a-game', lanes: ['c'] }));
writeFileSync(join(twoDir, 'b-game.json'), JSON.stringify({ game: 'b-game', lanes: ['c', 'd'] }));
throws(() => parseSquadsDir(twoDir), 'one lane may sit in at most one squad');

// ---------- 2. the --lanes rule (item 4: M5 Studio first, mini, then the rest) ----------
ok(pickSquadLanes(4).join() === 'c,d,e,mini', 'the count rule prefers the M5 Studio lanes + the M5 mini');
ok(SQUAD_LANE_ORDER[0] === 'c' && SQUAD_LANE_ORDER[SQUAD_LANE_ORDER.length - 1] === 'gpu3090',
    'gpu3090 rides last (idle-time only, #4821)');
throws(() => pickSquadLanes(0), 'lanes 0');
throws(() => pickSquadLanes(SQUAD_LANE_ORDER.length + 1), 'more lanes than the table');
throws(() => pickSquadLanes(2.5), 'a fractional lane count');
ok(resolveSquadLanes('d, c ,d').join() === 'd,c', 'explicit ids keep the given order and dedupe');
throws(() => resolveSquadLanes('zz'), 'an explicit unknown lane id');
throws(() => resolveSquadLanes(''), 'an empty --lanes spec');

// ---------- 3. done-when 1+2: the planner fence, both carriers ----------
const ladC = builderLadder(allIssues, { squads: [SQUAD], lane: 'c' });
ok(ladC.length === 3 && ladC.every((i) => inSquad(i.number)),
    'a squad lane plans ONLY squad work — label (901/903) and title (904), nothing else');
const ladA = builderLadder(allIssues, { squads: [SQUAD], lane: 'a' });
ok(ladA.length === 2 && !ladA.some((i) => inSquad(i.number)),
    'a lane outside every squad never sees squad work — not the label, not the title');
ok(builderLadder(allIssues, { squads: [SQUAD], lane: 'mini' }).length === 3,
    'the fence reaches the QA-side lane ids too (mini is a squad lane here)');
const planF = lanePlan({ issues: allIssues, squads: [SQUAD], freeA: true, freeC: true, freeD: true });
ok(planF.targets.c != null && inSquad(planF.targets.c) && planF.targets.d != null && inSquad(planF.targets.d),
    'the warden kicks squad lanes at squad issues');
ok(planF.targets.a != null && !inSquad(planF.targets.a), 'outside lanes keep the plain queue');
ok(planF.squadFallback.length === 0, 'a wet shelf never falls back');
// Squad issues leave the QA lanes' shares, so no QA lane is kicked at a squad
// game (item 2) — by label AND by title.
const qaSquad = lanePlan({ issues: [squadFb, squadFbTitle], squads: [SQUAD] });
const qaPlain = lanePlan({ issues: [squadFb, squadFbTitle], squads: [] });
ok(qaSquad.counts.feedbackFree === 0, 'squad feedback leaves the QA lanes\' counts');
ok(qaPlain.counts.feedbackFree === 2, 'without the squad the same issues are QA feedback (control)');
ok(qaSquad.qaMiniFlagship === true && qaPlain.qaMiniFlagship === false,
    'a squad-routed report flips mini to the flagship tail, not the queue');

// ---------- 4. done-when 3: unfocus restores today's behaviour exactly ----------
const flags = { freeA: true, freeB: true, bLoaded: true, freeC: true, freeD: true, freeE: true };
const withEmpty = lanePlan({ issues: allIssues, squads: [], ...flags });
const noKey = lanePlan({ issues: allIssues, ...flags });
ok(JSON.stringify(withEmpty) === JSON.stringify(noKey), 'squads=[] deep-equals the no-squads plan');
ok(withEmpty.squadFallback.length === 0, 'no lane ever falls back with no squads');
// The pre-#7557 algorithm: one shared ladder, each free slot shifts the head.
const shared = builderLadder(allIssues, {});
const used = new Set();
const expected = {};
for (const lane of ['a', 'b', 'c', 'd', 'e']) {
    const pick = shared.find((i) => !used.has(i.number));
    if (pick) { used.add(pick.number); expected[lane] = pick.number; } else expected[lane] = null;
}
ok(JSON.stringify(withEmpty.targets) === JSON.stringify(expected),
    'the unfocused plan equals the pre-#7557 shared-shift ladder exactly');

// ---------- 5. item 6: the dry-shelf fallback, and the bin's pulse line ----------
const planDry = lanePlan({ issues: dryShelf, squads: [SQUAD], freeC: true });
ok(planDry.targets.c === builderLadder(dryShelf, { squads: [SQUAD] })[0].number,
    'a dry squad lane falls back to the default queue (item 6)');
ok(planDry.squadFallback.join() === 'c', 'the fallback lane is named for the pulse');
const bin = (issues, extra) => spawnSync(process.execPath,
    [join(ROOT, 'scripts', 'lanes.mjs'), '--squads', squadsDir, '--settled', settledFixture, ...extra],
    { input: JSON.stringify(issues), encoding: 'utf8' });
const bDry = bin(dryShelf, ['--free-c', '1']);
const bDryLines = bDry.stdout.trim().split('\n');
ok(bDry.status === 0 && bDryLines.length === 14,
    `the bin prints exactly 14 plan lines (the warden eval's tail -14 window) — got ${bDryLines.length} (status ${bDry.status})`);
ok(bDryLines[13] === "SQUAD_FALLBACK='c'", `the last line names the dry lane — got ${bDryLines[13]}`);
const bFull = bin(allIssues, ['--free-c', '1']);
const bFullLines = bFull.stdout.trim().split('\n');
const cTarget = Number(bFullLines[2].split('=')[1]);
ok(bFullLines.length === 14 && inSquad(cTarget),
    `the bin kicks a squad lane at squad work — C_TARGET=${bFullLines[2]}`);
ok(bFullLines[13] === "SQUAD_FALLBACK=''", 'a wet shelf names no fallback lane');

// ---------- 6. done-when 2: the stage pickers decline the squad's game ----------
const gaps = { Emberwood: ['gap A'] };
ok(flagshipStage({ gapsByGame: gaps, squadGames: ['emberwood'] }) === null,
    'flagshipStage declines a squad game for lanes outside the squad');
ok(flagshipStage({ gapsByGame: gaps, squadGames: [] })?.game === 'Emberwood',
    'flagshipStage still picks the same gap with no squad (control)');
const shelf = [
    { label: 'Grind City', dir: 'GrindCity', gaps: ['rails'] },
    { label: 'Contra', dir: 'Contra', gaps: ['price'] },
];
ok(weakestStage({ games: shelf, squadGames: ['grind-city'] })?.dir !== 'GrindCity',
    'the never-dry rung never picks the squad\'s game');
ok(weakestStage({ games: [shelf[0]], squadGames: ['grind-city'] }) === null,
    'a squad-only shelf answers null for outsiders — dry is legal, dry-by-squad is not a failure');
ok(scoutStage({ games: [shelf[0]], squadGames: ['grind-city'] }) === null,
    'scouting never sends an outside lane into the squad\'s game (#7294 fence)');
ok(scoutStage({ games: [shelf[0]] })?.dir === 'GrindCity', 'scoutStage still scouts it with no squad (control)');
// qaIdleStage takes the issues idle-kick shapes: STRING labels (gh --jq
// `labels: [.labels[].name]`) — the fixture must carry that shape too.
const strLabels = (i) => ({ ...i, labels: i.labels.map((l) => l.name) });
ok(qaIdleStage({ issues: [strLabels(squadFb), strLabels(squadFbTitle)], gapsByGame: gaps, squadGames: ['grind-city'] }) !== null,
    'squad feedback (label OR title) does not hold the QA lanes off the flagship stage');
ok(qaIdleStage({ issues: [strLabels(plainFb)], gapsByGame: gaps, squadGames: [] }) === null,
    'a plain player feedback bug still holds them (control — #6178)');

// ---------- 7. the match laws ----------
ok(squadMatch({ label: 'GRIND CITY', dir: 'GrindCity' }, 'grind-city') === true, 'squadMatch: the label form');
ok(squadMatch({ label: 'X', dir: 'GrindCity' }, 'grind-city') === true, 'squadMatch: the glued dir form');
ok(squadMatch({ label: 'Grind City HD', dir: 'GrindCityHd' }, 'grind-city') === false,
    'squadMatch: a different game is not the squad\'s game');
ok(titleSquadSlug('Player: GRIND CITY flicker', [SQUAD]) === 'grind-city', 'titleSquadSlug: the spaced form');
ok(titleSquadSlug('Player: GrindCity checkpoint', [SQUAD]) === 'grind-city', 'titleSquadSlug: the glued form');
ok(titleSquadSlug('grind-city nightly boot timeout', [SQUAD]) === 'grind-city', 'titleSquadSlug: the hyphenated form (#9648)');
ok(titleSquadSlug('Player: coin SFX', [SQUAD]) === null, 'titleSquadSlug: an unrelated title');
ok(titleSquadSlug('GRINDING the city', [SQUAD]) === null, 'titleSquadSlug: word boundaries hold');
ok(titleSquadSlug('regrind-cityish', [SQUAD]) === null, 'titleSquadSlug: hyphen boundaries hold');
ok(squadOfIssue(squadFb, [SQUAD]) === SQUAD && squadOfIssue(squadFbTitle, [SQUAD]) === null,
    'squadOfIssue is the LABEL carrier; titles ride titleSquadSlug');
ok(issueSquadSlug(squadFb) === 'grind-city' && issueSquadSlug(plainQ) === null, 'issueSquadSlug reads the label, config-free');
ok(hasSquadLabel(squadFb) === true && hasSquadLabel(plainQ) === false, 'hasSquadLabel');
ok(squadSlug('  Grind   City! ') === 'grind-city' && squadLabel('grind-city') === 'squad:grind-city'
    && squadDisplay('grind-city') === 'Grind City' && squadNorm('grind-city') === 'grind city'
    && squadGamesOf([SQUAD]).join() === 'grind-city', 'the slug/label/display/norm helpers');

// ---------- 8. the claim gate (squadgate, fixture gh — never the network) ----------
const stub = join(dir, 'gh-stub');
// NOTE: the default JSON must NOT ride an inline ${VAR:-{...}} expansion —
// bash closes the expansion at the first `}` inside the default and appends
// the rest, corrupting the value whenever the env IS set (the JSON.parse
// failure would then fail-open every gate case into a false ALLOW).
writeFileSync(stub, `#!/bin/bash
# squadcheck fixture gh: issue JSON for reads, TSV rows for the shelf query.
# The rows ride the SAME shape the real gh emits (number, labels, title per
# line) so the gate parses the parsed code — #8257: the old stub echoed a raw
# count and never faced the shelf filter at all.
# #10894: three paginated queries now — the squad shelf plus the two occupancy
# ones (gh's labels= is AND-comma, so building and building-qa fetch
# separately). Dispatch on the labels= parameter; unset rows default to empty,
# so every pre-#10894 case keeps its verdict.
# #12639: two more endpoints — the windowed comment page and the open-PR list
# (neither paginates). One JSON object per line, as the gate's jq emits;
# unset defaults to empty so every pre-#12639 case keeps its verdict.
if [[ "\${GH_STUB_FAIL:-0}" == 1 ]]; then exit 1; fi
if [[ "$*" == *issues/comments* ]]; then
  printf '%s' "\${GH_STUB_COMMENTS:-}"
  exit 0
fi
if [[ "$*" == *pulls?* ]]; then
  printf '%s' "\${GH_STUB_PULLS:-}"
  exit 0
fi
if [[ "$*" == *--paginate* ]]; then
  case "$*" in
    *labels=building-qa\\&*) printf '%s' "\${GH_STUB_BUILD_QA_ROWS:-}" ;;
    *labels=building\\&*) printf '%s' "\${GH_STUB_BUILD_ROWS:-}" ;;
    *) printf '%s' "\${GH_STUB_SHELF_ROWS:-}" ;;
  esac
  exit 0
fi
ISSUE="\${GH_STUB_ISSUE:-}"
if [[ -z "\$ISSUE" ]]; then ISSUE='{"title":"x","labels":[]}'; fi
printf '%s' "\$ISSUE"
`);
chmodSync(stub, 0o755);
// TSV rows exactly as the real gh emits them (#8257): the gate parses these,
// so the fixture faces the real filter. Shared by the shelf and the two
// occupancy queries (#10894).
const tsv = (rows) => rows.map((row) => [row.number, (row.labels || []).join('|'), row.title].join('\t')).join('\n');
// #12639: comment/pull fixtures — one JSON object per line, the shape the
// gate's jq emits. `issue` is the issue number (the gate groups by it, parsed
// off issue_url); `at` is minutes ago (number) or a raw created_at string.
const commentLine = ({ issue, body, at }) => JSON.stringify({
    issue_url: `https://api.github.com/repos/jalfern/retrogames/issues/${issue}`,
    body,
    created_at: typeof at === 'number' ? new Date(Date.now() + at * 60000).toISOString() : at,
});
const pullLine = ({ number, body }) => JSON.stringify({ number, body });
const gate = (lane, issueObj, { shelfRows = null, buildRows = [], buildQaRows = [], comments = [], pulls = [],
    fail = false, squads = squadsDir, store = null,
    scout = false, createdAt = new Date().toISOString(), omitCreated = false, windowMs = null } = {}) => {
    const r = spawnSync(process.execPath,
        [join(ROOT, 'scripts', 'squadgate.mjs'), String(issueObj.number), lane, '--squads', squads],
        {
            encoding: 'utf8',
            env: {
                ...process.env, GH: stub,
                // #8295: the wait rule reads the squad store, so the harness
                // pins FORGE_SQUADS to a dir that never exists by default —
                // no store → fail-open ALLOW, and the shelf/fence cases never
                // touch the live ~/Dev/forge-squads. Cases that exercise the
                // wait rule pass a fixture `store`.
                FORGE_SQUADS: store || join(dir, 'nostore'),
                GH_STUB_ISSUE: JSON.stringify(omitCreated
                    ? { title: issueObj.title, labels: issueObj.labels.map((l) => l.name) }
                    : { title: issueObj.title, labels: issueObj.labels.map((l) => l.name), createdAt }),
                // TSV rows exactly as the real gh emits them (#8257): the
                // gate parses these, so the fixture faces the real filter.
                GH_STUB_SHELF_ROWS: shelfRows === null ? '' : tsv(shelfRows),
                // #10894: the occupancy queries — same TSV shape, empty by
                // default so every pre-#10894 case keeps its verdict.
                GH_STUB_BUILD_ROWS: tsv(buildRows),
                GH_STUB_BUILD_QA_ROWS: tsv(buildQaRows),
                // #12639: the hold pass — comment page + open PRs, one JSON
                // object per line, empty by default (NONE verdicts: nothing
                // held, pre-#12639 cases keep their verdicts).
                GH_STUB_COMMENTS: comments.map(commentLine).join('\n'),
                GH_STUB_PULLS: pulls.map(pullLine).join('\n'),
                GH_STUB_FAIL: fail ? '1' : '0',
                // #8464: pin BOTH scout vars — an exported FORGE_SCOUT on the
                // host would otherwise flip the wet-shelf REFUSE cases above.
                FORGE_SCOUT: scout ? '1' : '0',
                FORGE_SCOUT_WINDOW_MS: windowMs === null ? '' : String(windowMs),
            },
        });
    return `${r.stdout || ''}`.trim();
};
ok(gate('a', squadQ).startsWith('REFUSE'), 'gate rule 1: a squad issue is refused to a lane outside the squad');
ok(gate('c', squadQ) === 'ALLOW', 'gate rule 1: a squad lane claims its own squad issue');
ok(gate('mini', squadQ) === 'ALLOW', 'gate rule 1: the fence matches by lane id in either namespace');
ok(gate('a', squadFbTitle).startsWith('REFUSE'), 'gate rule 1: the TITLE carrier — an unlabeled squad-game report is squad work');
ok(gate('e', squadFbTitle) === 'ALLOW', 'gate rule 1: a squad lane claims the title-carried report');
const WET = [{ number: 900, title: 'a free squad issue', labels: ['squad:grind-city'] }];
ok(gate('a', plainFb, { shelfRows: WET }) === 'ALLOW', 'gate rule 2: an outside lane on plain work');
ok(gate('c', plainFb, { shelfRows: WET }).startsWith('REFUSE'), 'gate rule 2: a squad lane on plain work while the shelf is wet');
ok(gate('c', plainFb, { shelfRows: [] }) === 'ALLOW', 'gate item 6: the dry-shelf fallback is claimable');
// #8257: parked work is Jon's ball or a declared breaker — never claimable
// shelf, so it must not fence a squad lane off the queue.
ok(gate('c', plainFb, { shelfRows: [{ number: 8220, title: 'GRIND CITY squad — the roster grows', labels: ['waiting-jon', 'squad:grind-city'] }] }) === 'ALLOW', 'gate #8257: a waiting-jon issue does not wet the shelf');
ok(gate('c', plainFb, { shelfRows: [{ number: 901, title: 'STALLED: a declared breaker', labels: ['squad:grind-city'] }] }) === 'ALLOW', 'gate #8257: a STALLED: title does not wet the shelf');
ok(gate('c', plainFb, { shelfRows: [{ number: 902, title: 'held by a lane', labels: ['building', 'squad:grind-city'] }] }) === 'ALLOW', 'gate: a building issue is not free shelf (unchanged)');
ok(gate('c', plainFb, { shelfRows: [...WET, { number: 8221, title: 'parked too', labels: ['question', 'squad:grind-city'] }] }).startsWith('REFUSE'), 'gate: one claimable row still wets the shelf beside parked rows');
ok(gate('c', squadQ, { squads: join(dir, 'gone') }) === 'ALLOW', 'gate: a stale squad label with no config is plain work (unfocus restores)');
ok(gate('c', squadQ, { squads: badDir }) === 'ALLOW', 'gate fails open on a malformed config dir');
ok(gate('c', squadQ, { fail: true }) === 'ALLOW', 'gate fails open when gh is down');

// #10894: workability — a wet slice under a game directory a live building
// lane holds is unworkable (LANES.md's parallel-lane law: no other lane may
// touch src/games/<game>/), so it must not fence the squad lane off the
// default queue forever. Occupancy is mechanical: an open `building` /
// `building-qa` issue mapping to the squad's game — label carrier or title
// carrier. The holder is NOT excluded (all lanes share jalfern): even the
// claiming lane's own hold counts; a false DRY fails open, never strands.
const HELD = { number: 10853, title: 'GRIND CITY: rails pass 2', labels: ['building', 'lane:c'] };
ok(gate('c', plainFb, { shelfRows: WET, buildRows: [HELD] }) === 'ALLOW',
    '#10894: a building hold on the squad game makes the wet shelf unworkable — the lane falls back');
ok(gate('c', plainFb, { shelfRows: WET, buildQaRows: [{ number: 10892, title: 'squad:grind-city — QA hold', labels: ['building-qa'] }] }) === 'ALLOW',
    '#10894: a building-qa hold counts the same as building');
ok(gate('c', plainFb, { shelfRows: WET, buildRows: [{ number: 906, title: 'GRIND CITY: title-carried hold', labels: ['building'] }] }) === 'ALLOW',
    '#10894: the title carrier maps a building issue to its squad game');
ok(gate('c', plainFb, { shelfRows: WET, buildRows: [{ number: 907, title: 'WHIP & CANDLE: another game entirely', labels: ['building', 'squad:whip-candle'] }] }).startsWith('REFUSE'),
    '#10894: a building hold on a DIFFERENT game does not open the shelf');

// #12639: wet ≠ unworkable. The claim lock is the COMMENT record, not the
// derived `building` label (forge-claim.sh:120's POST fails silently) — a
// slice with a live claim comment or an open PR body reference is held, so
// the shelf counts it off and the lane falls back instead of being stranded
// behind work a live holder already owns. One rule with the warden's kick
// read: anyLaneLive (same namespace, 90-min window, three releases).
const CLAIM = (lane, minsAgo = 5) => ({ issue: 900, body: `FORGE (${lane}): checkpoint 1`, at: -minsAgo });
ok(gate('c', plainFb, { shelfRows: WET, comments: [CLAIM('b')] }) === 'ALLOW',
    '#12639: a wet slice under a live claim comment is held — the lane falls back');
ok(gate('c', plainFb, { shelfRows: WET, comments: [{ issue: 900, body: 'QA (gpu3090): checkpoint 1', at: -5 }] }) === 'ALLOW',
    '#12639: the QA namespace holds the slice too');
ok(gate('c', plainFb, { shelfRows: WET, comments: [CLAIM('b', 120)] }).startsWith('REFUSE'),
    '#12639: a claim older than the 90-min window frees the slice — the record says dead');
ok(gate('c', plainFb, { shelfRows: WET, comments: [{ issue: 900, body: 'FORGE (b): yielding — pass complete', at: -5 }] }).startsWith('REFUSE'),
    '#12639: a release comment (yielding) does not hold the slice');
ok(gate('c', plainFb, { shelfRows: WET, comments: [{ issue: 900, body: 'FORGE (b): wip', at: 'not-a-date' }] }) === 'ALLOW',
    '#12639: an unreadable comment record counts as held — never strands');
ok(gate('c', plainFb, { shelfRows: WET, pulls: [{ number: 12636, body: 'Closes #900.' }] }) === 'ALLOW',
    '#12639: an open PR referencing the slice holds it');
ok(gate('c', plainFb, { shelfRows: WET, pulls: [{ number: 1, body: 'Closes #9001.' }] }).startsWith('REFUSE'),
    '#12639: the PR match is word-boundary — #9001 is not #900');
ok(gate('c', plainFb, { shelfRows: [...WET, { number: 901, title: 'another free one', labels: ['squad:grind-city'] }], comments: [CLAIM('b')] }).startsWith('REFUSE'),
    '#12639: one held slice beside an unheld one keeps the shelf wet');
ok(gate('c', plainFb, { shelfRows: WET, comments: [CLAIM('b')], buildRows: [HELD] }) === 'ALLOW',
    '#12639: the hold pass runs before the #10894 building check — both roads fall back');

// #8295: the fallback wait — a laneless squad lane whose shelf just ran low
// WAITS one warden pass before falling back to the default queue. The wait is
// driven by the squad store: a fresh `directing` hat, or a fresh `shelfDryAt`
// stamp (the warden's dry-shelf clock). Fail-open everywhere: no store (the
// default `nostore` above), a dead hat, or a stale stamp → the old immediate
// fallback stands. A dry shelf must never strand the lane forever.
const waitStore = join(dir, 'waitstore');
mkdirSync(join(waitStore, 'grind-city'), { recursive: true });
const waitSquadPath = join(waitStore, 'grind-city', 'squad.json');
const writeWaitSquad = (over) => writeFileSync(waitSquadPath,
    `${JSON.stringify({ game: 'grind-city', lanes: ['c', 'd', 'e', 'mini'], ...over }, null, 2)}\n`);
const DRY = []; // a dry shelf: rule 2 passes, the wait rule is reached
// a fresh hat held by ANOTHER lane → the claimant waits for the replan
writeWaitSquad({ directing: { lane: 'd', at: new Date().toISOString() } });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }).startsWith('REFUSE')
    && /wait for the replan/.test(gate('c', plainFb, { shelfRows: DRY, store: waitStore })),
    '#8295: a fresh hat on another lane makes a laneless lane wait, not fall back');
// a fresh hat held by the claimant ITSELF → finish the pass or end it
writeWaitSquad({ directing: { lane: 'c', at: new Date().toISOString() } });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }).startsWith('REFUSE')
    && /finish the pass/.test(gate('c', plainFb, { shelfRows: DRY, store: waitStore })),
    '#8295: the hat holder is told to finish the pass, not claim the queue');
// a dead hat (stale lock) is no one's → the wait lifts, the fallback stands
writeWaitSquad({ directing: { lane: 'd', at: new Date(Date.now() - 3 * 3600 * 1000).toISOString() } });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }) === 'ALLOW',
    '#8295: a stale hat is no one\'s — the fallback is claimable again');
// a fresh shelfDryAt stamp (no hat) → wait one warden pass
writeWaitSquad({ shelfDryAt: new Date().toISOString() });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }).startsWith('REFUSE')
    && /wait one warden pass/.test(gate('c', plainFb, { shelfRows: DRY, store: waitStore })),
    '#8295: a fresh dry-shelf stamp makes the lane wait one warden pass');
// the window is configurable (FORGE_FALLBACK_WAIT_MS): a 5-minute-old stamp
// is fresh under the default 10-minute window (would REFUSE) but stale under
// a 1ms window → ALLOW. Same stamp, opposite verdicts, so the override binds.
writeWaitSquad({ shelfDryAt: new Date(Date.now() - 5 * 60 * 1000).toISOString() });
{
    const r = spawnSync(process.execPath,
        [join(ROOT, 'scripts', 'squadgate.mjs'), String(plainFb.number), 'c', '--squads', squadsDir],
        { encoding: 'utf8', env: { ...process.env, GH: stub, FORGE_SQUADS: waitStore, FORGE_FALLBACK_WAIT_MS: '1',
            FORGE_SCOUT: '0', FORGE_SCOUT_WINDOW_MS: '', // #8464: hermetic, same as gate()
            GH_STUB_ISSUE: JSON.stringify({ title: plainFb.title, labels: plainFb.labels.map((l) => l.name) }),
            GH_STUB_SHELF_ROWS: '', GH_STUB_FAIL: '0' } });
    ok(`${r.stdout || ''}`.trim() === 'ALLOW', '#8295: FORGE_FALLBACK_WAIT_MS shrinks the wait window (a 5-min stamp is stale under 1ms)');
    ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }).startsWith('REFUSE'),
        '#8295: the same 5-min stamp is fresh under the default window — the override is what lifts it');
}
// a stale stamp (older than the window) → the fallback is claimable
writeWaitSquad({ shelfDryAt: new Date(Date.now() - 11 * 60 * 1000).toISOString() });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }) === 'ALLOW',
    '#8295: a stamp older than the warden-pass window lifts the wait');
// #9709: the wait is measured from the stamp ONCE per dry episode — a lane
// that waited a full warden pass is not re-fenced by the same dry shelf.
// A hat re-taken inside the episode (the director's loop: record → re-take
// → pass) must not fence the waited-out lane; the claimant's OWN hat still
// ends its claim — the director claims no queue work, waited or not.
writeWaitSquad({ shelfDryAt: new Date(Date.now() - 11 * 60 * 1000).toISOString(), directing: { lane: 'd', at: new Date().toISOString() } });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }) === 'ALLOW',
    '#9709: a waited-out lane is not re-fenced by a hat re-taken inside the same dry episode');
writeWaitSquad({ shelfDryAt: new Date(Date.now() - 11 * 60 * 1000).toISOString(), directing: { lane: 'c', at: new Date().toISOString() } });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }).startsWith('REFUSE')
    && /finish the pass/.test(gate('c', plainFb, { shelfRows: DRY, store: waitStore })),
    '#9709: the waited-out claimant still cannot claim while IT holds the hat');
writeWaitSquad({ shelfDryAt: new Date().toISOString(), directing: { lane: 'd', at: new Date().toISOString() } });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore }).startsWith('REFUSE')
    && /wait for the replan/.test(gate('c', plainFb, { shelfRows: DRY, store: waitStore })),
    '#9709: a FRESH stamp + fresh hat still fences — the wait is real until one warden pass elapses');
// #10894: an occupied wet shelf falls into the SAME #8295 wait as a dry one —
// the fall-through is the wait block, not a bare fallback.
ok(gate('c', plainFb, { shelfRows: WET, buildRows: [HELD], store: waitStore }).startsWith('REFUSE')
    && /wait for the replan/.test(gate('c', plainFb, { shelfRows: WET, buildRows: [HELD], store: waitStore })),
    '#10894: an occupied wet shelf waits for the replan like a dry one');
// no store at all (the hermetic default) → fail-open, immediate fallback
ok(gate('c', plainFb, { shelfRows: DRY }) === 'ALLOW',
    '#8295: with no squad store the gate fails open — the wait never strands a lane');

// #8464: the scout-claim exemption — a warden-kicked session (FORGE_SCOUT=1)
// reaches a plain issue even while the squad's shelf is wet: the kick is the
// more specific, more recent directive than the standing fence. Freshness
// (createdAt within FORGE_SCOUT_WINDOW_MS, default 6 h) is the mechanical
// proxy for "filed this session". Mutant-proofing: drop the scout block and
// the first case fails; drop the freshness test and the stale case fails;
// drop the `if (scout)` guard and the control fails; hoist the block above
// rule 1 and the rule-1 case fails.
ok(gate('c', plainFb, { shelfRows: WET, scout: true }) === 'ALLOW',
    '#8464: a scout on a fresh issue claims through a wet shelf');
ok(gate('c', plainFb, { shelfRows: WET, scout: true, createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString() }).startsWith('REFUSE'),
    '#8464: a stale issue keeps the full fence — a stray flag cannot open the queue');
ok(gate('c', plainFb, { shelfRows: WET }).startsWith('REFUSE'),
    '#8464 control: without FORGE_SCOUT the same fresh issue is fenced — the flag is the switch');
ok(gate('a', squadQ, { scout: true }).startsWith('REFUSE'),
    '#8464: the exemption never lifts rule 1 — squad work stays with the squad');
// the exemption outranks the #8295 wait too: the kick postdates the replan clock
writeWaitSquad({ directing: { lane: 'd', at: new Date().toISOString() } });
ok(gate('c', plainFb, { shelfRows: DRY, store: waitStore, scout: true }) === 'ALLOW',
    '#8464: a scout does not wait for a director pass the kick supersedes');
// the window binds both ways: a 7 h-old issue is stale under the default 6 h,
// fresh under an 8 h override — same issue, opposite verdicts, so the knob works.
{
    const old = new Date(Date.now() - 7 * 3600 * 1000).toISOString();
    ok(gate('c', plainFb, { shelfRows: WET, scout: true, createdAt: old }).startsWith('REFUSE'),
        '#8464: a 7 h-old issue is outside the default 6 h window');
    ok(gate('c', plainFb, { shelfRows: WET, scout: true, createdAt: old, windowMs: 8 * 3600 * 1000 }) === 'ALLOW',
        '#8464: FORGE_SCOUT_WINDOW_MS widens the window and the same issue is fresh');
}
ok(gate('c', plainFb, { shelfRows: WET, scout: true, omitCreated: true }) === 'ALLOW',
    '#8464: a missing createdAt fails OPEN — the gate\'s law');

// ---------- 9. the CLI (squadcli): focus/unfocus, and no session can die ----------
const cliDir = mkdtempSync(join(tmpdir(), 'squadcheck-cli-'));
const cli = (args) => spawnSync(process.execPath,
    [join(ROOT, 'scripts', 'squadcli.mjs'), ...args, '--dir', cliDir], { encoding: 'utf8' });
const r1 = cli(['focus', 'Grind City', '--lanes', '4']);
ok(r1.status === 0 && existsSync(join(cliDir, 'grind-city.json')), 'focus writes the config file');
const cfg = JSON.parse(readFileSync(join(cliDir, 'grind-city.json'), 'utf8'));
ok(cfg.game === 'grind-city' && cfg.lanes.join() === 'c,d,e,mini', 'focus --lanes 4 = the M5-first rule');
ok(r1.stdout.includes('squad:grind-city'), 'focus says the next step (label the issues) out loud');
ok(cli(['focus', 'Other Game', '--lanes', 'd']).status === 1, 'focus refuses a lane already on a squad');
ok(cli(['focus', 'GRIND CITY', '--lanes', '2']).status === 1, 'focus refuses a second squad for the same game');
ok(cli(['focus', 'No Lanes Game']).status === 1, 'focus refuses without --lanes');
ok(cli(['focus', 'X', '--lanes', 'zz']).status === 1, 'focus refuses an unknown lane id');
ok(cli(['focus', 'X', '--lanes', '0']).status === 1, 'focus refuses a zero count');
const r4 = cli(['unfocus', 'Grind City']);
ok(r4.status === 0 && !existsSync(join(cliDir, 'grind-city.json')), 'unfocus removes the config — nothing else changed');
ok(cli(['unfocus', 'Grind City']).status === 1, 'unfocus of a missing squad is loud');
ok(cli(['focus', 'Grind City', '--lanes', 'c,d,studio']).status === 0, 'focus accepts explicit lane ids');
const r8 = cli(['list']);
ok(r8.status === 0 && r8.stdout.includes('grind-city') && r8.stdout.includes('c,d,studio'), 'list prints the squad for status/pulse');
const cliSrc = readFileSync(join(ROOT, 'scripts', 'squadcli.mjs'), 'utf8');
ok(!/child_process|pkill|pgrep/.test(cliSrc),
    'squadcli spawns no process and signals nothing — focus/unfocus cannot kill a session');
const forgeSrc = readFileSync(join(ROOT, 'scripts', 'forge'), 'utf8');
const arm = (forgeSrc.match(/focus\|unfocus\)\n([\s\S]*?)\n\s*;;/) || [])[1] || '';
ok(arm.includes('squadcli.mjs') && !/pkill|pgrep/.test(arm),
    'forge\'s focus/unfocus arm is pure delegation to squadcli — no session ops');
// The status squads loop splits the lane list under zsh at RUNTIME — a flag
// syntax error there is invisible to `zsh -n` and the empty dir never
// reaches the loop (it shipped broken once, #7592 review). Two guards:
// source pins (any OS — the CI ubuntu runners have NO zsh, the lanecheck
// gate's first-red lesson of 2026-12-14) and the live idiom proof wherever
// zsh exists (every factory machine is a Mac).
ok(forgeSrc.includes('sq_split=${sq_lanes//,/ }') && forgeSrc.includes('for sq_id in ${=sq_split}'),
    'forge status splits the lane list with the two-step idiom (substitute, then ${=var})');
ok(!forgeSrc.includes('${(s,'),
    'no zsh (s, split flag anywhere in forge — the runtime-flag-error class zsh -n cannot see');
ok(!forgeSrc.includes('${=sq_lanes//'),
    'no ${=var//,/ } combined form — it expands to nothing (the second broken shape)');
if (spawnSync('zsh', ['-c', 'true'], { stdio: 'ignore' }).status === 0) {
    const zshSplit = spawnSync('zsh', ['-c',
        'sq_lanes="c,d,e,mini"; sq_split=${sq_lanes//,/ }; out=""; for sq_id in ${=sq_split}; do out="$out$sq_id "; done; print -r -- "${out% }"'],
        { encoding: 'utf8' });
    ok(zshSplit.status === 0 && zshSplit.stdout.trim() === 'c d e mini',
        `the forge status lane-split idiom runs clean under zsh — got status ${zshSplit.status} "${zshSplit.stdout.trim()}"`);
} else {
    console.log('squadcheck: zsh absent (CI ubuntu) — the live idiom proof skips; the source pins carry the guard here');
}

// ---------- 10. the wiring pins (a rotted wire fails CI here, not in prod) ----------
const warden = readFileSync(join(ROOT, 'scripts', 'warden.sh'), 'utf8');
ok(warden.includes('lib/squads.mjs'), 'the warden materialises lib/squads.mjs with the lane-table closure');
ok(warden.includes('SQUAD_FALLBACK'), 'the warden pulse names squad-dry lanes (item 6)');
ok(warden.includes('squad-replan:'), 'the warden names the shelf/clock-due-with-no-hat trigger (#8295)');
ok(warden.includes('director=none'), 'the trigger fires only when no director holds the hat (#8295)');
ok(warden.includes('squad:'), 'the warden pulse shows each squad + its open count (item 5)');
ok(forgeSrc.includes('lib/squads.mjs'), 'forge status materialises lib/squads.mjs with the lane-table closure');
ok(forgeSrc.includes('scripts/squads'), 'forge status reads the checkout\'s squads dir (item 5)');
const claimSh = readFileSync(join(ROOT, 'scripts', 'forge-claim.sh'), 'utf8');
const qaSh = readFileSync(join(ROOT, 'scripts', 'qa-claim.sh'), 'utf8');
ok(claimSh.includes('squadgate.mjs') && qaSh.includes('squadgate.mjs'), 'both claim scripts run the gate');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
ok(pkg.scripts && pkg.scripts.squadcheck === 'node scripts/squadcheck.mjs', 'package.json carries the squadcheck alias');
ok(readFileSync(join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8').includes('npm run squadcheck'),
    'the CI static job runs squadcheck');
ok(readFileSync(join(ROOT, 'scripts', 'checks.mjs'), 'utf8').includes("'squadcheck'"),
    'the nightly table carries squadcheck');

// ---------- 11. the real dir (if any) parses — a committed config is always valid ----------
const realDir = join(ROOT, 'scripts', 'squads');
if (existsSync(realDir)) {
    let err = null;
    try { parseSquadsDir(realDir); } catch (e) { err = e; }
    ok(!err, `the real scripts/squads must parse: ${err ? err.message : ''}`);
}

// ---------- 12. the critic seat (#7941 item 1): config law + displays ----------
// The seat is ONE lane that judges the squad's visible PRs and takes no build
// work from the squad. The law is written at config time — parseSquadFile and
// `focus` both refuse a build lane as its seat — so the fence (a squad lane
// plans the squad's issues) can never overlap the seat (which must stay out).
ok(parseSquadFile({ game: 'g', lanes: ['c'], critic: 'e' }).critic === 'e', 'critic accepted as a lane id');
ok(parseSquadFile({ game: 'g', lanes: ['c'] }).critic === null, 'missing critic = no seat yet (the pre-#7941 shape)');
throws(() => parseSquadFile({ game: 'g', lanes: ['c'], critic: 'zz' }), 'an unknown critic lane id');
throws(() => parseSquadFile({ game: 'g', lanes: ['c'], critic: 'c' }), 'a build lane as the seat — the seat takes no build work (#7941 item 1)');
throws(() => parseSquadFile({ game: 'g', lanes: ['c'], critic: 7 }), 'a non-string critic');
// The seat's lane plans like any lane outside the squad: squad issues invisible.
const seatSquad = { game: 'grind-city', lanes: ['c', 'd'], criticStrictness: 'medium', replanHours: 24, referencePull: false, critic: 'e' };
const seatLadder = builderLadder(allIssues, { squads: [parseSquadFile(seatSquad)], lane: 'e' });
ok(!seatLadder.some((i) => inSquad(i.number)), 'the seat lane never PLANS squad work (builderLadder fence, lane e outside the squad)');
// squadcli: --critic writes the seat, refuses a build lane as it.
const seatDir = mkdtempSync(join(tmpdir(), 'squadcheck-seat-'));
const seatCli = (args) => spawnSync(process.execPath,
    [join(ROOT, 'scripts', 'squadcli.mjs'), ...args, '--dir', seatDir], { encoding: 'utf8' });
const s1 = seatCli(['focus', 'Seat Game', '--lanes', 'c,d', '--critic', 'e']);
ok(s1.status === 0 && JSON.parse(readFileSync(join(seatDir, 'seat-game.json'), 'utf8')).critic === 'e',
    'focus --critic writes the seat into the config');
ok(s1.stdout.includes('critic'), 'focus says the seat out loud');
ok(seatCli(['focus', 'Seat Game 2', '--lanes', 'c,d', '--critic', 'c']).status === 1,
    'focus refuses a build lane as the seat');
ok(seatCli(['focus', 'Seat Game 3', '--lanes', 'c,d', '--critic', 'zz']).status === 1,
    'focus refuses an unknown seat lane');
const sList = seatCli(['list']);
ok(sList.status === 0 && /seat-game\tc,d\tmedium\t24\tfalse\te/.test(sList.stdout),
    'list carries the seat field for status/pulse');
// The displays: forge status and the warden pulse both read .critic off the file.
ok(forgeSrc.includes('.critic') && forgeSrc.includes('lane_label "$sq_critic_id"'),
    'forge status shows the squad\'s critic seat (#7941 item 1)');
ok(warden.includes(".critic // empty") && warden.includes('(critic=$sq_critic)'),
    'the warden pulse line carries (critic=<lane>) (#7941 item 1)');
rmSync(seatDir, { recursive: true, force: true });

// ---------- 13. the critic seat trigger (criticseat, fixture gh — never the network) ----------
// #7941 item 2's machine, scenario by scenario: the slice PR gets the squad
// label from the issue it closes; a player-visible PR with no trusted verdict
// at its head kicks the seat (forge.sh's critic file + the seat's OWN launchd
// job); everything that must not kick says WHY (item 5: the pulse names it).
const csDir = mkdtempSync(join(tmpdir(), 'squadcheck-cs-'));
const csState = join(csDir, 'state');
mkdirSync(csState, { recursive: true });
const csSquads = join(csDir, 'squads');
mkdirSync(csSquads);
writeFileSync(join(csSquads, 'grind-city.json'),
    JSON.stringify({ game: 'grind-city', lanes: ['c', 'd', 'mini', 'b'], criticStrictness: 'medium', replanHours: 4, referencePull: false, critic: 'e' }));
const csNoSeat = join(csDir, 'squads-noseat');
mkdirSync(csNoSeat);
writeFileSync(join(csNoSeat, 'grind-city.json'),
    JSON.stringify({ game: 'grind-city', lanes: ['c', 'd', 'mini', 'b'], criticStrictness: 'medium', replanHours: 4, referencePull: false }));
// Fixture gh — env-driven JSON with if/else defaults (never ${VAR:-{...}}:
// bash closes the expansion at the first inner `}` — section 8's own lesson).
const ghBin = join(csDir, 'gh');
writeFileSync(ghBin, `#!/bin/bash
echo "gh: $*" >> ${csState}/gh.log
dflt() { case "$1" in
  graphql) printf '%s' '{"data":{"repository":{"pullRequest":{"closingIssuesReferences":{"nodes":[{"number":500}]}}}}}' ;;
  files)   printf '%s' '{"files":[{"path":"src/games/GrindCity/index.jsx"}]}' ;;
  issue)   printf '%s' '{"number":500,"title":"GRIND CITY: slice","labels":["squad:grind-city","building"]}' ;;
  *)       printf '%s' '[]' ;;
esac }
if [[ "$*" == *"pr list"* ]]; then
  if [[ "$*" == *"merged"* ]]; then
    if [[ -n "\${CS_MERGED:-}" ]]; then printf '%s' "$CS_MERGED"; else printf '%s' '[]'; fi
  else
    if [[ -n "\${CS_PRS:-}" ]]; then printf '%s' "$CS_PRS"; else printf '%s' '[{"number":100,"title":"GRIND CITY: test slice (#500)","body":"Closes #500","headRefOid":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","labels":[],"isDraft":false}]'; fi
  fi
  exit 0
fi
if [[ "$*" == *graphql* ]]; then if [[ -n "\${CS_GRAPHQL:-}" ]]; then printf '%s' "$CS_GRAPHQL"; else dflt graphql; fi; exit 0; fi
if [[ "$*" == *"pr view"* ]]; then if [[ -n "\${CS_FILES:-}" ]]; then printf '%s' "$CS_FILES"; else dflt files; fi; exit 0; fi
if [[ "$*" == *"pr edit"* ]]; then exit 0; fi
if [[ "$*" == *"/issues/500/comments"* ]]; then if [[ -n "\${CS_ISSUE_COMMENTS:-}" ]]; then printf '%s' "$CS_ISSUE_COMMENTS"; else printf '%s' '[]'; fi; exit 0; fi
if [[ "$*" == *"/issues/500"* ]]; then if [[ -n "\${CS_ISSUE:-}" ]]; then printf '%s' "$CS_ISSUE"; else dflt issue; fi; exit 0; fi
if [[ "$*" == *"/issues/100/comments"* ]]; then if [[ -n "\${CS_PR_COMMENTS:-}" ]]; then printf '%s' "$CS_PR_COMMENTS"; else printf '%s' '[]'; fi; exit 0; fi
if [[ "$*" == *"/issues/200/comments"* ]]; then if [[ -n "\${CS_PR200_COMMENTS:-}" ]]; then printf '%s' "$CS_PR200_COMMENTS"; else printf '%s' '[]'; fi; exit 0; fi
exit 0
`);
const lcBin = join(csDir, 'launchctl');
writeFileSync(lcBin, `#!/bin/bash
echo "launchctl: $*" >> ${csState}/launchctl.log
if [[ "$1" == print && "\${CS_LC_LOADED:-1}" == 0 ]]; then exit 1; fi
exit 0
`);
const pgBin = join(csDir, 'pgrep');
writeFileSync(pgBin, `#!/bin/bash
if [[ "\${CS_PG_BUSY:-0}" == 1 ]]; then exit 0; fi
exit 1
`);
chmodSync(ghBin, 0o755); chmodSync(lcBin, 0o755); chmodSync(pgBin, 0o755);
const csFresh = () => { for (const f of ['criticseat-state.json', 'critic-e', 'gh.log', 'launchctl.log']) { try { rmSync(join(csState, f), { force: true }) } catch { /* fresh */ } } };
const cs = (over = {}, args = ['--dry'], lane = 'e') => spawnSync(process.execPath,
    [join(ROOT, 'scripts', 'criticseat.mjs'), '--squad', 'grind-city', '--lane', lane, '--job', 'com.jalfern.forge-e',
        '--pat', 'opencode run.*THE FORGE on slot e\\.', '--squads', csSquads, '--dir', csState, ...args],
    { encoding: 'utf8', env: { ...process.env, GH: ghBin, LAUNCHCTL: lcBin, PGREP: pgBin, ...over } });
const csOut = (r) => `${r.stdout || ''}`;
// 1. a visible squad PR with no verdict: dry says LABEL + KICK, names the slice.
csFresh();
let r = cs();
ok(csOut(r).includes('DRY-LABEL pr #100 squad:grind-city') && csOut(r).includes('DRY-KICK pr #100 slice #500'),
    'criticseat: a visible squad PR with no verdict at head is a label+kick candidate (#7941 item 2)');
// 2. the real kick: the label call, the critic file (forge.sh's input) and the
//    seat's OWN job kickstart — never a direct forge.sh run.
csFresh();
r = cs({}, []);
ok(csOut(r).includes('KICK pr #100'), 'criticseat: KICK fires');
ok(existsSync(join(csState, 'critic-e')) && readFileSync(join(csState, 'critic-e'), 'utf8').startsWith('100\n'),
    'criticseat: the kick writes critic-<lane> (PR number + squad) for forge.sh to consume');
ok(readFileSync(join(csState, 'gh.log'), 'utf8').includes('pr edit 100') && readFileSync(join(csState, 'gh.log'), 'utf8').includes('--add-label squad:grind-city'),
    'criticseat: the PR gets the squad label from the slice issue it closes');
ok(readFileSync(join(csState, 'launchctl.log'), 'utf8').includes('kickstart'),
    'criticseat: the seat is kicked through its own launchd job (the warden kick law)');
// 3. the throttle: same PR+head inside the window is WAITING, not a second kick.
r = cs({}, []);
ok(csOut(r).includes('WAITING') && csOut(r).includes('throttle'),
    'criticseat: a second tick on the same head waits out the throttle (#7941 item 5 names it)');
// 4. item 6: the seat never judges its own work — and never labels it either
//    (a labeled self-built PR would deadlock the gate against the seat).
csFresh();
r = cs({ CS_ISSUE_COMMENTS: '[{"body":"FORGE (e): claimed 2026-12-16 — plan: build","createdAt":"2026-12-16T01:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]' });
ok(csOut(r).includes('SELF pr #100') && !csOut(r).includes('KICK') && !csOut(r).includes('LABEL'),
    'criticseat: a slice built by the seat lane is SELF — never judged, never labeled (#7941 item 6)');
// 4a. #8001 — the seat's own report is not a builder claim: the seat judged an
//     old head, the builder pushed a fresh one, and the slice's newest comment
//     is the seat's report — that must still kick, never read as SELF.
csFresh();
r = cs({
    CS_PRS: '[{"number":100,"title":"GRIND CITY: test slice (#500)","body":"Closes #500","headRefOid":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","labels":[],"isDraft":false}]',
    CS_PR_COMMENTS: '[{"body":"CRITIC: REJECT (head aaaaaaa)\\nhead: aaaaaaaa\\n\\nVERDICT: REJECT","createdAt":"2026-12-16T01:30:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]',
    CS_ISSUE_COMMENTS: '[{"body":"FORGE (c): claimed 2026-12-16 — plan: build the ramp","createdAt":"2026-12-16T01:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}},{"body":"FORGE (c): checkpoint bbbbbbb — ramp in","createdAt":"2026-12-16T01:20:00Z","author_association":"OWNER","user":{"login":"jalfern"}},{"body":"FORGE (e): critic seat report — PR #100 judged at aaaaaaa: REJECT","createdAt":"2026-12-16T01:30:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]'
});
ok(csOut(r).includes('DRY-KICK pr #100') && !csOut(r).includes('SELF'),
    'criticseat: the seat report as newest slice comment is not a claim — a fresh head still kicks (#8001)');
// 4b. #8001 must not blind item 6: a slice the seat's own lane built is still
//     SELF even with the seat's report on top of the claim.
csFresh();
r = cs({ CS_ISSUE_COMMENTS: '[{"body":"FORGE (e): claimed 2026-12-16 — plan: build","createdAt":"2026-12-16T01:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}},{"body":"FORGE (e): critic seat complete — PR #100 judged","createdAt":"2026-12-16T02:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]' });
ok(csOut(r).includes('SELF pr #100') && !csOut(r).includes('KICK') && !csOut(r).includes('LABEL'),
    'criticseat: skipping the seat report does not hide a genuine self-built slice — still SELF (#8001)');
// 4c. #8001 is prefix-scoped: a builder comment that mentions the critic seat
//     mid-prose is still the builder's voice — a seat-lane self-build stays SELF.
csFresh();
r = cs({ CS_ISSUE_COMMENTS: '[{"body":"FORGE (c): claimed 2026-12-15 — plan: build","createdAt":"2026-12-15T01:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}},{"body":"FORGE (e): item 2 — the critic seat deadlock is a different subsystem (#8001); this slice stays self-built","createdAt":"2026-12-16T01:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]' });
ok(csOut(r).includes('SELF pr #100') && !csOut(r).includes('KICK') && !csOut(r).includes('LABEL'),
    'criticseat: a mid-prose mention of the critic seat is still a claim — prefix-scoped, not anywhere (#8001)');
// 4d. #9125 — the seat's prose after the lane colon is free-form: the report
//     opened "FORGE (e): — critic seat report, …" and the exclusion missed the
//     em-dash shape, reading the seat's own report as a claim by the seat lane
//     -> false SELF on a slice a builder lane built (warden 2026-12-19 20:10Z).
csFresh();
r = cs({
    CS_PRS: '[{"number":100,"title":"GRIND CITY: test slice (#500)","body":"Closes #500","headRefOid":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","labels":[],"isDraft":false}]',
    CS_PR_COMMENTS: '[{"body":"CRITIC: REJECT (head aaaaaaa)\\nhead: aaaaaaaa\\n\\nVERDICT: REJECT","createdAt":"2026-12-16T01:30:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]',
    CS_ISSUE_COMMENTS: '[{"body":"FORGE (c): claimed 2026-12-19 — plan: build the ramp","createdAt":"2026-12-19T01:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}},{"body":"FORGE (c): checkpoint bbbbbbb — ramp in","createdAt":"2026-12-19T01:20:00Z","author_association":"OWNER","user":{"login":"jalfern"}},{"body":"FORGE (e): — critic seat report, PR #100 judged at aaaaaaa: REJECT","createdAt":"2026-12-19T01:30:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]'
});
ok(csOut(r).includes('DRY-KICK pr #100') && !csOut(r).includes('SELF'),
    'criticseat: an em-dash-shaped seat report is not a claim either — no false SELF (#9125)');
// 5. a trusted verdict at the CURRENT head needs nothing.
csFresh();
r = cs({ CS_PR_COMMENTS: '[{"body":"CRITIC: PASS (head aaaaaaa)\\nhead: aaaaaaaa\\n\\nVERDICT: PASS","createdAt":"2026-12-16T02:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]' });
ok(csOut(r).includes('VERDICT pr #100') && !csOut(r).includes('KICK'),
    'criticseat: a verdict at the current head is not re-kicked');
// 6. a STRANGER's marker is not a verdict (criticgate's trust rule, at the trigger).
csFresh();
r = cs({ CS_PR_COMMENTS: '[{"body":"CRITIC: PASS\\nhead: aaaaaaaa","createdAt":"2026-12-16T02:00:00Z","author_association":"NONE","user":{"login":"stranger"}}]' });
ok(csOut(r).includes('DRY-KICK') && !csOut(r).includes('VERDICT pr'),
    'criticseat: a stranger-shaped CRITIC: PASS is not a verdict — the kick stands');
// 6b. #8462: a marker whose store record proves ZERO successful judge calls
// is an artifact — no judgment — so the SAME head stays a kick candidate;
// a store-backed healthy marker at the current head still needs nothing.
const csStore = join(csDir, 'store');
const csArtDir = join(csStore, 'grind-city', 'verdicts', 'a'.repeat(40));
mkdirSync(csArtDir, { recursive: true });
const csArtRec = { stamp: 'fixture', verdict: 'REJECT', headSha: 'a'.repeat(40), pr: 100, barReject: null, meta: { calls: 33, secs: 0, promptTokens: 0, completionTokens: 0, errors: 33 } };
writeFileSync(join(csArtDir, 'verdict-artifact.json'), JSON.stringify(csArtRec, null, 2));
const csArtSha = createHash('sha256').update(readFileSync(join(csArtDir, 'verdict-artifact.json'))).digest('hex');
const csArtMarker = `CRITIC: REJECT (head aaaaaaa)\nhead: ${'a'.repeat(40)}\nstore: grind-city/verdicts/${'a'.repeat(40)}/verdict-artifact.json\nsha256: ${csArtSha}`;
csFresh();
r = cs({ CS_PR_COMMENTS: JSON.stringify([{ body: csArtMarker, createdAt: '2026-12-16T03:00:00Z', author_association: 'OWNER', user: { login: 'jalfern' } }]), FORGE_SQUAD_STORE: csStore });
ok(csOut(r).includes('ARTIFACT pr #100') && csOut(r).includes('DRY-KICK') && !csOut(r).includes('VERDICT pr'),
    'criticseat: a zero-call artifact at the current head re-arms the kick (#8462)');
const csOkRec = { ...csArtRec, meta: { ...csArtRec.meta, errors: 0 } };
writeFileSync(join(csArtDir, 'verdict-healthy.json'), JSON.stringify(csOkRec, null, 2));
const csOkSha = createHash('sha256').update(readFileSync(join(csArtDir, 'verdict-healthy.json'))).digest('hex');
const csOkMarker = `CRITIC: REJECT (head aaaaaaa)\nhead: ${'a'.repeat(40)}\nstore: grind-city/verdicts/${'a'.repeat(40)}/verdict-healthy.json\nsha256: ${csOkSha}`;
csFresh();
r = cs({ CS_PR_COMMENTS: JSON.stringify([{ body: csOkMarker, createdAt: '2026-12-16T03:00:00Z', author_association: 'OWNER', user: { login: 'jalfern' } }]), FORGE_SQUAD_STORE: csStore });
ok(csOut(r).includes('VERDICT pr #100') && !csOut(r).includes('KICK') && !csOut(r).includes('ARTIFACT'),
    'criticseat: a store-backed healthy verdict at the current head still needs nothing (#8462 keeps the conservative read)');
// 7. a stale head re-arms the kick (a stale verdict never gates — criticgate's law).
csFresh();
r = cs({ CS_PR_COMMENTS: '[{"body":"CRITIC: REJECT (head bbbbbbb)\\nhead: bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\\n\\nVERDICT: REJECT","createdAt":"2026-12-16T02:00:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]' });
ok(csOut(r).includes('DRY-KICK'), 'criticseat: a verdict at a stale head re-arms the kick');
// 8. nothing a player can see: SKIP, no kick (the gate's own rule).
csFresh();
r = cs({ CS_FILES: '{"files":[{"path":"docs/forge/critic-brief.md"}]}' });
ok(csOut(r).includes('SKIP pr #100') && !csOut(r).includes('KICK'),
    'criticseat: a squad slice with no src/ or public/ change skips the critic');
// 9. not this squad's slice / a draft PR: silent, no side effects.
csFresh();
r = cs({ CS_ISSUE: '{"number":500,"title":"WHIP & CANDLE: slice","labels":["game-queue"]}' });
ok(csOut(r).trim() === '', 'criticseat: a non-squad slice is untouched');
csFresh();
r = cs({ CS_PRS: '[{"number":101,"title":"WIP: x (#500)","body":"","headRefOid":"cccccccc","labels":[],"isDraft":true}]' });
ok(csOut(r).trim() === '', 'criticseat: a draft PR is not kicked');
// 10. the seat's own liveness and job: WAITING with the reason, never a phantom kick.
csFresh();
r = cs({ CS_PG_BUSY: '1' });
ok(csOut(r).includes('WAITING') && csOut(r).includes('live (pgrep)'),
    'criticseat: a live seat session is not double-kicked — the PR waits, named');
csFresh();
r = cs({ CS_LC_LOADED: '0' });
ok(csOut(r).includes('WAITING') && csOut(r).includes('not loaded'),
    'criticseat: a missing seat job is named, never silent');
// 11. the config law at the trigger: no seat named / wrong lane = stand down.
csFresh();
r = spawnSync(process.execPath, [join(ROOT, 'scripts', 'criticseat.mjs'), '--squad', 'grind-city', '--lane', 'e', '--job', 'com.jalfern.forge-e', '--squads', csNoSeat, '--dir', csState, '--dry'],
    { encoding: 'utf8', env: { ...process.env, GH: ghBin, LAUNCHCTL: lcBin, PGREP: pgBin } });
ok(csOut(r).includes('no critic seat'), 'criticseat: a squad with no seat named says the gate stays decorative');
r = cs({}, ['--dry'], 'c');
ok(csOut(r).includes('standing down'), 'criticseat: a lane that is not the seat stands down (config drift)');
// 10c. #9955 symptom 2 — the merged scan: the open scan cannot see a squad
// slice that merged with no verdict (the seat was busy, throttled or down at
// merge time — #9944/#9949 merged unjudged and the meter saw neither), so a
// recent merged PR with no trusted verdict at its head is a kick candidate —
// post-merge the harness carries the slice's run, so the fire judges on the
// named run. No LABEL: the gate already ran.
csFresh();
r = cs({ CS_PRS: '[]', CS_MERGED: '[{"number":200,"title":"GRIND CITY: merged slice (#500)","body":"Closes #500","headRefOid":"dddddddddddddddddddddddddddddddddddddddd","mergedAt":"2026-12-22T08:00:00Z"}]' });
ok(csOut(r).includes('DRY-KICK pr #200') && !csOut(r).includes('LABEL'),
    'criticseat: a merged squad slice with no verdict kicks the seat — no label, the gate already ran (#9955)');
// 10d. one kick per invocation across BOTH scans: the open scan fires first,
// the merged scan waits for the next tick (#7941's one-seat-one-verdict law).
csFresh();
r = cs({ CS_MERGED: '[{"number":200,"title":"GRIND CITY: merged slice (#500)","body":"Closes #500","headRefOid":"dddddddddddddddddddddddddddddddddddddddd","mergedAt":"2026-12-22T08:00:00Z"}]' });
ok(csOut(r).includes('DRY-KICK pr #100') && !csOut(r).includes('DRY-KICK pr #200'),
    'criticseat: the open scan wins the tick — the merged scan does not double-fire the seat (#9955)');
// 10e. a merged slice already judged at its head is left alone — the scan is
// for MISSING verdicts, not a re-judge (#9955).
csFresh();
r = cs({ CS_PRS: '[]', CS_MERGED: '[{"number":200,"title":"GRIND CITY: merged slice (#500)","body":"Closes #500","headRefOid":"dddddddddddddddddddddddddddddddddddddddd","mergedAt":"2026-12-22T08:00:00Z"}]', CS_PR200_COMMENTS: '[{"body":"CRITIC: PASS (head ddddddd)\\nhead: dddddddddddddddddddddddddddddddddddddddd\\n\\nVERDICT: PASS","createdAt":"2026-12-22T08:30:00Z","author_association":"OWNER","user":{"login":"jalfern"}}]' });
ok(csOut(r).includes('VERDICT pr #200') && !csOut(r).includes('KICK'),
    'criticseat: a merged slice already judged at its head is left alone (#9955)');
// 10f. the evidence class: an `EVIDENCE:` marker (the automated-check path,
// #8342) at the current head is a judgment too — the gate has two paths and
// the trigger must see both, or an evidence slice reads as unjudged forever
// and the merged scan re-kicks it every tick (#9955; #9944/#9949's sweep
// markers are exactly this shape). Its store record is an evidence/ path, so
// #8462's zero-call proof never claims it — the conservative read stands.
csFresh();
const csEvSha = 'e'.repeat(64);
r = cs({
    CS_PRS: '[]',
    CS_MERGED: '[{"number":200,"title":"GRIND CITY: merged slice (#500)","body":"Closes #500","headRefOid":"' + 'd'.repeat(40) + '","mergedAt":"2026-12-22T08:00:00Z"}]',
    CS_PR200_COMMENTS: JSON.stringify([{ body: `EVIDENCE: automated (head ddddddd)\ncheck: grindcheck\nhead: ${'d'.repeat(40)}\nstore: grind-city/evidence/${'d'.repeat(40)}/evidence-2026-12-22T09-14-06.279Z.json\nsha256: ${csEvSha}`, createdAt: '2026-12-22T09:14:06Z', author_association: 'OWNER', user: { login: 'jalfern' } }])
});
ok(csOut(r).includes('VERDICT pr #200') && csOut(r).includes('EVIDENCE automated') && !csOut(r).includes('KICK'),
    'criticseat: an EVIDENCE marker at head is a judgment — no re-kick of the evidence class (#9955)');
// The wiring: the warden calls the trigger per squad, and forge.sh consumes
// the file it writes (a rotted wire fails CI here, not in prod — section 10's law).
ok(warden.includes('criticseat-run.mjs') && warden.includes('--squad "$sq_game"') && warden.includes('critic-kicked'),
    'the warden runs criticseat per squad and suppresses the double-kick (#7941 item 2)');
// #7957: the warden materialises criticseat into $LOG_DIR (a /tmp path), where
// the script's default squads dir resolves next to the COPY, not the repo — so
// the call site must name the repo's scripts/squads or the trigger finds no
// squads and never fires. The fixtures above pass --squads by hand, so only a
// call-site assertion catches its removal; the mimic below proves the shape.
const csCallAt = warden.indexOf('CS_OUT=$(node "$CSJS"');
const csCall = csCallAt >= 0 ? warden.slice(csCallAt, warden.indexOf('|| true)', csCallAt)) : '';
ok(csCall.includes('--squads "$REPO/scripts/squads"'),
    'the warden call site names the repo squads dir (--squads "$REPO/scripts/squads", #7957)');
const csMimic = join(csDir, 'warden-mimic');
mkdirSync(join(csMimic, 'lib'), { recursive: true });
copyFileSync(join(ROOT, 'scripts', 'criticseat.mjs'), join(csMimic, 'criticseat-run.mjs'));
// the warden's materialisation closure: squads.mjs imports laneNames.mjs
copyFileSync(join(ROOT, 'scripts', 'lib', 'squads.mjs'), join(csMimic, 'lib', 'squads.mjs'));
copyFileSync(join(ROOT, 'scripts', 'lib', 'laneNames.mjs'), join(csMimic, 'lib', 'laneNames.mjs'));
// #8462: criticseat imports lib/zerocall.mjs — the closure must carry it
copyFileSync(join(ROOT, 'scripts', 'lib', 'zerocall.mjs'), join(csMimic, 'lib', 'zerocall.mjs'));
// The squad name rides the LIVE dir: a rotation must not redden the gate. This
// test was born when the warden's /tmp copy lost the repo's squads dir (#7957),
// not when a squad changed — so it proves the wiring against whichever squad
// exists and names a seat (the warden triggers no seat otherwise). An empty dir
// or a seatless squad is the no-trigger forge: the static call-site pin above
// carries the proof there.
const liveSeat = existsSync(realDir) ? parseSquadsDir(realDir).find((s) => s.critic) : null;
if (liveSeat) {
    csFresh();
    r = spawnSync(process.execPath,
        [join(csMimic, 'criticseat-run.mjs'), '--squad', liveSeat.game, '--lane', liveSeat.critic, '--job', 'com.jalfern.forge-e',
            '--pat', 'opencode run.*THE FORGE on slot e\\.', '--squads', realDir, '--dir', csState, '--dry'],
        { encoding: 'utf8', env: { ...process.env, GH: ghBin, LAUNCHCTL: lcBin, PGREP: pgBin,
            // the fixture gh serves issue #500's labels from CS_ISSUE: the slice
            // must carry the LIVE squad's label or it is not this squad's slice
            CS_ISSUE: JSON.stringify({ number: 500, title: 'test slice (#500)', labels: [`squad:${liveSeat.game}`, 'building'] }) } });
    ok(csOut(r).includes('DRY-LABEL pr #100') && !csOut(r).includes('no squad'),
        `criticseat from a foreign dir with --squads finds the real squad (${liveSeat.game}) and triggers (#7957)`);
} else {
    ok(true, 'no live squad names a critic seat — the #7957 call-site pin carries the proof (the warden triggers no seat then)');
}
const forgeShSrc = readFileSync(join(ROOT, 'scripts', 'forge.sh'), 'utf8');
ok(forgeShSrc.includes('critic-$SLOT') && forgeShSrc.includes('CRITIC SEAT hat'),
    'forge.sh consumes critic-<slot> as a CRITIC-SEAT prompt (#7941 item 3)');
// #9955: the named run lives in the PR's harness, not main's — at fire time a
// rider-axis slice's run is NOT in the checkout's RUNS table, and a fallback
// pair reads SAME by construction (#9948's measured +1.682 m/s). The prompt
// must send the seat to the PR branch's harness copy for BOTH sides.
ok(forgeShSrc.includes('prhead') && forgeShSrc.includes('the recording side must carry the named run'),
    'forge.sh seat prompt records a missing named run from the PR branch harness copy (#9955)');
rmSync(csDir, { recursive: true, force: true });

// ---------- 14. #10461 fix 1 — the squad's own-game scout ----------
// Jon's law: the #7557 fence keeps lanes OUTSIDE the squad off the squad's
// game; a lane INSIDE the squad, with the squad's shelf empty, scouts the
// squad's OWN game "ahead of any other game" and lands slices with a
// quality and a run. Proven three ways: the stage function, the wiring
// (warden asks per lane, forge.sh consumes the verdict), and the verdict
// end-to-end against a stubbed gh (never the network).
const shelfFix = [{ dir: 'GrindCity', label: 'GRIND CITY' }, { dir: 'Emberwood', label: 'EMBERWOOD' }];
const sq1 = squadScoutStage([SQUAD], 'c', shelfFix);
ok(sq1 && sq1.squadScout === true && sq1.game === 'grind-city' && sq1.dir === 'GrindCity',
    'squadScoutStage answers the squad\'s own game (slug → registry dir) for a lane on it');
ok(squadScoutStage([SQUAD], 'a', shelfFix) === null, 'a lane on no squad gets no squad-scout stage');
const sq1NoReg = squadScoutStage([SQUAD], 'c', []);
ok(sq1NoReg && sq1NoReg.game === 'grind-city' && sq1NoReg.dir === '',
    'a squad whose game is off the registry still answers — the slug names it');
// The fence outside is untouched: scoutStage still refuses the squad's game
// for every lane (#7557) — pinned at the scoutStage block above.
// 14b. wiring: the warden answers the stage PER LANE and kicks on SQUADSCOUT.
ok(warden.includes('idle-kick.mjs" --lane "$nd_slot"'),
    'the never-dry loop answers the stage per candidate lane (#10461 fix 1)');
ok(warden.includes('$STAGE" == SQUADSCOUT*'), 'the warden gate accepts SQUADSCOUT (#10461 fix 1)');
ok(warden.includes('squad scout (#10461)'), 'the warden pulse names the squad-scout kick (#10461 fix 1)');
ok(forgeShSrc.includes('NDSTAGE" == SQUADSCOUT'), 'forge.sh consumes SQUADSCOUT as a squad-scout prompt (#10461 fix 1)');
ok(forgeShSrc.includes('director.mjs slice --game'),
    'the squad-scout prompt files slices through director.mjs slice (#10461 fix 1)');
// 14c. the verdict end-to-end: stubbed gh feed, real repo files, real config.
const kickDir = mkdtempSync(join(tmpdir(), 'squadcheck-kick-'));
const kickStub = join(kickDir, 'gh');
writeFileSync(kickStub, '#!/bin/sh\nprintf \'%s\' "${GH_KICK_ROWS:-[]}"\n');
chmodSync(kickStub, 0o755);
const BUILDER_IDS = ['a', 'b', 'c', 'd', 'e'];
const realSquads14 = existsSync(realDir) ? parseSquadsDir(realDir) : [];
if (realSquads14.length) {
    const sq = realSquads14[0];
    const inLane = (sq.lanes || []).find((l) => BUILDER_IDS.includes(l));
    const outLane = BUILDER_IDS.find((l) => !(sq.lanes || []).includes(l) && l !== sq.critic);
    const kick = (lane, rows) => {
        const r = spawnSync(process.execPath,
            [join(ROOT, 'scripts', 'idle-kick.mjs'), ...(lane ? ['--lane', lane] : [])],
            { encoding: 'utf8', env: { ...process.env, GH: kickStub, GH_KICK_ROWS: JSON.stringify(rows) } });
        return ((r.stdout || '').trim().split('\n').pop() || '').trim();
    };
    const dry = [{ number: 9001, title: 'unrelated queue item', body: '', labels: ['game-queue'], pull_request: false }];
    const wet = [...dry, { number: 9002, title: 'SQUADS: slice', body: '', labels: [`squad:${sq.game}`], pull_request: false }];
    // #10813: a parked slice is not work a lane can take — it must not switch
    // the squad's own-game scout off for as long as it stays open. The shared
    // `parked` predicate (lib/lanes.mjs) is the rule; squadgate's shelf count
    // and the ladder already honor it, and so must this.
    const parkedOnly = [...dry, { number: 9003, title: 'SQUADS: slice', body: '', labels: [`squad:${sq.game}`, 'parked'], pull_request: false }];
    if (inLane) {
        ok(kick(inLane, dry) === `SQUADSCOUT ${sq.game}`,
            `dry shelf + a lane on the squad answers SQUADSCOUT ${sq.game} — got "${kick(inLane, dry)}"`);
        ok(!kick(inLane, wet).startsWith('SQUADSCOUT'),
            'a wet shelf falls through to the ladder — the shelf IS the squad lane\'s work');
        ok(kick(inLane, parkedOnly) === `SQUADSCOUT ${sq.game}`,
            `squad lane, only open slice parked, answers SQUADSCOUT ${sq.game} (#10813) — got "${kick(inLane, parkedOnly)}"`);
    }
    if (outLane) ok(!kick(outLane, dry).startsWith('SQUADSCOUT'),
        'a lane on no squad never answers SQUADSCOUT — the fence stands');
    ok(!kick(null, dry).startsWith('SQUADSCOUT'),
        'the no-arg global call (the QA path) is unchanged — no SQUADSCOUT');
}
rmSync(kickDir, { recursive: true, force: true });

// ---------- 15. #10461 fix 2 — the director plans from goal + references ----------
// Jon's law: the digest reads the sources in order — the goal issue in Jon's
// words FIRST (comments since the last pass included), the gap vs the
// reference set SECOND, the README honest-gaps list LAST (empty never ends
// the plan). The digest closes with the planning law: not manufactured,
// never parked on Jon, never NIL-and-wait. Proven behaviorally on a fixture
// store (fixture gh: no network) and pinned in the docs.
const ctxDir = mkdtempSync(join(tmpdir(), 'squadcheck-ctx-'));
const ctxStore = join(ctxDir, 'grind-city');
mkdirSync(ctxStore, { recursive: true });
writeFileSync(join(ctxStore, 'squad.json'), JSON.stringify({
    game: 'grind-city', dir: 'GrindCity', formed: '2026-12-01T00:00:00Z', dryRun: true,
    replanHours: 24, goalIssue: 7803, criticIssue: null, lanes: ['b', 'c', 'd', 'e'],
    passCount: 10, lastPass: '2026-12-22T00:00:00Z',
}) + '\n');
writeFileSync(join(ctxStore, 'issues.json'), JSON.stringify({ next: 9001, issues: [] }) + '\n');
// #10839: the fixture owns source 3. The live GrindCity README legitimately
// grows OPEN honest-gap bullets as a scout logs them (that is the digest's
// job — show them to the next pass), so a selftest that asserted silence
// against the LIVE readme rode on repo state and reddened on a shipped fix.
// The fixture README's only bullets are DECLINED forms (struck-through,
// SHIPPED (#N)), so parseGaps reads an empty list through the real parser
// and the silence law is proven on controlled state.
const ctxReadme = join(ctxDir, 'fixture-game-README.md');
writeFileSync(ctxReadme, '# Fixture game\n\n## Honest gaps\n\n- ~~**A struck gap (#1234): it shipped.**~~\n- **SHIPPED (#5678) — documented work, declined by the #7870 law.**\n');
const ctx = spawnSync(process.execPath,
    [join(ROOT, 'scripts', 'director.mjs'), 'context', '--game', 'grind-city', '--store', ctxDir, '--issues', '--readme', ctxReadme],
    { encoding: 'utf8', env: { ...process.env, HOME: ctxDir } }); // HOME redirected: no reference set exists here
ok(ctx.status === 0, `context exits 0 on a squad with no reference set (never fatal) — got ${ctx.status}: ${String(ctx.stderr).slice(0, 200)}`);
const ctxOut = ctx.stdout || '';
const at = (s) => ctxOut.indexOf(s);
ok(at('== GOAL') >= 0 && at('source 2') > at('source 1') && at('source 3') > at('source 2') && at('== PLAN ==') > at('source 3'),
    'the digest reads the sources in order: goal (1) → reference gap (2) → README gaps (3) → operational state');
ok(ctxOut.split('== GOAL').length - 1 === 1, 'the goal section appears exactly once — no duplicate footnoted copy');
ok(ctxOut.includes('no reference set at') && ctxOut.includes('never fatal'),
    'a missing reference set is named, not fatal — the goal and the README still carry the plan');
ok(ctxOut.includes('no open honest-gaps list') && ctxOut.includes('silence, not a veto'),
    'an empty README gaps list is silence, not a veto — sources 1–2 still plan the pass');
ok(ctxOut.includes('== PLANNING LAW (#10461) ==') && at('== PLANNING LAW') > at('== JON\'S NEWEST WORD =='),
    'the planning law closes the digest');
for (const law of ['not manufactured', 'never parked on Jon', 'cannot name a slice']) {
    ok(ctxOut.includes(law), `the digest footer carries the "${law}" law`);
}
// the docs carry the same law — the prose and the digest agree
const squadDoc = readFileSync(join(ROOT, 'docs', 'SQUAD-DIRECTOR.md'), 'utf8');
ok(!squadDoc.includes('exactly the four inputs'), 'the old four-inputs framing is gone from the docs');
for (const law of ['Planning from the goal and the references (#10461)', 'Not manufactured (#10461)',
    'Never parked on Jon (#10461)', 'Never NIL and wait (#10461)']) {
    ok(squadDoc.includes(law), `SQUAD-DIRECTOR.md carries "${law}"`);
}
rmSync(ctxDir, { recursive: true, force: true });

// ---------- 16. #10461 fix 3 — the replan rides the clock or a change-trigger ----------
// Jon's law: a replan is due when the CLOCK says so OR a stamped
// change-trigger is pending (a squad slice merged/rejected/closed, Jon
// commented on the goal, a slice added to the shelf since the last pass).
// An unchanged world is not a trigger: a claim is not a change, and a dry
// shelf alone no longer votes due — it starts the #8295 wait window and
// nothing more. One pass per trigger: record consumes. The trigger flow is
// pinned end to end in directorcheck §9; this section pins the unit law of
// passState, the empty-pass counters (done-when 2: <10 empty passes/day),
// and the docs that carry the law.
{
    const fresh = new Date().toISOString();
    const old = '2020-01-01T00:00:00Z';
    const base = { lastPass: fresh, replanHours: 24, lanes: ['c', 'd'] };
    const freshNoTrig = passState(base, { unheld: 2 });
    ok(freshNoTrig.due === false && freshNoTrig.clockDue === false && freshNoTrig.triggerDue === false,
        'a fresh clock with no trigger is not due');
    const oldClock = passState({ ...base, lastPass: old }, { unheld: 2 });
    ok(oldClock.due === true && oldClock.clockDue === true,
        'an old clock is due (#8295 unchanged)');
    ok(passState({ ...base, pendingTriggers: { kinds: ['slice-left:1'], at: fresh } }, { unheld: 2 }).due === true,
        'a stamped change-trigger is due inside the clock (#10461 fix 3)');
    // the fix-3 core: the shelf count no longer votes due by itself.
    const dry = passState(base, { unheld: 0 });
    ok(dry.due === false && dry.shelfDue === true,
        'a dry shelf with a fresh clock and no trigger is NOT due — the shelf no longer votes (#10461 fix 3)');
    ok(passState({ ...base, pendingTriggers: { kinds: ['goal-comment:1'], at: fresh } }, { unheld: 0 }).due === true,
        'a dry shelf plus a trigger IS due');
    ok(passState(base, { unheld: null }).shelfDue === false,
        'an unknown shelf count keeps the read silent (#8295 law)');

    // e2e on a fixture store: begin on an old clock, record files no slice →
    // EMPTY, the counters ride status and the store, and the dry shelf still
    // does not vote the next pulse due. (A record with no lastSliceAt is
    // deterministically empty — the `!lastSliceAt` leg, no same-second tie.)
    const trigDir = mkdtempSync(join(tmpdir(), 'squadcheck-trig-'));
    const trigGame = join(trigDir, 'trig-city');
    mkdirSync(trigGame, { recursive: true });
    writeFileSync(join(trigGame, 'squad.json'), JSON.stringify({
        game: 'trig-city', dir: null, formed: '2026-12-01T00:00:00Z', dryRun: true,
        replanHours: 24, goalIssue: null, criticIssue: null, lanes: ['c', 'd'],
        passCount: 0, lastPass: '2020-01-01T00:00:00Z',
    }) + '\n');
    writeFileSync(join(trigGame, 'issues.json'), JSON.stringify({
        next: 9001,
        issues: [{ number: 9001, title: 'SQUADS: slice — one', body: '', labels: ['squad:trig-city'], state: 'open' }],
    }) + '\n');
    const dirRun = (args) => spawnSync(process.execPath,
        [join(ROOT, 'scripts', 'director.mjs'), ...args, '--store', trigDir, '--issues'],
        { encoding: 'utf8' });
    const begin = dirRun(['begin', '--game', 'trig-city', '--lane', 'c']);
    ok(begin.status === 0 && /holds the hat/.test(begin.stdout),
        `begin on an old clock takes the hat (#8295): ${begin.stdout}${begin.stderr}`);
    const rec = dirRun(['record', '--game', 'trig-city']);
    ok(rec.status === 0 && /EMPTY/.test(rec.stdout),
        `a record that filed no slice says EMPTY (#10461 done-when 2): ${rec.stdout}${rec.stderr}`);
    const ts = JSON.parse(readFileSync(join(trigGame, 'squad.json'), 'utf8'));
    ok(ts.emptyPassCount === 1 && ts.passesToday === 1 && ts.emptyPassToday === 1 && ts.pendingTriggers === null,
        `record must count the empty pass and consume triggers in the store (#10461): ${JSON.stringify(ts)}`);
    const st = dirRun(['status', '--game', 'trig-city']);
    ok(/passes\/day: 1 today \(1 empty\), empty total 1/.test(st.stdout),
        `status must carry the pass/empty counters (#10461 done-when 2): ${st.stdout}`);
    ok(/NOT-DUE/.test(st.stdout),
        `after record the clock is fresh and no trigger is pending — NOT-DUE (#10461 fix 3): ${st.stdout}`);
    // the shelf is dry (1 unheld of 2 lanes) — still NOT due: the shelf no
    // longer votes (#10461 fix 3).
    const pulse = dirRun(['pulse', '--game', 'trig-city']);
    ok(/replan not-due/.test(pulse.stdout),
        `a dry shelf must not vote the replan due (#10461 fix 3): ${pulse.stdout}${pulse.stderr}`);
    rmSync(trigDir, { recursive: true, force: true });

    // the warden's pulse-line contract survives the reason-string change:
    // the grep tokens (`replan DUE`, `director=none`) are untouched.
    const wardenSh = readFileSync(join(ROOT, 'scripts', 'warden.sh'), 'utf8');
    ok(wardenSh.includes('replan DUE') && wardenSh.includes('director=none'),
        'the warden pulse-line contract tokens survive the fix-3 reason strings');

    // the docs carry the law — prose and machinery agree.
    const trigDoc = readFileSync(join(ROOT, 'docs', 'SQUAD-DIRECTOR.md'), 'utf8');
    ok(trigDoc.includes('When a replan is due (#8295, #10461 fix 3)') && trigDoc.includes('An unchanged world is not a trigger'),
        'SQUAD-DIRECTOR.md carries the fix-3 due law');
    ok(!trigDoc.includes('DUE (shelf 0/2)'), 'the old shelf-votes-due reason is gone from the docs');
    const lanesDoc = readFileSync(join(ROOT, 'scripts', 'LANES.md'), 'utf8');
    ok(lanesDoc.includes('the shelf no longer votes the replan due by itself') && lanesDoc.includes('SQUADSCOUT kick'),
        'LANES.md step 1a carries the fix-3 wait law');
}

rmSync(dir, { recursive: true, force: true });
rmSync(cliDir, { recursive: true, force: true });

// ---------- verdict ----------
if (fails.length) {
    console.error(`squadcheck: ${fails.length} failure(s):`);
    for (const f of fails) console.error(`  ✗ ${f}`);
    process.exit(1);
}
console.log('squadcheck: OK — #7557 done-whens + #7941 seat law + #8295 fallback wait + #10461 squad scout + goal-first planning + change-trigger replans proven');
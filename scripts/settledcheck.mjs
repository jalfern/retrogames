#!/usr/bin/env node
// #7248 — proof that Jon's settled/paused list is honored everywhere.
// The done-whens from the issue, one by one, against the REAL seed file and
// the REAL binaries:
//
//   1. listed games are never returned by the never-dry / weakest picker
//      (lib/idle.mjs weakestStage) nor by the flagship stage (flagshipStage),
//      in either state, however weak they score;
//   2. a player `feedback` bug on a SETTLED game is STILL picked (builder
//      ladder feedback rung, lib/lanes.mjs builderLadder) — #6178's law;
//   3. nothing on a PAUSED game is picked — not the queue rung, not a QA
//      polish pass, not even a player feedback bug (paused holds everything);
//   4. a jalfern `steer` on a settled OR paused game is still picked, in
//      both states (Jon's word on the issue beats his word on the game);
//   5. the real `lanes.mjs` bin wires the list through (--settled) and
//      fail-opens on a missing file;
//   6. the matching laws hold: fold-equality for names, WORD-BOUNDARY
//      containment for issue titles ("Ultima I" never holds "ULTIMA III");
//   7. the seed file itself is well-formed: only settled/paused states, one-
//      line reason + YYYY-MM-DD date on every entry, no game in two states.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseSettled, invalidSettled, settledState, listState, namesSettled } from './lib/settled.mjs';
import { flagshipStage, weakestStage } from './lib/idle.mjs';
import { builderLadder } from './lib/lanes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fails = [];
const ok = (cond, what) => { if (!cond) fails.push(what); };

// ---------- 7. the seed file is well-formed ----------
const seedPath = join(ROOT, 'scripts', 'settled.json');
const seedText = readFileSync(seedPath, 'utf8');
const seed = JSON.parse(seedText);
const list = parseSettled(seedText);
ok(invalidSettled(seedText).length === 0,
    `seed has malformed entries: ${invalidSettled(seedText).map(e => JSON.stringify(e)).join('; ')}`);
ok(Array.isArray(seed) && seed.length > 0, 'seed is empty — the list must ship with Jon\'s entries');
for (const e of seed) {
    ok(e.state === 'settled' || e.state === 'paused', `seed entry state must be settled|paused: ${JSON.stringify(e)}`);
    ok(typeof e.reason === 'string' && e.reason.trim().length > 0, `seed entry needs a one-line reason: ${JSON.stringify(e)}`);
    ok(typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date), `seed entry needs a YYYY-MM-DD date: ${JSON.stringify(e)}`);
}
const seen = new Map();
for (const e of list) {
    const k = e.game.toLowerCase();
    if (seen.has(k) && seen.get(k) !== e.state) fails.push(`game in two states: ${e.game}`);
    seen.set(k, e.state);
}
// the Jon-specified seed: Ultima I–V settled (#7248)
for (const g of ['ULTIMA I', 'ULTIMA II', 'ULTIMA III', 'ULTIMA IV', 'ULTIMA V']) {
    ok(settledState(g, list) === 'settled', `seed must keep "${g}" settled`);
}

// A fixture list for the picker/ladder proofs: one settled, one paused.
const withExtras = list.concat([
    { game: 'Myst', state: 'paused', reason: 'fixture — paused proof', date: '2026-12-14' },
]);

// ---------- 1. the pickers decline listed games ----------
// flagshipStage: with ONLY a listed game holding gaps, the stage must come
// back null — Myst paused, so its atmosphere gap is declined (SSX unlisted
// would still be picked; here it carries no gaps).
const gapsByGame = { 'Myst': ['atmosphere'], 'SSX': ['real snow physics'] };
const flag = flagshipStage({ gapsByGame, qaIssues: [], settled: withExtras });
ok(flag && flag.game === 'SSX', `flagshipStage must skip the paused game, got ${JSON.stringify(flag)}`);
const flagMystOnly = flagshipStage({ gapsByGame: { 'Myst': ['atmosphere'] }, qaIssues: [], settled: withExtras });
ok(flagMystOnly === null, `flagshipStage must return null when only listed games have gaps, got ${JSON.stringify(flagMystOnly)}`);
const flagMystUnlisted = flagshipStage({ gapsByGame: { 'Myst': ['atmosphere'] }, qaIssues: [] });
ok(flagMystUnlisted && flagMystUnlisted.game === 'Myst', 'flagshipStage control: unlisted Myst must be picked');
// weakestStage: a listed game with the MOST gaps (the would-be weakest pick
// by score) is declined in both states; an unlisted game takes the rung.
const games = [
    { dir: 'ultima1', label: 'ULTIMA I', gaps: ['weather', 'flame', 'combat'] },
    { dir: 'myst', label: 'Myst', gaps: ['atmosphere'] },
    { dir: 'ssx', label: 'SSX', gaps: ['no snow'] },
];
const weak = weakestStage({ games, qaIssues: [], settled: list });
ok(weak && weak.dir !== 'ultima1', `weakestStage must not pick the settled game however weak it scores, got ${JSON.stringify(weak)}`);
const weakPaused = weakestStage({ games, qaIssues: [], settled: withExtras });
ok(weakPaused && weakPaused.dir !== 'myst', `weakestStage must not pick the paused game however weak it scores, got ${JSON.stringify(weakPaused)}`);
// a listed game that scores as the ONLY candidate is declined outright
// (running dry is legal because of the list — never a fallback into it)
ok(weakestStage({ games: [{ dir: 'ultima1', label: 'ULTIMA I', gaps: ['x'] }], qaIssues: [], settled: list }) === null,
    'weakestStage must return null rather than pick the only listed game');

// ---------- builder-ladder fixtures ----------
const mk = (over = {}) => ({
    number: 1, title: 'T', body: 'B', state: 'open',
    labels: [{ name: 'game' }],
    ...over,
});

// ---------- 2. player feedback on a settled game is still picked ----------
const fbSettled = mk({
    number: 42, title: 'Player: cannot leave Underworld in ULTIMA I',
    labels: [{ name: 'feedback' }, { name: 'player' }],
});
ok(builderLadder([fbSettled], { settled: list }).length === 1,
    'builderLadder must still pick a player feedback bug on a settled game');

// ---------- 3. nothing on a paused game is picked ----------
// (the paused fixture game is Myst — the seed's Ultimas are all settled;
// player feedback on a SETTLED game is picked, proven above)
const fbPaused = mk({
    number: 43, title: 'Player: screen freezes in MYST',
    labels: [{ name: 'feedback' }, { name: 'player' }],
});
ok(builderLadder([fbPaused], { settled: withExtras }).length === 0,
    'paused holds EVERYTHING — even a player feedback bug (only steer overrides)');
const queueMyst = mk({
    number: 55, title: 'game-queue work on MYST',
    labels: [{ name: 'game' }, { name: 'game-queue' }],
});
ok(builderLadder([queueMyst], { settled: withExtras }).length === 0,
    'builderLadder must hold a paused game\'s queue issue');
const qaPassMyst = mk({
    number: 56, title: 'QA — MYST: polish pass',
    labels: [{ name: 'feedback' }],
});
ok(builderLadder([qaPassMyst], { settled: withExtras }).length === 0,
    'builderLadder must hold a paused game\'s QA polish pass');
// settled (Ultima III in the seed): queue + QA-filed passes held, player
// feedback kept (proven above)
const queueSettled = mk({
    number: 50, title: 'game-queue work on ULTIMA III',
    labels: [{ name: 'game' }, { name: 'game-queue' }],
});
ok(builderLadder([queueSettled], { settled: list }).length === 0,
    'builderLadder must hold a settled game\'s queue issue');
const qaPassSettled = mk({
    number: 51, title: 'QA — ULTIMA III: polish pass',
    labels: [{ name: 'feedback' }],
});
ok(builderLadder([qaPassSettled], { settled: list }).length === 0,
    'builderLadder must hold a settled game\'s QA-filed polish pass (#2910 shape)');

// ---------- 4. jalfern steer overrides both states ----------
const steerBoth = [
    mk({ number: 60, title: 'steer: repoint ULTIMA I at the new weather system', labels: [{ name: 'steer' }], user: { login: 'jalfern' } }),
    mk({ number: 61, title: 'steer: ULTIMA III needs a new combat pass', labels: [{ name: 'steer' }], user: { login: 'jalfern' } }),
];
const steerPlan = builderLadder(steerBoth, { settled: withExtras });
ok(steerPlan.length === 2,
    `builderLadder must honor jalfern steer on settled AND paused, got [${steerPlan.map(i => i.number).join(',')}]`);
// steer on the PAUSED fixture game (Myst) too — "either" means either
const steerPaused = mk({ number: 63, title: 'steer: MYST needs a new atmosphere pass', labels: [{ name: 'steer' }], user: { login: 'jalfern' } });
ok(builderLadder([steerPaused], { settled: withExtras }).length === 1,
    'builderLadder must honor jalfern steer on a paused game');
// a non-owner "steer" is not Jon's word — still held
const steerFake = mk({ number: 62, title: 'steer: ULTIMA III', labels: [{ name: 'steer' }], user: { login: 'someone-else' } });
ok(builderLadder([steerFake], { settled: withExtras }).length === 0,
    'a steer from anyone but jalfern must NOT override the list');

// ---------- 5. the real bin wires the list through ----------
const runBin = (args, issues) => spawnSync(process.execPath, [join(ROOT, 'scripts', 'lanes.mjs'), ...args], {
    input: JSON.stringify(issues), encoding: 'utf8',
});
const cleanQueue = mk({ number: 54, title: 'game-queue work on SSX', labels: [{ name: 'game' }, { name: 'game-queue' }] });
// held ULTIMA III queue issue is skipped; the clean SSX issue is targeted
const binA = runBin(['--free-a', '1', '--settled', seedPath], [queueSettled, cleanQueue]);
ok(binA.status === 0, `lanes.mjs --settled exited ${binA.status}: ${binA.stderr}`);
ok(/^A_TARGET=54$/m.test(binA.stdout), `lanes.mjs --settled must skip the held issue and target the clean one, got:\n${binA.stdout}`);
// only held issues -> nothing targeted (running dry is legal)
const binB = runBin(['--free-a', '1', '--settled', seedPath], [queueSettled, qaPassSettled]);
ok(/^A_TARGET=-$/m.test(binB.stdout), `lanes.mjs must target nothing when every issue names a listed game, got:\n${binB.stdout}`);
// fail-open: a missing settled file honors nothing (pre-#7248 behavior)
const binC = runBin(['--free-a', '1', '--settled', join(ROOT, 'scripts', 'no-such-settled.json')], [queueSettled]);
ok(binC.status === 0 && /^A_TARGET=50$/m.test(binC.stdout),
    `lanes.mjs must fail-open on a missing settled file, got status ${binC.status}:\n${binC.stdout}${binC.stderr}`);

// ---------- 6. the matching laws ----------
ok(listState(['  ultima i '], list) === 'settled', 'listState must fold case/spacing');
ok(listState(['NOPE'], list) === null, 'listState must not match an unlisted name');
const m3 = namesSettled('Ultima III combat', list);
ok(m3 && m3.game === 'Ultima III', `namesSettled must name the entry a title carries, got ${JSON.stringify(m3)}`);
const m1in3 = namesSettled('ULTIMA III battle', list);
ok(m1in3 && m1in3.game === 'Ultima III', 'namesSettled: "ULTIMA III" must not be read as "Ultima I" (word boundary)');
ok(namesSettled('nothing here', list) === null, 'namesSettled must not match unrelated titles');
ok(namesSettled('Ultima I and II together', list) && namesSettled('Ultima I and II together', list).game === 'Ultima I',
    'namesSettled returns the first listed name the title carries');

// ---------- 8. the board shows the list with reasons (#7248 visibility) ----
// Same discipline as runwaycheck/sleepwatchcheck: pin the JSX that reads the
// field off board.json and renders the strip (text pins, no browser — the
// prod CDN only carries `settled` after the merge + next telemetry tick).
const jsx = readFileSync(join(ROOT, 'src', 'pages', 'ForgeBoard.jsx'), 'utf8');
ok(jsx.includes('setSettled(d.settled ?? null)'), 'ForgeBoard must read settled off board.json (old boards degrade to no strip)');
ok(jsx.includes('data-settled'), 'ForgeBoard must render the settled strip');
ok(jsx.includes('{e.reason}'), 'ForgeBoard must show Jon\'s one-line reason beside each entry');
ok(jsx.includes('settled.length > 0'), 'ForgeBoard must hide the strip when the list is empty');

// ---------- verdict ----------
if (fails.length) {
    console.error(`settledcheck: ${fails.length} failure(s):`);
    for (const f of fails) console.error(`  ✗ ${f}`);
    process.exit(1);
}
console.log('settledcheck: OK — #7248 done-whens proven');
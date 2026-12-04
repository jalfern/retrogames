// devserverracecheck — #4834: requireDevServer must survive the CI cold-start
// race, and still catch a dead server. Nightly 47404651484 lost full-smoke on
// tapstartcheck: the workflow gate saw the dev server up, yet the one-shot
// 2s probe hung on the first cold route and hard-exited "No dev server" while
// every later suite passed. The fix (#4832) polls until a DEV_WAIT_MS budget
// (default 60s) runs out.
//
// Two legs, loopback only, no browser, no gh:
//   LIVE  — a listener appears at +3s (a "slow" server); the probe must
//           survive until it answers. The old one-shot shape dies at ~2s,
//           so removing the retry loop reddens this leg (the mutant proof).
//   DEAD  — nothing ever listens; with a short DEV_WAIT_MS the probe must
//           still declare the server absent and exit 1 bounded (refused
//           connects are instant) — the guard did not become a wait-forever.
//
// Run: npm run devserverracecheck
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const PORT = 45100 + (process.pid % 700);

if (process.env.DEVSERVE_RACE_CHILD) {
    const { requireDevServer } = await import('./lib/harness.mjs');
    const url = `http://127.0.0.1:${PORT}/retrogames`;
    if (process.env.DEVSERVE_RACE_CHILD === 'live') {
        // simulate the cold route: the port answers only after 3 s
        setTimeout(() => {
            import('node:http').then(({ createServer }) =>
                createServer((_q, res) => { res.writeHead(200); res.end('ok'); }).listen(PORT, '127.0.0.1'));
        }, 3000);
    }
    await requireDevServer(url); // exits 1 itself if the budget runs out
    console.log(`child(${process.env.DEVSERVE_RACE_CHILD}): requireDevServer returned — ok`);
    process.exit(0);
}

const run = (mode, budgetMs, extraEnv = {}) => new Promise(resolve => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [SELF], {
        env: { ...process.env, DEVSERVE_RACE_CHILD: mode, DEVSERVE_RACE_PORT: String(PORT), ...extraEnv },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    const kill = setTimeout(() => { child.kill('SIGKILL'); resolve({ code: 'timeout', out, secs: (Date.now() - t0) / 1000 }); }, budgetMs);
    child.on('exit', code => { clearTimeout(kill); resolve({ code, out, secs: (Date.now() - t0) / 1000 }); });
});

const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? '  ok  ' : '  FAIL'}  ${msg}`); if (!cond) fails.push(msg); };

// LIVE leg: server at +3s — must return 0, well inside the budget.
const live = await run('live', 20000);
ok(live.code === 0, `live leg: probe survived the +3s listener (exit ${live.code}, ${live.secs.toFixed(1)}s)`);
ok(live.secs >= 3 && live.code === 0, `live leg: survival happened AFTER the old 2s one-shot died (${live.secs.toFixed(1)}s — the mutant bites)`);

// DEAD leg: nothing listens — must still fail loudly, bounded. Run the
// budget short (DEV_WAIT_MS is the test override #4832 added) so the leg
// proves the exit is bounded without sitting out the real 60s budget.
const dead = await run('dead', 25000, { DEV_WAIT_MS: '6000' });
ok(dead.code === 1, `dead leg: probe still declares absence (exit ${dead.code}, ${dead.secs.toFixed(1)}s)`);
ok(/No dev server/.test(dead.out), 'dead leg: the actionable message is unchanged');
ok(dead.code !== 'timeout' && dead.secs < 15, `dead leg: bounded, not wait-forever (${dead.secs.toFixed(1)}s)`);

if (fails.length) { console.error(`devserverracecheck: ${fails.length} FAILED`); process.exit(1); }
console.log('devserverracecheck: 4/4 checks passed — requireDevServer rides the race and keeps its teeth (#4834)');

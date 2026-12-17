// saturation.mjs — #8337: when has a squad stopped moving?
//
// The rule, literally from the issue: three director passes in a row in which
// no slice earned a `NAMED: … — BETTER` verdict on its named quality → the
// squad is `saturated`. A pass is FLAT when no critic verdict in its window
// earns BETTER. The word itself is `namedVerdictWord` (lib/critic.mjs) — the
// same word the NAMED marker prints — recomputed from the stored verdict
// record. PASS/REJECT is orthogonal to it: a REJECT whose named quality went
// up still earned BETTER (something else regressed), and a PASS at low
// strictness may not have.
//
// Windows: history/pass-N/squad.json is the snapshot of every recorded pass;
// its lastPass is the record time. Window N = (record(N-1), record(N)] — a
// verdict's stamp falls in the window it was judged in; window 1 has no
// floor. Verdicts stamped after the last record are in flight (no recorded
// pass has claimed them yet): reported, never counted toward the rule.
//
// A pass with no verdicts at all earns no BETTER, so it is flat too — tagged
// `silent` so the digest can tell "nothing moved" from "nothing was judged".
// Fewer than three recorded passes → never saturated.
//
// Pure by law: no gh, no writes, fixture-friendly — saturationcheck replays
// it, the director reads it, `forge status` shows it. A missing verdict record
// is CAN'T TELL — no evidence of BETTER is the conservative read: the rule
// fires when the store cannot PROVE the squad moved.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { namedVerdictWord } from './critic.mjs';

export const MIN_FLAT_PASSES = 3;

// "2026-12-16T05-51-46-795Z" — the scores.jsonl stamp shape (the time's
// colons are dashes so the string is filename-safe) — and plain ISO both
// parse. Returns ms, or NaN for anything else.
export function parseStamp(stamp) {
    if (typeof stamp !== 'string') return NaN;
    let iso = stamp;
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/.exec(stamp);
    if (m) iso = `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(iso)) return NaN;
    return Date.parse(iso);
}

const isoOf = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');

export function readScores(root) {
    const p = join(root, 'scores.jsonl');
    if (!existsSync(p)) return { rows: [], malformed: 0, missing: true };
    const rows = [];
    let malformed = 0;
    for (const line of readFileSync(p, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try {
            const row = JSON.parse(line);
            if (row && typeof row === 'object' && !Array.isArray(row)) rows.push(row);
            else malformed += 1;
        } catch { malformed += 1; }
    }
    return { rows, malformed, missing: false };
}

// history/pass-N/squad.json — one snapshot per recorded pass. The record time
// is the snapshot's own lastPass; a snapshot without a parseable one bounds no
// window and is skipped (counted by the caller, never guessed).
export function readPassWindows(root) {
    const dir = join(root, 'history');
    const passes = [];
    const skipped = [];
    if (!existsSync(dir)) return { passes, skipped };
    for (const name of readdirSync(dir)) {
        const m = /^pass-(\d+)$/.exec(name);
        if (!m) continue;
        let lastPass = null;
        try { lastPass = JSON.parse(readFileSync(join(dir, name, 'squad.json'), 'utf8')).lastPass; } catch { lastPass = null; }
        const recordMs = parseStamp(lastPass);
        if (!Number.isFinite(recordMs)) { skipped.push(Number(m[1])); continue; }
        passes.push({ pass: Number(m[1]), recordMs, recordISO: lastPass });
    }
    passes.sort((a, b) => a.pass - b.pass);
    return { passes, skipped };
}

// The named word for one scores row: the stored verdict record first — the
// exact inputs the NAMED marker was printed from (#8294). A missing or
// unreadable record is CAN'T TELL: no evidence of BETTER is the conservative
// read, and the store notes count it so a digest can say the record is gone.
export function namedWordFor(row, root) {
    const head = row && row.head ? row.head : 'no-head';
    const p = join(root, 'verdicts', head, `verdict-${row && row.stamp}.json`);
    try {
        const rec = JSON.parse(readFileSync(p, 'utf8'));
        const word = namedVerdictWord({
            pairVerdicts: rec.pairVerdicts,
            absScores: rec.absScores,
            target: rec.target != null ? rec.target : row.target,
            routeChanged: rec.routeChanged != null ? rec.routeChanged : row.routeChanged,
        });
        return { word, source: 'record' };
    } catch {
        return { word: "CAN'T TELL", source: 'no-record' };
    }
}

export function saturationState({ root }) {
    if (!existsSync(root)) return null;
    const { rows, malformed } = readScores(root);
    const { passes, skipped } = readPassWindows(root);

    const scored = rows.map((row) => {
        const { word, source } = namedWordFor(row, root);
        return { row, word, source, ms: parseStamp(row && row.stamp) };
    });

    // Window N = (record(N-1), record(N)]; window 1 has no floor.
    const windows = passes.map((p, i) => {
        const floor = i === 0 ? -Infinity : passes[i - 1].recordMs;
        const inWindow = scored.filter((s) => Number.isFinite(s.ms) && s.ms > floor && s.ms <= p.recordMs);
        const words = {};
        let better = 0;
        for (const s of inWindow) {
            words[s.word] = (words[s.word] || 0) + 1;
            if (s.word === 'BETTER') better += 1;
        }
        return {
            pass: p.pass,
            fromISO: i === 0 ? null : passes[i - 1].recordISO,
            toISO: p.recordISO,
            judged: inWindow.length,
            better,
            silent: inWindow.length === 0,
            flat: better === 0,
            words,
        };
    });

    const lastRecordMs = passes.length ? passes[passes.length - 1].recordMs : -Infinity;
    const unassigned = scored.filter((s) => Number.isFinite(s.ms) && s.ms > lastRecordMs);
    const orphaned = scored.filter((s) => !Number.isFinite(s.ms)).length;

    // Consecutive trailing flat windows — the "three in a row" of the rule.
    let flatPasses = 0;
    for (let i = windows.length - 1; i >= 0; i -= 1) {
        if (!windows[i].flat) break;
        flatPasses += 1;
    }
    const saturated = passes.length >= MIN_FLAT_PASSES && flatPasses >= MIN_FLAT_PASSES;

    // Last moved: the newest BETTER anywhere in the store (windows + in
    // flight), and per-quality last-moved stamps for the digest.
    const betters = scored.filter((s) => s.word === 'BETTER' && Number.isFinite(s.ms));
    betters.sort((a, b) => a.ms - b.ms);
    const last = betters[betters.length - 1] || null;
    const moved = {};
    for (const s of betters) moved[s.row.target || '?'] = isoOf(s.ms);

    return {
        root,
        passCount: passes.length,
        windows,
        skippedSnapshots: skipped,
        malformed,
        noRecord: scored.filter((s) => s.source === 'no-record').length,
        orphaned,
        unassigned: unassigned.length,
        unassignedBetter: unassigned.filter((s) => s.word === 'BETTER').length,
        flatPasses,
        saturated,
        lastMoved: last ? { target: last.row.target || '?', stamp: last.row.stamp, ms: last.ms, iso: isoOf(last.ms) } : null,
        moved,
        totalVerdicts: rows.length,
    };
}

// The one line the surfaces share: `director saturate`, `status`, the pulse's
// full sibling and `forge status`'s squad marker.
export function saturationLine(state) {
    if (!state) return null;
    const lm = state.lastMoved ? `lastMoved ${state.lastMoved.iso} (${state.lastMoved.target})` : 'never moved';
    const head = state.saturated ? 'SATURATED' : 'not-saturated';
    const flight = state.unassignedBetter ? ` +${state.unassignedBetter} BETTER in flight` : '';
    return `${head} flat ${state.flatPasses}/${MIN_FLAT_PASSES} passes ${state.passCount} — ${lm}${flight}`;
}
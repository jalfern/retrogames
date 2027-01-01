#!/usr/bin/env node
// DEPTH (#7501) — per-session prompt-depth measurement + the per-game report.
//
//   node scripts/depth.mjs --session ses_abc…        # one session's numbers
//   node scripts/depth.mjs --record --lane a --issue 7501 [--game "NAME"]
//                                                    # wrap line + append JSONL
//   node scripts/depth.mjs --report [--since 7d]     # per-game table (npm run depthreport)
//   node scripts/depth.mjs --since 7d                # raw per-session table
//
// Source of truth: the opencode store (~/.local/share/opencode/opencode.db,
// table session_v2 + session_message — the v1 `session` table is dead). Every
// assistant message carries the exact usage of its request:
// tokens.input + tokens.cache.read + tokens.cache.write = the prompt size of
// that request, so peak prompt per session = max over its assistant messages.
// Compactions are session_message rows with type='compaction'.
//
// Why not the lane taps (scripts/tap.mjs)? A tap copies one lane's stream but
// cannot attribute a request to a session, and it would have to start parsing
// bodies to learn anything; the store already persists exact per-request usage
// per session, on every machine opencode runs (the 3090 included). The issue
// only asked for bookkeeping; this is bookkeeping with a better source.
//
// The wrap line is the durable carrier (issue comment + STATE.md); the local
// JSONL (/tmp/forge/depth.jsonl, override with DEPTH_LOG) feeds --report on
// this machine. A week of lanes recording = a week of numbers (#7501 done-when).
//
// Read-only: the db is opened mode=ro and only SELECTs run — it is a live
// store with the opencode service holding it open. Needs the sqlite3 CLI;
// if it is missing the tool says so and exits 2 (wrap must not block on it).

import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { stampDone } from './lib/sessiondone.mjs';

// Lanes pipe every output (| head, outcap); a closed reader must not crash us.
process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); throw e; });

const DB = process.env.OPENCODE_DB || join(homedir(), '.local/share/opencode/opencode.db');
const LOG = process.env.DEPTH_LOG || '/tmp/forge/depth.jsonl';

function die(msg, code = 2) {
  process.stderr.write(`depth: ${msg}\n`);
  process.exit(code);
}

// The sqlite3 CLI runs every extra argument as SQL (no argv binding), so
// literals go into the statement. Numbers pass through; strings are quoted
// with '' doubling (ids come from env/argv, never from the db itself).
const lit = (v) => (typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

function q(sql) {
  let out;
  try {
    out = execFileSync('sqlite3', ['-json', `file:${DB}?mode=ro`, sql], {
      encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: 120000,
    });
  } catch (e) {
    const msg = String(e.message || e).split('\n')[0];
    if (/ENOENT|no such file|not found/i.test(msg) && /sqlite3/i.test(msg)) die('sqlite3 CLI not found — install it (brew/apt) or set OPENCODE_DB');
    if (/unable to open|not authorized/i.test(msg)) {
      // mode=ro can refuse a WAL store whose -shm this user cannot touch; the
      // plain path still reads (SELECTs only).
      out = execFileSync('sqlite3', ['-json', DB, sql], {
        encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: 120000,
      });
    } else die(`sqlite3 failed: ${msg}`);
  }
  if (!out.trim()) return [];
  return JSON.parse(out);
}

function sinceMs(spec) {
  const m = /^(\d+)(m|h|d)$/.exec(spec || '');
  if (!m) die(`bad --since "${spec}" (use e.g. 7d, 24h, 30m)`);
  const n = Number(m[1]);
  return Date.now() - n * (m[2] === 'm' ? 60e3 : m[2] === 'h' ? 3600e3 : 86400e3);
}

const fmt = (n) => (n == null ? '—' : n.toLocaleString('en-US'));

// Sessions active in the window (top-level only: subagent sessions are parts
// of a lane's session, not sessions of their own for depth purposes).
function sessionsSince(cutoff, onlyId) {
  const where = onlyId ? `s.id = ${lit(onlyId)}` : `s.parent_id IS NULL AND s.time_updated >= ${lit(cutoff)}`;
  return q(
    `SELECT s.id, s.title, s.directory, p.worktree, s.time_created AS tc, s.time_updated AS tu,
            s.tokens_input AS ti, s.tokens_output AS toutput, s.tokens_cache_read AS tcr
     FROM session_v2 s LEFT JOIN project p ON p.id = s.project_id
     WHERE ${where} ORDER BY s.time_updated DESC`,
  );
}

// Per session: peak prompt tokens, assistant-message count, compactions.
function depthFor(sessions) {
  const ids = new Set(sessions.map((s) => s.id));
  if (!ids.size) return new Map();
  const cutoff = Math.min(...sessions.map((s) => Number(s.tc)));
  const prompts = new Map();
  for (const r of q(
    `SELECT session_id AS sid,
            COALESCE(json_extract(data, '$.tokens.input'), 0) AS i,
            COALESCE(json_extract(data, '$.tokens.cache.read'), 0) AS r,
            COALESCE(json_extract(data, '$.tokens.cache.write'), 0) AS w
     FROM session_message WHERE type = 'assistant' AND time_created >= ${lit(cutoff)}`,
  )) {
    if (!ids.has(r.sid)) continue;
    const total = Number(r.i) + Number(r.r) + Number(r.w);
    const cur = prompts.get(r.sid);
    if (!cur || total > cur.peak) prompts.set(r.sid, { peak: total, messages: (cur ? cur.messages : 0) + 1 });
    else cur.messages += 1;
  }
  const comps = new Map();
  for (const r of q(
    `SELECT session_id AS sid, COUNT(*) AS c FROM session_message
     WHERE type = 'compaction' AND time_created >= ${lit(cutoff)} GROUP BY session_id`,
  )) comps.set(r.sid, Number(r.c));
  const out = new Map();
  for (const s of sessions) {
    const p = prompts.get(s.id);
    out.set(s.id, {
      peak: p ? p.peak : null,
      messages: p ? p.messages : 0,
      compactions: comps.get(s.id) || 0,
    });
  }
  return out;
}

function lineFor(s, d, lane, issue) {
  return `DEPTH: lane=${lane} work=#${issue} peak=${d.peak == null ? 'unknown' : d.peak} compactions=${d.compactions}`;
}

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const has = (name) => args.includes(`--${name}`);

if (!existsSync(DB)) die(`no opencode store at ${DB} (set OPENCODE_DB)`);

const mode = has('record') ? 'record' : has('report') ? 'report' : has('session') ? 'session' : has('since') ? 'table' : null;
if (!mode) {
  process.stdout.write('usage: depth.mjs --session ID | --record --lane L --issue N [--game G] | --report [--since 7d] | --since 7d\n');
  process.exit(0);
}

if (mode === 'session' || mode === 'record') {
  const id = opt('session') || process.env.OPENCODE_SESSION_ID;
  if (!id) die('no session id: pass --session or run inside an opencode session (OPENCODE_SESSION_ID)');
  const [s] = sessionsSince(0, id);
  if (!s) die(`session ${id} not in ${DB}`);
  const d = depthFor([s]).get(s.id);
  if (mode === 'session') {
    process.stdout.write(
      `session ${s.id} — ${s.title || '(untitled)'}\n` +
      `  directory: ${s.directory}\n` +
      `  assistant messages: ${d.messages}\n` +
      `  peak prompt: ${fmt(d.peak)} tokens (input + cache.read + cache.write of one request)\n` +
      `  compactions: ${d.compactions}\n` +
      `  session totals: input ${fmt(s.ti)} / output ${fmt(s.toutput)} / cache read ${fmt(s.tcr)}\n`,
    );
  } else {
    const lane = opt('lane');
    const issue = opt('issue');
    if (!lane || !issue) die('--record needs --lane <slot> and --issue <n>');
    const line = lineFor(s, d, lane, issue);
    const rec = {
      ts: new Date().toISOString(),
      lane,
      session: s.id,
      issue: Number(issue) || issue,
      game: opt('game') || null,
      peak: d.peak,
      compactions: d.compactions,
      messages: d.messages,
    };
    appendFileSync(LOG, `${JSON.stringify(rec)}\n`);
    // #13036: the wrap's depth step ran — stamp the lane's done-marker so the
    // warden's kick path reads the session's exit tail as a provable death
    // even when this is the only wrap tool that runs. Fail-open: a failed
    // stamp never blocks the wrap.
    stampDone(lane);
    process.stdout.write(`${line}\nrecorded to ${LOG}\n`);
  }
}

if (mode === 'table') {
  const cutoff = sinceMs(opt('since') || '7d');
  const sessions = sessionsSince(cutoff);
  const d = depthFor(sessions);
  process.stdout.write(`sessions active since ${new Date(cutoff).toISOString()} (top-level, all projects):\n`);
  for (const s of sessions) {
    const x = d.get(s.id);
    process.stdout.write(
      `  ${new Date(Number(s.tu)).toISOString().slice(0, 16)}  peak ${fmt(x.peak).padStart(9)}  ` +
      `comp ${String(x.compactions).padStart(2)}  msgs ${String(x.messages).padStart(4)}  ` +
      `${(s.worktree || s.directory || '?').split('/').pop()}  ${String(s.title || '').slice(0, 60)}\n`,
    );
  }
  if (!sessions.length) process.stdout.write('  (none)\n');
}

if (mode === 'report') {
  let lines = [];
  if (existsSync(LOG)) {
    lines = readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map((l) => {
      try { return JSON.parse(l); } catch { return null; }
    }).filter(Boolean);
  }
  const since = has('since') ? sinceMs(opt('since')) : 0;
  if (since) lines = lines.filter((l) => Date.parse(l.ts) >= since);
  if (!lines.length) {
    process.stdout.write(
      `no DEPTH lines recorded on this machine yet (${LOG}).\n` +
      'Lanes append one at wrap: node scripts/depth.mjs --record --lane <slot> --issue <n> [--game "NAME"] (#7501).\n',
    );
    process.exit(0);
  }
  const groups = new Map();
  for (const l of lines) {
    const key = l.game || `#${l.issue}`;
    const g = groups.get(key) || { n: 0, peaks: [], comps: 0 };
    g.n += 1;
    if (l.peak != null) g.peaks.push(l.peak);
    g.comps += l.compactions || 0;
    groups.set(key, g);
  }
  const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    const h = s.length >> 1;
    return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2);
  };
  process.stdout.write(`DEPTH report — ${lines.length} recorded session(s)${since ? ` since ${new Date(since).toISOString().slice(0, 10)}` : ''}:\n\n`);
  process.stdout.write('  game/issue'.padEnd(34) + 'sessions'.padStart(8) + 'peak med'.padStart(12) + 'peak max'.padStart(12) + 'comp/session'.padStart(14) + '\n');
  for (const [key, g] of [...groups].sort((a, b) => b[1].n - a[1].n)) {
    process.stdout.write(
      `  ${key.slice(0, 32).padEnd(32)}` +
      String(g.n).padStart(8) +
      fmt(median(g.peaks)).padStart(12) +
      fmt(g.peaks.length ? Math.max(...g.peaks) : null).padStart(12) +
      (g.comps / g.n).toFixed(1).padStart(14) + '\n',
    );
  }
  process.stdout.write('\n  peak = max prompt tokens of one request in the session; comp/session = compactions ÷ sessions.\n');
}
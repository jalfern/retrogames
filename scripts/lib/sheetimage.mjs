// SHEETIMAGE — the daily sheet's picture-host chain (#8295, #8868).
//
// The sheet's picture rides a host the issue comment can embed. `gh gist
// create` served this since #8295, but gh 2.107.0 refuses binary files
// client-side ("binary file not supported" — reproduced on two boxes, so
// not a mini-only regression), and from that gh on no sheet can carry its
// picture through a gist. The chain honors both facts:
//
//   1. gist first — unchanged on any gh that still accepts a binary;
//   2. forge-telemetry next — the repo's established binary host: the
//      Contents API takes base64 and the film strips already ride it
//      (#1132, scripts/lib/filmstrip.mjs's telemetryPath). A sheet's key
//      is `<slug>-<date>` under `sheets/`, so a rerun never overwrites an
//      earlier day's picture and two squads never collide;
//   3. give up — null. The sheet posts text-only: no picture may kill the
//      post (#8295).
//
// Both legs are injectable ({ gist, telemetry }) so scripts/directorcheck.mjs
// pins the chain offline with fakes — no network, no real gist, no repo
// write. The default legs are the real gh wiring; this module never writes
// to the filesystem (the read is the PNG the capture leg already made).

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { pushContents } from '../shiftreport.mjs';

const TELEMETRY_REPO = 'repos/jalfern/forge-telemetry';
const TELEMETRY_RAW = 'https://raw.githubusercontent.com/jalfern/forge-telemetry/main/';

// The forge-telemetry key + public raw URL for a sheet. The name carries
// the squad slug and the date; anything outside [A-Za-z0-9._-] folds to a
// dash, so a crafted name can never escape sheets/ (the same law
// telemetryPath honors for strips, #1132).
export function sheetTelemetryPath(name) {
    const safe = String(name || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!safe) return null;
    return { name: safe, path: `sheets/${safe}.png`, url: `${TELEMETRY_RAW}sheets/${safe}.png` };
}

// Leg 1: the gist. Returns the raw URL, or null when the answer is
// unreadable; a refusing gh (the binary case) throws — the chain treats a
// throw and a null the same: the gist leg produced nothing.
function gistHost(pngPath) {
    const url = execFileSync('gh', ['gist', 'create', '--public', pngPath], {
        encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    const m = String(url).match(/gist\.github\.com\/[^/]+\/([0-9a-fA-F]+)/);
    if (!m) return null;
    const info = JSON.parse(execFileSync('gh', ['api', `gists/${m[1]}`], {
        encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'],
    }) || 'null');
    const file = info && info.files ? Object.values(info.files)[0] : null;
    return file && file.raw_url ? file.raw_url : null;
}

// Leg 2: forge-telemetry via the Contents API — base64 content, the sha
// race retried by pushContents (#645). Throws when the host refuses.
function telemetryHost(t, pngPath) {
    const content = readFileSync(pngPath).toString('base64');
    pushContents({
        readSha: () => execFileSync('gh', ['api', `${TELEMETRY_REPO}/contents/${t.path}?ref=main`, '--jq', '.sha'], {
            encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'],
        }),
        put: (sha) => {
            const body = { message: `daily sheet ${t.name}`, content, branch: 'main' };
            const s = String(sha || '').trim();
            if (/^[0-9a-f]{40}$/.test(s)) body.sha = s;
            // no stdio override: fd 0 must stay 'pipe' or the `input` body
            // is dropped and gh answers "Body should be a JSON object".
            execFileSync('gh', ['api', '-X', 'PUT', `${TELEMETRY_REPO}/contents/${t.path}`, '--input', '-'], {
                input: JSON.stringify(body), timeout: 60000,
            });
        },
        warn: (msg) => console.warn(msg),
    });
}

// The chain: { url } when any leg hosts the PNG, null when all refuse —
// the caller degrades to the text sheet and says so in one line.
export function hostSheetImage(pngPath, name, hosts = {}) {
    const gist = hosts.gist || gistHost;
    const telemetry = hosts.telemetry || telemetryHost;
    try {
        const url = gist(pngPath);
        if (url) return { url };
    } catch { /* the gist refused the binary — the chain falls through */ }
    const t = sheetTelemetryPath(name);
    if (t) {
        try {
            telemetry(t, pngPath);
            return { url: t.url };
        } catch { /* forge-telemetry refused too — text-only it is */ }
    }
    return null;
}
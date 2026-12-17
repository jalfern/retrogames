#!/usr/bin/env node
// #8347 dead-port leak check: a failed judge/model call must never carry the
// provider API key into anything observable — the thrown error message, the
// returned error object, or the serialized verdict result.
//
// Run: npm run critickeycheck
// A fake key against a port nothing listens on: no network, no secrets, no
// model calls. The curl transport this replaced put `Authorization: Bearer
// <key>` in argv, so any exec failure leaked the key through the error's
// command line; fetch keeps the key in request headers, and this check pins
// that down.

import { resolveEndpoint, judgeCall } from './lib/critic.mjs'
import { scrub } from './lib/scrub.mjs'

const FAKE_KEY = 'sk-omlx-leakcheck-not-a-real-key-000'
const DEAD_URL = 'http://127.0.0.1:1'

process.env.CRITIC_URL = DEAD_URL
process.env.CRITIC_KEY = FAKE_KEY

const failures = []
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} — ${name}${detail ? ` (${detail})` : ''}`)
  if (!ok) failures.push(name)
}

// 1. resolveEndpoint with CRITIC_MODEL unset fetches $CRITIC_URL/models on
//    the dead port — the throw must name the failure, never the key.
delete process.env.CRITIC_MODEL
try {
  await resolveEndpoint('omlx')
  check('dead-port /models call fails', false, 'call unexpectedly succeeded')
} catch (e) {
  check('dead-port /models call fails', true)
  const msg = String(e.message)
  check('resolveEndpoint error carries no key', !msg.includes(FAKE_KEY) && !msg.includes('Bearer'), msg.slice(0, 80))
}

// 2. judgeCall against the dead port returns an error object (it never
//    throws) — the serialized result is what lands in verdict files.
process.env.CRITIC_MODEL = 'leakcheck-model'
const ep = await resolveEndpoint('omlx')
const res = await judgeCall({ ep, parts: [{ type: 'text', text: 'ping' }], timeoutS: 10 })
const serialized = JSON.stringify(res)
check('dead-port judgeCall returns an error', !!res.error)
check('judgeCall result carries no key', !serialized.includes(FAKE_KEY) && !serialized.includes('Bearer'), serialized.slice(0, 120))

// 3. The scrubber the verdict record runs through still catches a raw key.
check('scrub catches a raw key in text', !scrub(`leak ${FAKE_KEY} end`).includes(FAKE_KEY))

if (failures.length) {
  console.error(`critickeycheck: ${failures.length} failure(s) — the key can reach observable output`)
  process.exit(1)
}
console.log('critickeycheck: no key in errors or serialized results')
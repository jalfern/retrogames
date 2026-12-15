// feedback.js — the demo half of the in-game FEEDBACK button (#737).
//
// Same law as the game-side button (src/utils/feedback.js): a tap captures a
// note plus a canvas screenshot + route metadata and files it THROUGH the
// Cloudflare relay — the GitHub token stays server-side, a report without Jon's
// key lands behind needs-approval, and the button self-hides until the relay
// advertises /status.feedback, so a page deployed ahead of the relay shows no
// dead button. `?feedback=1` forces it on for local/QA testing (the relay is
// cross-origin, so file:// previews can never reach it).
//
// The demo twist (#737 spec): a demo report carries a DIAGNOSTICS block instead
// of the 30 s input ring — browser, GPU, settings, and the last ~10 s of REAL
// frame times with hitches — because "it stutters" from a demo is a performance
// complaint, not an input one. This replaces reading numbers off the screen
// (#702): the same panel that files the note also files the proof.
//
// Self-contained, like credits.js: no build step, one tag before </body>:
//   <script src="feedback.js"></script>
// The tag stacks in the bottom-right column ABOVE the credits tag (the caption
// reserve in credits.js keeps #hud out of that column at any height, #1078).
//
// The pure logic is exposed on window.__demoFeedback so the harness
// (scripts/feedbackcheck.mjs) drives it in plain Node; the DOM mounts only
// when a document exists.

(function () {
  'use strict'

  var RELAY = 'https://retrogames.jalfern.workers.dev'
  var JONKEY_PARAM = 'jonkey'
  var JONKEY_STORE = 'rg.jonkey' // same origin as the game side: one key, both surfaces
  var FRAME_WINDOW_MS = 10_000   // "~10 s of real frame times" (#737)
  var HITCH_MS = 33.4            // one frame below 30 fps = a hitch
  var DIAG_MAX_BYTES = 8000      // the relay's FB_MAX_DIAG — never exceed it

  // ── pure logic (harness-visible via window.__demoFeedback) ──────────────────

  // Ring of REAL frame deltas from the page's rAF clock, trimmed to the last
  // `windowMs`. A delta is the gap between consecutive presentation frames, so
  // a hitch is one large sample — exactly what "stutters" means on a demo.
  function makeFrameRing(windowMs) {
    var w = windowMs || FRAME_WINDOW_MS
    var buf = []
    return {
      push: function (at, ms) {
        if (!(at >= 0)) return
        buf.push({ at: at, ms: ms })
        var cutoff = at - w
        while (buf.length && buf[0].at < cutoff) buf.shift()
      },
      size: function () { return buf.length },
      summary: function (at) {
        var n = buf.length
        if (!n) return { n: 0, spanMs: 0, avgMs: 0, maxMs: 0, hitches: [] }
        var sum = 0, max = 0, hitches = []
        for (var i = 0; i < n; i++) {
          var f = buf[i]
          sum += f.ms
          if (f.ms > max) max = f.ms
          if (f.ms >= HITCH_MS) hitches.push({ t: Math.round(f.at), ms: Math.round(f.ms) })
        }
        return {
          n: n,
          spanMs: Math.round(at - buf[0].at),
          avgMs: Math.round((sum / n) * 100) / 100,
          maxMs: Math.round(max),
          hitches: hitches,
        }
      },
    }
  }

  // The GPU string QA reads off the screen today — from the page itself.
  function gpuInfo(win) {
    try {
      var doc = win && win.document
      if (!doc || !doc.createElement) return 'n/a'
      var c = doc.createElement('canvas')
      var gl = null
      try { gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl') } catch { /* no GL */ }
      if (!gl) return 'n/a'
      var ext = null
      try { ext = gl.getExtension('WEBGL_debug_renderer_info') } catch { /* fine */ }
      var s = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      return String(s || 'n/a').slice(0, 200)
    } catch { return 'n/a' }
  }

  function demoNameFrom(route) {
    var parts = String(route || '').split('/').filter(Boolean)
    var last = parts[parts.length - 1] || ''
    return last.replace(/\.html?$/i, '') || 'unknown'
  }

  function bLen(s) {
    try { return new TextEncoder().encode(s).length } catch { return s.length }
  }

  // The #737 diagnostics block: browser, GPU, settings, and the last ~10 s of
  // real frame times with hitches. `window.DEMO_DIAG` (object or zero-arg
  // function) lets a demo append its own settings without touching this file.
  // Always stays under the relay's diag cap: hitch detail is thinned first,
  // dropped (count kept) last.
  function buildDiag(opts) {
    opts = opts || {}
    var win = opts.win != null ? opts.win : (typeof window !== 'undefined' ? window : null)
    var route = opts.route || (win && win.location && win.location.pathname) || ''
    var frames = opts.frames || { n: 0, spanMs: 0, avgMs: 0, maxMs: 0, hitches: [] }
    var extra = null
    try {
      var hook = win && win.DEMO_DIAG
      if (typeof hook === 'function') extra = hook()
      else if (hook && typeof hook === 'object') extra = hook
    } catch { extra = null }
    if (extra && typeof extra !== 'object') extra = null
    var cfg = (win && win.DEMO_CREDITS) || null
    var settings = { demo: demoNameFrom(route) }
    if (cfg) { settings.accent = cfg.accent; settings.shipped = cfg.shipped }
    settings.dpr = (win && win.devicePixelRatio != null) ? win.devicePixelRatio : null
    settings.viewport = (win && win.innerWidth) ? (win.innerWidth + 'x' + (win.innerHeight || 0)) : null
    if (extra) {
      var k
      for (k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) settings[k] = extra[k] }
    }
    var diag = {
      browser: {
        ua: String((win && win.navigator && win.navigator.userAgent) || 'n/a').slice(0, 200),
        deviceMemory: (win && win.navigator && win.navigator.deviceMemory != null) ? win.navigator.deviceMemory : null,
        cores: (win && win.navigator && win.navigator.hardwareConcurrency != null) ? win.navigator.hardwareConcurrency : null,
      },
      gpu: gpuInfo(win),
      settings: settings,
      frames: {
        n: frames.n, spanMs: frames.spanMs, avgMs: frames.avgMs, maxMs: frames.maxMs,
        hitches: frames.hitches.slice(),
      },
    }
    var bytes = bLen(JSON.stringify(diag))
    while (bytes > DIAG_MAX_BYTES && diag.frames.hitches.length > 1) {
      diag.frames.hitches = diag.frames.hitches.filter(function (h, i) { return i % 2 === 0 })
      bytes = bLen(JSON.stringify(diag))
    }
    if (bytes > DIAG_MAX_BYTES && diag.frames.hitches.length) {
      diag.frames = {
        n: frames.n, spanMs: frames.spanMs, avgMs: frames.avgMs, maxMs: frames.maxMs,
        hitches: [], hitchesDropped: frames.hitches.length,
      }
    }
    return diag
  }

  // Assemble a validated-shape demo report. The relay accepts it as-is: note +
  // gameId + route + build + diag (+ screenshot when a canvas will render one).
  function captureDemoFeedback(opts) {
    opts = opts || {}
    var win = opts.win != null ? opts.win : (typeof window !== 'undefined' ? window : null)
    var route = opts.route || (win && win.location && win.location.pathname) || ''
    var payload = {
      note: String(opts.note == null ? '' : opts.note),
      gameId: demoNameFrom(route),
      build: 'static',
      route: route,
      ts: opts.ts != null ? opts.ts : Date.now(),
    }
    if (win && win.navigator && win.navigator.userAgent) payload.ua = String(win.navigator.userAgent).slice(0, 200)
    if (opts.screenshot) payload.screenshot = opts.screenshot
    payload.diag = buildDiag({ win: win, route: route, frames: opts.frames || null })
    return payload
  }

  // #7491: the live worker bills a Worker + Durable Object request per probe,
  // so a test browser must never send one. A demo only probes where the reply is
  // read by someone who wants it: a jalfern.com origin (the worker's CORS
  // allowlist — where real visitors are), or an explicit QA opt-in (?feedback=1
  // above; ?relay= relocates to a stub). Checks inject fetchImpl and stand the
  // gate down. Everything else reads "no" without touching the network.
  var RELAY_ORIGINS = ['https://jalfern.com', 'https://www.jalfern.com', 'https://retrogames.jalfern.workers.dev']
  function probeAllowed(win, fetchImpl) {
    if (fetchImpl) return true                        // a check owns the network
    if (!win || !win.location) return true            // no location (Node / bare fake DOM): stand down
    var search = win.location.search || ''
    if (/[?&](relay|store)=/.test(search)) return true
    var origin = win.location.origin
    if (typeof origin !== 'string') return true       // fake DOM without origin: stand down
    for (var i = 0; i < RELAY_ORIGINS.length; i++) if (RELAY_ORIGINS[i] === origin) return true
    return false
  }

  // Does the relay currently accept feedback reports? `?feedback=1` forces true
  // (file:// and local QA); otherwise the probe must see feedback:true.
  function probe(opts) {
    opts = opts || {}
    var win = opts.win != null ? opts.win : (typeof window !== 'undefined' ? window : null)
    if (win && win.location && /[?&]feedback=1/.test(win.location.search || '')) return Promise.resolve(true)
    if (!probeAllowed(win, opts.fetchImpl)) return Promise.resolve(false)
    var doFetch = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null)
    if (!doFetch) return Promise.resolve(false)
    return doFetch((opts.base || RELAY) + '/status')
      .then(function (res) { return res.json().catch(function () { return {} }) })
      .then(function (j) { return !!(j && j.feedback) })
      .catch(function () { return false })
  }

  // File via the relay. Never throws: a failed submit must not break the demo.
  function submit(payload, opts) {
    opts = opts || {}
    var doFetch = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null)
    if (!doFetch) return Promise.resolve({ ok: false, err: 'no fetch' })
    var body = {}
    var k
    for (k in payload) { if (Object.prototype.hasOwnProperty.call(payload, k)) body[k] = payload[k] }
    var key = readJonKey(opts.storage)
    if (key) body.key = key
    return doFetch((opts.base || RELAY) + '/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
      .then(function (res) {
        return res.json().catch(function () { return {} }).then(function (j) {
          return {
            ok: !!(j && j.ok),
            issue: (j && j.issue) || null,
            err: (j && j.err) || (res.ok ? null : 'http ' + res.status),
          }
        })
      })
      .catch(function (e) { return { ok: false, err: String((e && e.message) || e) } })
  }

  // Jon's key (#886) — same store as the game side (one origin), so a key saved
  // on a game page rides demo reports too, and the one-time link works here.
  function storeJonKey(search, storage) {
    var m = new RegExp('[?&]' + JONKEY_PARAM + '=([^&#]+)').exec(search || '')
    if (!m || !storage) return null
    var key = m[1]
    try { key = decodeURIComponent(key) } catch { /* raw value */ }
    if (!key) return null
    try { storage.setItem(JONKEY_STORE, key) } catch { /* private mode */ }
    return key
  }
  function readJonKey(storage) {
    if (!storage) return null
    try { return storage.getItem(JONKEY_STORE) } catch { return null }
  }
  function saveJonKey(value, storage) {
    var key = String(value == null ? '' : value).trim()
    if (!key || !storage) return null
    try { storage.setItem(JONKEY_STORE, key) } catch { /* private mode */ }
    return key
  }

  // Dictation glue (#737 "type OR dictate") — twin of appendPhrase in
  // src/utils/feedback.js: final transcripts append with exactly one space,
  // blank phrases change nothing, overflow keeps the existing note intact.
  function appendPhrase(note, phrase, maxLen) {
    var ml = maxLen == null ? 2000 : maxLen
    var clean = String(phrase == null ? '' : phrase).replace(/\s+/g, ' ').trim()
    var base = String(note == null ? '' : note)
    if (!clean) return base
    var joined = base && !/\s$/.test(base) ? base + ' ' + clean : base + clean
    if (joined.length > ml) return base.length <= ml ? base : base.slice(0, ml)
    return joined
  }

  // Dictation twin of speechListen.js (#737 "type OR dictate"): en-US
  // continuous recognition on an injected window — interim words stream to
  // onHeard for the live status line, final transcripts to onText, hard
  // failures (permission/capture) disarm and report; Chrome ends recognition
  // on silence, so while armed the ring rearms. Node-buildable so the harness
  // drives it with a fake recognizer; the DOM section binds it to the panel.
  function makeDictation(win) {
    var armed = false, rec = null, timer = 0, cb = {}
    function supported() { return !!(win && (win.SpeechRecognition || win.webkitSpeechRecognition)) }
    function startOne() {
      if (!armed) return
      var SRx = win.SpeechRecognition || win.webkitSpeechRecognition
      try { rec = new SRx() } catch { armed = false; if (cb.done) cb.done('init-failed'); return }
      rec.lang = 'en-US'
      rec.continuous = true
      rec.interimResults = true
      rec.maxAlternatives = 1
      rec.onresult = function (ev) {
        if (!armed) return
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var res = ev.results[i]
          if (res.isFinal) {
            var t = String(res.transcript || '').trim()
            if (t && cb.onText) cb.onText(t)
          } else if (cb.onHeard) {
            var p = String((res[0] && res[0].transcript) || '').trim()
            if (p) cb.onHeard(p)
          }
        }
      }
      rec.onerror = function (ev) {
        var code = (ev && ev.error) || 'error'
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
          armed = false
          if (cb.done) cb.done(code)
        }
      }
      rec.onend = function () {
        rec = null
        if (!armed) return
        clearTimeout(timer)
        timer = setTimeout(startOne, 150)
      }
      try { rec.start() } catch { /* already starting — onend rearms */ }
    }
    return {
      supported: supported,
      start: function (opts) {
        if (!supported() || armed) return false
        cb = opts || {}
        armed = true
        startOne()
        return true
      },
      stop: function () {
        armed = false
        clearTimeout(timer)
        if (rec) { rec.onend = null; try { rec.stop() } catch { /* gone */ } rec = null }
      },
      active: function () { return armed },
    }
  }

  // ── #3407: NOTHING VANISHES (twin of src/utils/feedback.js) ────────────────
  // A failed demo report used to live only in the textarea — close the card,
  // navigate, or reload and it was gone. Kept reports ride localStorage and are
  // retried until the relay takes them; the draft survives closing the card.
  var OUTBOX_STORE = 'rg.feedback.outbox' // same store as the game side (one origin)
  var DRAFT_STORE = 'rg.feedback.draft'
  var OUTBOX_MAX = 5
  var RETRY_BASE_MS = 10000
  var RETRY_MAX_MS = 300000

  function storeGet(storage, key) {
    if (!storage) return null
    try { return storage.getItem(key) } catch { return null }
  }
  function storeSet(storage, key, value) {
    if (!storage) return false
    try { storage.setItem(key, value); return true } catch { return false } // quota / private mode
  }
  function storeDel(storage, key) {
    if (!storage) return
    try { storage.removeItem(key) } catch { /* nothing to remove */ }
  }

  // The heavy part of a demo payload is the screenshot; the NOTE is the report.
  function slimForStore(payload) {
    if (!payload || typeof payload !== 'object') return {}
    var rest = {}
    for (var k in payload) {
      if (Object.prototype.hasOwnProperty.call(payload, k) && k !== 'screenshot' && k !== 'input') rest[k] = payload[k]
    }
    return rest
  }

  function loadOutbox(storage) {
    var raw = storeGet(storage, OUTBOX_STORE)
    if (!raw) return []
    try {
      var a = JSON.parse(raw)
      if (!Array.isArray(a)) return []
      return a.filter(function (e) { return e && e.id && e.payload })
    } catch { return [] } // corrupt → start clean, never throw
  }

  function persistOutbox(list, storage) {
    if (!storage) return false
    if (storeSet(storage, OUTBOX_STORE, JSON.stringify(list))) return true
    var slim = list.map(function (e) {
      return { id: e.id, ts: e.ts, attempts: e.attempts | 0, payload: slimForStore(e.payload) }
    })
    if (storeSet(storage, OUTBOX_STORE, JSON.stringify(slim))) return true
    for (var n = 0; n < slim.length; n++) {
      var notesOnly = slim.slice(n).map(function (e) {
        return { id: e.id, ts: e.ts, attempts: e.attempts | 0, payload: { note: String(e.payload.note || ''), gameId: e.payload.gameId || 'unknown', route: e.payload.route || '', ts: e.ts } }
      })
      if (storeSet(storage, OUTBOX_STORE, JSON.stringify(notesOnly))) return true
    }
    return false
  }

  function outboxAdd(payload, storage) {
    if (!storage || !payload || typeof payload !== 'object') return null
    if (!String(payload.note == null ? '' : payload.note).trim()) return null
    var ts = isFinite(payload.ts) ? payload.ts : Date.now()
    var id = ts + '-' + Math.random().toString(36).slice(2, 8)
    var list = loadOutbox(storage)
    list.push({ id: id, ts: ts, attempts: 0, payload: payload })
    while (list.length > OUTBOX_MAX) list.shift()
    return persistOutbox(list, storage) ? id : null // storage refused everything → honest null
  }

  function outboxRemove(id, storage) {
    var list = loadOutbox(storage)
    var next = list.filter(function (e) { return e.id !== id })
    if (next.length !== list.length) persistOutbox(next, storage)
    return next.length
  }

  function outboxPending(storage) { return loadOutbox(storage).length }

  function bumpAttempt(id, storage) {
    var list = loadOutbox(storage)
    var attempts = 1
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { list[i].attempts = (list[i].attempts | 0) + 1; attempts = list[i].attempts }
    persistOutbox(list, storage)
    return attempts
  }

  function retryDelayMs(attempt) {
    return Math.min(RETRY_BASE_MS * Math.pow(2, Math.max(0, attempt | 0)), RETRY_MAX_MS)
  }

  // Try every kept report once; successes leave the outbox, failures stay.
  function flushOutbox(opts) {
    opts = opts || {}
    var storage = opts.storage != null ? opts.storage : (typeof window !== 'undefined' ? window.localStorage : null)
    var list = loadOutbox(storage)
    var sent = [], failed = [], maxAttempts = 0
    var chain = Promise.resolve()
    list.forEach(function (e) {
      chain = chain.then(function () {
        return submit(e.payload, { base: opts.base, fetchImpl: opts.fetchImpl, storage: storage }).then(function (res) {
          if (res.ok) {
            outboxRemove(e.id, storage)
            sent.push({ id: e.id, issue: res.issue || null, note: String((e.payload && e.payload.note) || '') })
          } else {
            var a = bumpAttempt(e.id, storage)
            if (a > maxAttempts) maxAttempts = a
            failed.push({ id: e.id, err: res.err || 'send failed' })
          }
        })
      })
    })
    return chain.then(function () {
      return { sent: sent, failed: failed, pending: loadOutbox(storage).length, maxAttempts: maxAttempts }
    })
  }

  function saveDraft(text, storage) {
    var t = String(text == null ? '' : text)
    if (!storage) return false
    if (!t.trim()) { storeDel(storage, DRAFT_STORE); return true }
    return storeSet(storage, DRAFT_STORE, t.slice(0, 2000))
  }
  function loadDraft(storage) {
    var v = storeGet(storage, DRAFT_STORE)
    return v == null ? '' : String(v)
  }
  function clearDraft(storage) { storeDel(storage, DRAFT_STORE) }

  var api = {
    makeFrameRing: makeFrameRing,
    gpuInfo: gpuInfo,
    demoNameFrom: demoNameFrom,
    buildDiag: buildDiag,
    captureDemoFeedback: captureDemoFeedback,
    probe: probe,
    submit: submit,
    appendPhrase: appendPhrase,
    makeDictation: makeDictation,
    storeJonKey: storeJonKey,
    readJonKey: readJonKey,
    saveJonKey: saveJonKey,
    outboxAdd: outboxAdd,
    outboxRemove: outboxRemove,
    outboxPending: outboxPending,
    loadOutbox: loadOutbox,
    slimForStore: slimForStore,
    flushOutbox: flushOutbox,
    retryDelayMs: retryDelayMs,
    saveDraft: saveDraft,
    loadDraft: loadDraft,
    clearDraft: clearDraft,
    RELAY: RELAY,
    JONKEY_STORE: JONKEY_STORE,
    OUTBOX_STORE: OUTBOX_STORE,
    DRAFT_STORE: DRAFT_STORE,
    OUTBOX_MAX: OUTBOX_MAX,
    HITCH_MS: HITCH_MS,
    FRAME_WINDOW_MS: FRAME_WINDOW_MS,
    DIAG_MAX_BYTES: DIAG_MAX_BYTES,
  }
  if (typeof window !== 'undefined') window.__demoFeedback = api

  // ── DOM ─────────────────────────────────────────────────────────────────────

  if (typeof window === 'undefined' || typeof document === 'undefined') return
  var win = window
  var doc = document

  try {
    if (storeJonKey(win.location.search, win.localStorage) != null) {
      var cleaned = (win.location.search || '')
        .replace(new RegExp('([?&])' + JONKEY_PARAM + '=[^&#]*', 'g'), '$1')
        .replace(/([?&])$/, '')
        .replace('?&', '?')
      win.history.replaceState({}, '', win.location.pathname + cleaned + (win.location.hash || ''))
    }
  } catch { /* storage blocked */ }

  // The real frame-time ring: one sample per presentation frame from page load.
  var ring = makeFrameRing()
  var lastT = null
  function loop(t) {
    if (lastT != null && t - lastT > 0) ring.push(t, t - lastT)
    lastT = t
    win.requestAnimationFrame(loop)
  }
  if (typeof win.requestAnimationFrame === 'function') win.requestAnimationFrame(loop)

  function captureShot() {
    var cs = doc.querySelectorAll('canvas')
    for (var i = cs.length - 1; i >= 0; i--) {
      var c = cs[i]
      if (!c.width || !c.height) continue
      try {
        var url = c.toDataURL('image/png')
        if (url && url.length > 64) return url
      } catch { /* tainted / WebGL: fall through */ }
    }
    return null
  }

  // Dictation bound to the real page window; the panel button toggles it.
  var dictation = makeDictation(win)

  function stopDictation() {
    dictation.stop()
    if (micBtnEl) micBtnEl.textContent = 'DICTATE'
    if (heardEl) heardEl.textContent = ''
  }

  function toggleDictation() {
    if (dictation.active()) { stopDictation(); return }
    var ok = dictation.start({
      onText: function (t) { if (noteEl) noteEl.value = appendPhrase(noteEl.value, t) },
      onHeard: function (p) { if (heardEl) heardEl.textContent = 'listening\u2026 ' + p },
      done: function (why) {
        if (micBtnEl) micBtnEl.textContent = 'DICTATE'
        if (heardEl) {
          heardEl.textContent = why
            ? (why === 'not-allowed' || why === 'service-not-allowed' || why === 'audio-capture'
              ? 'mic blocked \u2014 type instead'
              : 'mic stopped (' + why + ')')
            : ''
        }
      },
    })
    if (!ok) { if (heardEl) heardEl.textContent = 'no mic on this browser'; return }
    if (micBtnEl) micBtnEl.textContent = '\u25a0 STOP'
    if (heardEl) heardEl.textContent = 'listening\u2026'
  }

  var statusEl, noteEl, toastEl, keyInputEl, micBtnEl, heardEl
  var retryTimer = 0
  var attemptN = 0
  function setStatus(t) { if (statusEl) statusEl.textContent = t }
  function showToast(t) {
    if (!toastEl) return
    toastEl.textContent = t
    toastEl.classList.add('on')
    setTimeout(function () {
      if (toastEl) { toastEl.textContent = ''; toastEl.classList.remove('on') }
    }, 2600)
  }

  // #3407: kept reports ride until they go through — first flush at mount (an
  // offline night's report rides the next visit), then backoff 10 s → 300 s.
  function deliver() {
    clearTimeout(retryTimer)
    if (!outboxPending(win.localStorage)) { attemptN = 0; return }
    flushOutbox({ storage: win.localStorage }).then(function (res) {
      if (res.sent.length) {
        // the delivered report is no longer a draft — only its own text is cleared
        if (loadDraft(win.localStorage) === res.sent[0].note) clearDraft(win.localStorage)
        showToast('kept report delivered #' + String(res.sent[0].issue || '?').split('/').pop())
      }
      if (res.pending) {
        if (res.maxAttempts > attemptN) attemptN = res.maxAttempts
        retryTimer = setTimeout(deliver, retryDelayMs(attemptN))
      } else {
        attemptN = 0
      }
    })
  }

  function closePanel() {
    var card = doc.getElementById('dfeedback-card')
    if (card) card.classList.remove('open')
    setStatus('')
    stopDictation()
  }

  function send() {
    var note = noteEl ? noteEl.value : ''
    if (!note.trim()) { setStatus('nothing to send — type or dictate first'); return }
    setStatus('sending…')
    var payload = captureDemoFeedback({
      note: note,
      route: win.location.pathname,
      frames: ring.summary(performance.now()),
      screenshot: captureShot(),
      win: win,
    })
    submit(payload, { storage: win.localStorage }).then(function (res) {
      if (res.ok) {
        var n = String(res.issue || '').split('/').pop()
        noteEl.value = ''
        clearDraft(win.localStorage)
        closePanel()
        showToast('sent #' + n)
      } else {
        // Kept on the device and retried until the relay accepts it — never lost.
        outboxAdd(payload, win.localStorage)
        attemptN = 0
        clearTimeout(retryTimer)
        retryTimer = setTimeout(deliver, retryDelayMs(0))
        setStatus('failed: ' + res.err + ' — kept on device, retrying')
      }
    })
  }

  function saveKey() {
    var v = keyInputEl ? keyInputEl.value : ''
    if (saveJonKey(v, win.localStorage)) {
      if (keyInputEl) keyInputEl.value = ''
      var row = doc.getElementById('dfeedback-keyrow')
      if (row) {
        row.innerHTML = ''
        var s = doc.createElement('span')
        s.className = 'dfeedback-keystored'
        s.textContent = 'Jon key saved on this device'
        row.appendChild(s)
      }
    }
  }

  function mount() {
    var s = doc.createElement('style')
    s.textContent =
      '#dfeedback-tag{position:fixed;right:max(12px,env(safe-area-inset-right));' +
      'bottom:calc(max(12px,env(safe-area-inset-bottom)) + 40px);z-index:7;pointer-events:auto;' +
      'display:inline-flex;align-items:center;box-sizing:border-box;min-height:32px;' +
      'font:9px/1 ui-monospace,Menlo,monospace;letter-spacing:.28em;text-transform:uppercase;' +
      'color:rgba(255,255,255,.55);background:rgba(6,8,14,.55);border:1px solid rgba(255,255,255,.16);' +
      'border-radius:999px;padding:7px 11px;cursor:pointer;backdrop-filter:blur(4px);' +
      '-webkit-backdrop-filter:blur(4px);transition:color .25s,border-color .25s;}' +
      '#dfeedback-tag:hover{color:#fff;border-color:var(--credits-accent,#fff);}' +
      '#dfeedback-toast{position:fixed;right:max(12px,env(safe-area-inset-right));' +
      'bottom:calc(max(12px,env(safe-area-inset-bottom)) + 80px);z-index:75;' +
      'font:9px/1 ui-monospace,Menlo,monospace;letter-spacing:.28em;text-transform:uppercase;' +
      'color:rgba(255,255,255,.85);background:rgba(6,8,14,.75);border:1px solid rgba(255,255,255,.2);' +
      'border-radius:999px;padding:8px 12px;pointer-events:none;opacity:0;transition:opacity .3s;}' +
      '#dfeedback-toast.on{opacity:1;}' +
      '#dfeedback-card{position:fixed;inset:0;z-index:8;display:none;place-items:center;' +
      'padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) ' +
      'max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));' +
      'background:rgba(3,4,8,.62);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);}' +
      '#dfeedback-card.open{display:grid;animation:cc-fade .22s ease-out;}' +
      '@media (prefers-reduced-motion:reduce){#dfeedback-card.open{animation:none}}' +
      '.dfeedback-box{max-width:min(88vw,430px);max-height:100%;overflow:auto;' +
      'background:#0b0d13;border:1px solid var(--credits-accent,#666);border-radius:10px;' +
      'padding:22px 24px;font:11px/1.8 ui-monospace,Menlo,monospace;letter-spacing:.12em;' +
      'color:#d7dbe4;text-transform:uppercase;cursor:default;}' +
      '.dfeedback-k{color:#6b7280;}' +
      '.dfeedback-note{width:100%;box-sizing:border-box;margin-top:10px;resize:none;' +
      'background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.18);border-radius:6px;' +
      'padding:8px;font:11px/1.6 ui-monospace,Menlo,monospace;color:#eef1f7;text-transform:none;' +
      'letter-spacing:.02em;outline:none;}' +
      '.dfeedback-row{display:flex;gap:8px;margin-top:10px;align-items:center;}' +
      '.dfeedback-key{flex:1;min-width:0;background:rgba(255,255,255,.05);' +
      'border:1px solid rgba(255,255,255,.18);border-radius:6px;padding:6px 8px;' +
      'font:10px ui-monospace,Menlo,monospace;color:#eef1f7;outline:none;}' +
      '.dfeedback-keystored{font-size:9px;letter-spacing:.2em;color:rgba(215,219,228,.7);}' +
      '.dfeedback-btn{font-size:9px;letter-spacing:.3em;color:#d7dbe4;background:transparent;' +
      'border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:6px 12px;cursor:pointer;}' +
      '.dfeedback-btn:hover{color:#fff;border-color:#fff;}' +
      '.dfeedback-btn:disabled{opacity:.4;cursor:default;}' +
      '.dfeedback-status{margin-top:8px;font-size:9px;letter-spacing:.2em;color:rgba(215,219,228,.7);text-transform:none;}'
    doc.head.appendChild(s)

    var tag = doc.createElement('button')
    tag.id = 'dfeedback-tag'
    tag.setAttribute('aria-label', 'Feedback about this demo')
    tag.setAttribute('data-feedback', 'open')
    tag.textContent = 'FEEDBACK ▸'

    var box = doc.createElement('div')
    box.className = 'dfeedback-box'
    box.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
      '<span style="font-size:13px;font-weight:800;letter-spacing:.3em;color:#fff;">FEEDBACK</span>' +
      '<button class="dfeedback-btn" data-feedback="close" aria-label="Close feedback">CLOSE</button></div>' +
      '<p style="margin:10px 0 0;"><span class="dfeedback-k">What happened? </span>' +
      'The last ~10 s of frame times + GPU/browser come along automatically.</p>' +
      '<textarea class="dfeedback-note" data-feedback="note" rows="4" maxlength="2000" ' +
      'placeholder="e.g. stutters after the third wave, black flash on resize…"></textarea>' +
      '<div class="dfeedback-row" id="dfeedback-keyrow"></div>' +
      '<div class="dfeedback-row">' +
      '<button class="dfeedback-btn" data-feedback="send">SEND</button>' +
      (dictation.supported() ? '<button class="dfeedback-btn" data-feedback="mic" aria-label="Dictate a note">DICTATE</button>' : '') +
      '<span class="dfeedback-status" data-feedback="status"></span></div>' +
      '<div class="dfeedback-status" data-feedback="heard"></div>'

    var card = doc.createElement('div')
    card.id = 'dfeedback-card'
    card.appendChild(box)

    toastEl = doc.createElement('div')
    toastEl.id = 'dfeedback-toast'
    toastEl.setAttribute('data-feedback', 'toast')

    noteEl = box.querySelector('[data-feedback="note"]')
    statusEl = box.querySelector('[data-feedback="status"]')
    heardEl = box.querySelector('[data-feedback="heard"]')
    micBtnEl = box.querySelector('[data-feedback="mic"]')
    var sendBtn = box.querySelector('[data-feedback="send"]')

    var hasKey = false
    try { hasKey = !!readJonKey(win.localStorage) } catch { /* fine */ }
    if (!hasKey) {
      var row = box.querySelector('#dfeedback-keyrow')
      var ki = doc.createElement('input')
      ki.className = 'dfeedback-key'
      ki.type = 'password'
      ki.placeholder = 'Jon key (optional)'
      ki.setAttribute('data-feedback', 'keyinput')
      keyInputEl = ki
      var kb = doc.createElement('button')
      kb.className = 'dfeedback-btn'
      kb.setAttribute('data-feedback', 'keysave')
      kb.textContent = 'SAVE KEY'
      row.appendChild(ki)
      row.appendChild(kb)
    }

    tag.addEventListener('pointerdown', function (e) { e.stopPropagation() })
    tag.addEventListener('click', function (e) { e.stopPropagation(); card.classList.add('open') })
    card.addEventListener('pointerdown', function (e) { e.stopPropagation() })
    card.querySelector('[data-feedback="close"]').addEventListener('click', function (e) { e.stopPropagation(); closePanel() })
    // close only on the backdrop itself: a tap on the note box (or any child)
    // bubbles here and used to close the panel before a word was typed (#1452)
    card.addEventListener('click', function (e) { if (e.target === card) closePanel() })
    sendBtn.addEventListener('click', function (e) { e.stopPropagation(); send() })
    if (micBtnEl) micBtnEl.addEventListener('click', function (e) { e.stopPropagation(); toggleDictation() })
    box.querySelector('#dfeedback-keyrow').addEventListener('click', function (e) { e.stopPropagation() })
    var kb2 = box.querySelector('[data-feedback="keysave"]')
    if (kb2) kb2.addEventListener('click', function (e) { e.stopPropagation(); saveKey() })
    // typing in the panel must not steer the demo: the demos listen on
    // window/document in the bubble phase, so a capture-phase shield keeps
    // keystrokes out of the game while the browser default still writes them.
    var shield = function (e) {
      // synthetic events dispatched on window (the '?' pause dialect) have window
      // as their target — card.contains() on them throws; they are not ours.
      if (!e.target || e.target === win) return
      if (card.classList.contains('open') && card.contains(e.target)) {
        if (e.key === 'Escape') closePanel()
        e.stopPropagation()
      }
    }
    doc.addEventListener('keydown', shield, true)
    doc.addEventListener('keyup', shield, true)
    noteEl && noteEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send() }
    })

    // #3407: the draft of an unfinished report survives closing the card, and
    // every insertion path (typing, dictation without keypresses, paste) keeps
    // it fresh — a complaint made on this device is never silently lost.
    var draft = loadDraft(win.localStorage)
    if (draft && noteEl && !noteEl.value) noteEl.value = draft
    if (noteEl) {
      var saveNote = function () { saveDraft(noteEl.value, win.localStorage) }
      noteEl.addEventListener('input', saveNote)
      noteEl.addEventListener('compositionend', saveNote)
    }

    doc.body.appendChild(tag)
    doc.body.appendChild(card)
    doc.body.appendChild(toastEl)
    // keep the toast element referenced for textContent + class
    toastEl = doc.getElementById('dfeedback-toast')
    // Harness handles (#3407): feedbackcheck drives the REAL card in a fake DOM
    // (dictate → send → refused → kept), so the check grades the shipping code
    // path, not a re-implementation of it.
    api._noteEl = noteEl
    api._statusEl = statusEl
    api._toastEl = toastEl
    api._send = send
    api._close = closePanel
    // reports kept from an earlier visit deliver themselves as soon as we are up
    if (outboxPending(win.localStorage)) deliver()
  }

  probe({ win: win }).then(function (on) {
    if (!on) return
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount)
    else mount()
  })
})()

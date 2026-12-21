// Arcade OS • Neon (Round 1 Prototype)
// Visual & interaction alternatives around the fixed Sunset Run course (run.js).
(function () {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const PRESETS = {
    stick:  { id: 'stick',  short: 'STICK',  name: 'Floating Stick', runMode: 'flow'  },
    ribbon: { id: 'ribbon', short: 'RIBBON', name: 'Steer Ribbon',   runMode: 'flow'  },
    dpad:   { id: 'dpad',   short: 'LANES',  name: 'Lane Rocker',    runMode: 'step'  },
    point:  { id: 'point',  short: 'TOUCH',  name: 'Direct Touch',   runMode: 'point' },
    tilt:   { id: 'tilt',   short: 'TILT',   name: 'Tilt Steer',     runMode: 'flow'  },
  };

  const STORAGE_KEY = 'arcade-os-neon-prefs-v1';

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const htmlEl = document.documentElement;
  const appEl = $('app');
  const canvas = $('stage');

  const progressFill = $('progress-fill');
  const hudScorePill = $('hud-score-pill');
  const hudScore = $('hud-score');
  const hudModeBadge = $('hud-mode-badge');
  const hudSpeedPill = $('hud-speed-pill');
  const hudSpeed = $('hud-speed');
  const btnController = $('btn-controller');
  const btnControllerLabel = $('btn-controller-label');
  const btnScreen = $('btn-screen');
  const icoFsEnter = $('ico-fs-enter');
  const icoFsExit = $('ico-fs-exit');
  const btnPause = $('btn-pause');
  const icoPause = $('ico-pause');
  const icoPlay = $('ico-play');

  const btnStart = $('btn-start');
  const btnReadyScreen = $('btn-ready-screen');
  const overlayPause = $('overlay-pause');
  const pauseReasonEl = $('pause-reason');
  const pauseGatesEl = $('pause-gates');
  const pauseTimeEl = $('pause-time');
  const pauseModeEl = $('pause-mode');
  const btnResume = $('btn-resume');
  const btnRestart = $('btn-restart');
  const btnPauseConfig = $('btn-pause-config');

  const overlayDone = $('overlay-done');
  const doneGatesEl = $('done-gates');
  const doneAccEl = $('done-acc');
  const doneTimeEl = $('done-time');
  const doneNoteEl = $('done-controller-note');
  const btnAgain = $('btn-again');
  const btnTryAnother = $('btn-try-another');

  const sheetBackdrop = $('sheet-backdrop');
  const sheetEl = $('sheet');
  const btnSheetClose = $('btn-sheet-close');
  const tabControls = $('tab-controls');
  const tabScreen = $('tab-screen');
  const panelControls = $('panel-controls');
  const panelScreen = $('panel-screen');
  const toggleHaptics = $('toggle-haptics');
  const toggleRotPause = $('toggle-rot-pause');
  const toggleSafeGuide = $('toggle-safe-guide');
  const safeGuide = $('safe-guide');

  const screenModePill = $('screen-mode-pill');
  const screenBrowserLabel = $('screen-browser-label');
  const screenGuidance = $('screen-guidance');
  const btnSheetFs = $('btn-sheet-fs');
  const btnOrientLock = $('btn-orient-lock');
  const screenActionNote = $('screen-action-note');
  const iosInstallCard = $('ios-install-card');

  // Controller DOM
  const stickZone = $('stick-zone');
  const stickBase = $('stick-base');
  const stickNub = $('stick-nub');
  const stickArc = $('stick-arc');

  const ribbonTrack = $('ribbon-track');
  const ribbonFill = $('ribbon-fill');
  const ribbonPuck = $('ribbon-puck');

  const lanePips = Array.from(document.querySelectorAll('.lane-pip'));
  const dpadRocker = $('dpad-rocker');
  const dpadLeft = $('dpad-left');
  const dpadRight = $('dpad-right');

  const pointZone = $('point-zone');
  const pointRail = $('point-rail');
  const pointReticle = $('point-reticle');

  const tiltGauge = $('tilt-gauge');
  const tiltFill = $('tilt-fill');
  const tiltBubble = $('tilt-bubble');
  const btnTiltPerm = $('btn-tilt-perm');
  const btnTiltZero = $('btn-tilt-zero');
  const tiltHint = $('tilt-hint');

  // Safe-area measurement probe
  const safeProbe = document.createElement('div');
  safeProbe.style.cssText =
    'position:fixed;inset:0;visibility:hidden;pointer-events:none;' +
    'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
  document.body.appendChild(safeProbe);

  // Preferences
  const prefs = {
    skin: 'glass',
    handed: 'right',
    opacity: 'med',
    scale: 'std',
    haptics: true,
    autoPauseRotate: true,
    safeGuide: false,
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (['glass', 'bezel', 'minimal'].includes(parsed.skin)) prefs.skin = parsed.skin;
      if (['right', 'left'].includes(parsed.handed)) prefs.handed = parsed.handed;
      if (['low', 'med', 'high'].includes(parsed.opacity)) prefs.opacity = parsed.opacity;
      if (['compact', 'std', 'large'].includes(parsed.scale)) prefs.scale = parsed.scale;
      if (typeof parsed.haptics === 'boolean') prefs.haptics = parsed.haptics;
      if (typeof parsed.autoPauseRotate === 'boolean') prefs.autoPauseRotate = parsed.autoPauseRotate;
    } catch (_) {
      // Ignore storage failures in private browsing
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        skin: prefs.skin,
        handed: prefs.handed,
        opacity: prefs.opacity,
        scale: prefs.scale,
        haptics: prefs.haptics,
        autoPauseRotate: prefs.autoPauseRotate,
      }));
    } catch (_) {}
  }

  function applyPrefs() {
    htmlEl.dataset.skin = prefs.skin;
    htmlEl.dataset.handed = prefs.handed;
    htmlEl.dataset.opacity = prefs.opacity;
    htmlEl.dataset.scale = prefs.scale;
    safeGuide.hidden = !prefs.safeGuide;

    document.querySelectorAll('.seg-group[data-setting]').forEach((group) => {
      const key = group.dataset.setting;
      group.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.val === prefs[key]);
      });
    });

    setToggleUI(toggleHaptics, prefs.haptics);
    setToggleUI(toggleRotPause, prefs.autoPauseRotate);
    setToggleUI(toggleSafeGuide, prefs.safeGuide);
  }

  function setToggleUI(btn, on) {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'ON' : 'OFF';
  }

  function haptic(pattern) {
    if (!prefs.haptics) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  // Create original Sunset Run course (always initialized in 'flow')
  const run = globalThis.createRun(canvas, 'flow');

  // App state
  const state = {
    presetId: 'stick',
    phase: 'ready', // 'ready' | 'playing' | 'paused' | 'done'
    sheetOpen: false,
    sheetTab: 'controls',
    pauseReason: 'PAUSED',
    wasPlayingBeforeSheet: false,
    lastOrient: null,
    lastPassed: 0,
    lastScore: 0,
    lastLane: 0,
    orientLocked: false,
  };

  // Unified input state
  const input = {
    // Analog / touch steering
    stickPtr: null,
    stickOriginX: 0,
    stickOriginY: 0,
    stickX: 0,

    ribbonPtr: null,
    ribbonX: 0,
    ribbonBoost: false,
    ribbonBrake: false,

    // Step mode (dpad + swipe)
    dpadPtr: null,
    dpadDir: 0,
    stepQueue: [],
    stepPulseDir: 0,
    stepNeedsZero: false,
    swipePtr: null,
    swipeStartX: 0,
    swipeStartY: 0,
    swipeTriggered: false,

    // Direct point mode
    pointPtr: null,
    pointTarget: 0,

    // Tilt mode
    tiltActive: false,
    tiltHasSensor: false,
    tiltPermNeeded: false,
    tiltBeta: 0,
    tiltGamma: 0,
    tiltRefBeta: null,
    tiltRefGamma: null,
    tiltX: 0,
    tiltScrubPtr: null,
    tiltScrubX: 0,

    // Pedals (multi-touch map: pointerId -> 'boost' | 'brake')
    pedalPtrs: new Map(),

    // Keyboard
    keys: new Set(),

    // Gamepad
    gpPrevDpad: 0,
    gpPrevStart: false,
  };

  // =========================================================================
  // ENVIRONMENT, FULLSCREEN, VIEWPORT & SAFE AREA MANAGER
  // =========================================================================
  function getEnvInfo() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isIPhone = /iPhone|iPod/.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isChrome = /Chrome|CriOS/i.test(ua) && !/Edg|OPR/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|Android/i.test(ua);
    const isStandalone =
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches ||
      navigator.standalone === true;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
    const canFullscreen = Boolean(
      document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen
    );
    const canOrientLock = Boolean(screen.orientation && typeof screen.orientation.lock === 'function');
    const canVibrate = typeof navigator.vibrate === 'function';

    let browserName = 'Desktop Browser';
    if (isIOS && isStandalone) browserName = 'iOS Home Screen Web App';
    else if (isIPhone && isSafari) browserName = 'iPhone Safari';
    else if (isIOS && isSafari) browserName = 'iPad Safari';
    else if (isIOS) browserName = 'iOS Browser';
    else if (isAndroid && isChrome) browserName = 'Android Chrome';
    else if (isAndroid) browserName = 'Android Browser';
    else if (isSafari) browserName = 'macOS Safari';
    else if (isChrome) browserName = 'Desktop Chrome';

    let displayMode = 'browser-tab';
    if (fsEl) displayMode = 'fullscreen-api';
    else if (window.matchMedia('(display-mode: fullscreen)').matches) displayMode = 'pwa-fullscreen';
    else if (isStandalone) displayMode = 'pwa-standalone';

    return {
      isIOS,
      isIPhone,
      isAndroid,
      isChrome,
      isSafari,
      isStandalone,
      fsActive: Boolean(fsEl),
      canFullscreen,
      canOrientLock,
      canVibrate,
      browserName,
      displayMode,
    };
  }

  function readSafeInsets() {
    const cs = getComputedStyle(safeProbe);
    return {
      top: Math.round(parseFloat(cs.paddingTop) || 0),
      right: Math.round(parseFloat(cs.paddingRight) || 0),
      bottom: Math.round(parseFloat(cs.paddingBottom) || 0),
      left: Math.round(parseFloat(cs.paddingLeft) || 0),
    };
  }

  function getScreenAngle() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') {
      return screen.orientation.angle;
    }
    if (typeof window.orientation === 'number') {
      return window.orientation;
    }
    return 0;
  }

  function syncViewport(fromOrientationEvent = false) {
    const vv = window.visualViewport;
    const w = Math.round(vv ? vv.width : window.innerWidth);
    const h = Math.round(vv ? vv.height : window.innerHeight);

    htmlEl.style.setProperty('--app-w', `${w}px`);
    htmlEl.style.setProperty('--app-h', `${h}px`);

    const orient = w >= h ? 'landscape' : 'portrait';
    const orientChanged = state.lastOrient !== null && state.lastOrient !== orient;
    state.lastOrient = orient;
    appEl.dataset.orient = orient;

    if ((orientChanged || fromOrientationEvent) && state.phase === 'playing') {
      clearAllInputs();
      if (prefs.autoPauseRotate && orientChanged) {
        pauseRun('PAUSED ON ROTATE');
      }
    }

    // Immediate redraw on resize/orientation so canvas matches exact DPR + CSS size
    run.draw();
    updateScreenUI();
  }

  function updateScreenUI() {
    const env = getEnvInfo();
    const vv = window.visualViewport;
    const safe = readSafeInsets();

    // Top bar fullscreen icon state
    icoFsEnter.hidden = env.fsActive;
    icoFsExit.hidden = !env.fsActive;
    btnScreen.setAttribute(
      'aria-label',
      env.fsActive ? 'Exit fullscreen' : env.canFullscreen ? 'Enter fullscreen' : 'Screen and Web App options'
    );

    // Sheet screen card
    screenBrowserLabel.textContent = env.browserName;

    if (env.isStandalone) {
      screenModePill.textContent = 'WEB APP • MAX SCREEN';
      screenGuidance.textContent =
        'Running as an installed Web App with browser bars hidden. Safe-area insets protect HUD and thumb pads.';
    } else if (env.fsActive) {
      screenModePill.textContent = 'FULLSCREEN ACTIVE';
      screenGuidance.textContent =
        'Fullscreen API is active. Tap Exit Fullscreen or press Esc to return to the normal tab.';
    } else if (env.canFullscreen) {
      screenModePill.textContent = 'NORMAL TAB';
      screenGuidance.textContent =
        'Instant play works right here. Tap Enter Fullscreen for edge-to-edge browser chrome hiding.';
    } else {
      screenModePill.textContent = 'NORMAL TAB';
      screenGuidance.textContent =
        'This browser does not expose the Fullscreen API (standard on iPhone Safari). Rotate to landscape to shrink bars, or install via Share → Add to Home Screen for true fullscreen.';
    }

    if (env.canFullscreen && !env.isStandalone) {
      btnSheetFs.hidden = false;
      btnSheetFs.textContent = env.fsActive ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN';
    } else {
      btnSheetFs.hidden = true;
    }

    btnOrientLock.hidden = !env.canOrientLock || env.isIOS;
    btnOrientLock.textContent = state.orientLocked ? 'UNLOCK ORIENTATION' : 'LOCK ORIENTATION';

    iosInstallCard.hidden = !env.isIOS && env.canFullscreen;

    // Telemetry readout
    $('tel-vp').textContent = `${window.innerWidth}×${window.innerHeight}`;
    $('tel-vvp').textContent = vv ? `${Math.round(vv.width)}×${Math.round(vv.height)}` : 'n/a';
    $('tel-dpr').textContent = `${(window.devicePixelRatio || 1).toFixed(2)} • ${appEl.dataset.orient} (${getScreenAngle()}°)`;
    $('tel-safe').textContent = `${safe.top}/${safe.right}/${safe.bottom}/${safe.left}px`;
    $('tel-disp').textContent = env.displayMode;
    $('tel-fs').textContent = env.canFullscreen ? (env.fsActive ? 'active' : 'available') : 'unavailable';
  }

  async function toggleFullscreen() {
    const env = getEnvInfo();
    screenActionNote.hidden = true;
    if (!env.canFullscreen) {
      openSheet('screen');
      return;
    }
    try {
      if (env.fsActive) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else {
        const root = document.documentElement;
        if (root.requestFullscreen) {
          try {
            await root.requestFullscreen({ navigationUI: 'hide' });
          } catch (_) {
            await root.requestFullscreen();
          }
        } else if (root.webkitRequestFullscreen) {
          root.webkitRequestFullscreen();
        }
      }
    } catch (err) {
      screenActionNote.textContent = `Fullscreen declined by browser: ${err && err.message ? err.message : 'gesture required'}`;
      screenActionNote.hidden = false;
    }
    updateScreenUI();
  }

  async function toggleOrientationLock() {
    screenActionNote.hidden = true;
    if (!screen.orientation || typeof screen.orientation.lock !== 'function') {
      screenActionNote.textContent = 'Screen orientation lock is not supported in this browser.';
      screenActionNote.hidden = false;
      return;
    }
    try {
      if (state.orientLocked) {
        screen.orientation.unlock();
        state.orientLocked = false;
      } else {
        const target = appEl.dataset.orient === 'landscape' ? 'landscape' : 'portrait';
        await screen.orientation.lock(target);
        state.orientLocked = true;
      }
    } catch (_) {
      screenActionNote.textContent = 'Orientation lock requires fullscreen on Android Chrome and is unavailable on iOS Safari.';
      screenActionNote.hidden = false;
    }
    updateScreenUI();
  }

  // =========================================================================
  // RUN PHASE & INTERRUPT HYGIENE
  // =========================================================================
  function clearAllInputs() {
    input.stickPtr = null;
    input.stickX = 0;
    resetStickVisual();

    input.ribbonPtr = null;
    input.ribbonX = 0;
    input.ribbonBoost = false;
    input.ribbonBrake = false;
    updateRibbonVisual(0, false);

    input.dpadPtr = null;
    input.dpadDir = 0;
    input.stepQueue.length = 0;
    input.stepPulseDir = 0;
    input.stepNeedsZero = false;
    dpadLeft.classList.remove('is-held');
    dpadRight.classList.remove('is-held');
    input.swipePtr = null;

    input.pointPtr = null;
    pointZone.classList.remove('is-active');

    input.tiltScrubPtr = null;
    input.tiltScrubX = 0;

    input.pedalPtrs.clear();
    input.keys.clear();
    syncPedalVisuals();
    appEl.dataset.driving = 'false';
  }

  function setPhase(nextPhase) {
    state.phase = nextPhase;
    appEl.dataset.phase = nextPhase;
    overlayPause.hidden = nextPhase !== 'paused';
    overlayDone.hidden = nextPhase !== 'done';
    icoPause.hidden = nextPhase !== 'playing';
    icoPlay.hidden = nextPhase === 'playing';
    if (nextPhase !== 'playing') {
      appEl.dataset.driving = 'false';
    }
  }

  function startRunIfReady() {
    if (state.phase === 'ready') {
      setPhase('playing');
    }
  }

  function pauseRun(reason = 'PAUSED') {
    if (state.phase !== 'playing') return;
    clearAllInputs();
    state.pauseReason = reason;
    pauseReasonEl.textContent = reason;
    pauseGatesEl.textContent = `${run.state.score}/${run.state.total}`;
    pauseTimeEl.textContent = `${run.state.seconds.toFixed(1)}s`;
    pauseModeEl.textContent = PRESETS[state.presetId].short;
    setPhase('paused');
  }

  function resumeRun() {
    if (state.phase !== 'paused') return;
    clearAllInputs();
    setPhase('playing');
  }

  function restartRun(autoStart = true) {
    const preset = PRESETS[state.presetId];
    clearAllInputs();
    run.reset(preset.runMode);
    input.pointTarget = 0;
    state.lastPassed = 0;
    state.lastScore = 0;
    state.lastLane = 0;
    updatePointVisual(0);
    updateLanePips(0);
    updateHud();
    run.draw();
    setPhase(autoStart ? 'playing' : 'ready');
  }

  function selectPreset(presetId, { keepPhaseReady = true } = {}) {
    if (!PRESETS[presetId]) return;
    state.presetId = presetId;
    const preset = PRESETS[presetId];
    appEl.dataset.mode = presetId;
    btnControllerLabel.textContent = preset.short;
    hudModeBadge.textContent = preset.runMode.toUpperCase();

    document.querySelectorAll('[data-quick-mode]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.quickMode === presetId);
    });
    document.querySelectorAll('.preset-card[data-preset]').forEach((card) => {
      const on = card.dataset.preset === presetId;
      card.classList.toggle('is-active', on);
      card.setAttribute('aria-checked', String(on));
    });

    clearAllInputs();
    run.reset(preset.runMode);
    input.pointTarget = 0;
    state.lastPassed = 0;
    state.lastScore = 0;
    state.lastLane = 0;
    updatePointVisual(0);
    updateLanePips(0);

    if (presetId === 'tilt') {
      setupTiltListeners();
    }

    updateHud();
    run.draw();
    if (keepPhaseReady) {
      setPhase('ready');
    }
  }

  function openSheet(tab = 'controls') {
    if (!state.sheetOpen) {
      state.wasPlayingBeforeSheet = state.phase === 'playing';
      if (state.phase === 'playing') {
        clearAllInputs();
      }
      state.sheetOpen = true;
      sheetBackdrop.hidden = false;
      sheetEl.hidden = false;
    }
    switchSheetTab(tab);
    updateScreenUI();
  }

  function closeSheet() {
    if (!state.sheetOpen) return;
    state.sheetOpen = false;
    sheetBackdrop.hidden = true;
    sheetEl.hidden = true;
    clearAllInputs();
    if (state.wasPlayingBeforeSheet && state.phase === 'playing') {
      // Remain cleanly in playing state (tick was withheld while sheet was open)
    }
    state.wasPlayingBeforeSheet = false;
  }

  function switchSheetTab(tab) {
    state.sheetTab = tab;
    const isCtrl = tab === 'controls';
    tabControls.classList.toggle('is-active', isCtrl);
    tabControls.setAttribute('aria-selected', String(isCtrl));
    tabScreen.classList.toggle('is-active', !isCtrl);
    tabScreen.setAttribute('aria-selected', String(!isCtrl));
    panelControls.hidden = !isCtrl;
    panelScreen.hidden = isCtrl;
  }

  // =========================================================================
  // CONTROLLER 1: FLOATING ANALOG STICK (flow)
  // =========================================================================
  const STICK_DEADZONE = 0.12;
  const STICK_CURVE_A = 0.45;

  function applyStickCurve(raw) {
    const a = Math.abs(raw);
    if (a < STICK_DEADZONE) return 0;
    const n = (a - STICK_DEADZONE) / (1 - STICK_DEADZONE);
    const shaped = (1 - STICK_CURVE_A) * n + STICK_CURVE_A * n * n * n;
    return Math.sign(raw) * clamp(shaped, 0, 1);
  }

  function getScaleFactor() {
    return prefs.scale === 'compact' ? 0.88 : prefs.scale === 'large' ? 1.14 : 1;
  }

  function resetStickVisual() {
    stickBase.classList.remove('is-active');
    stickBase.style.left = '';
    stickBase.style.right = '';
    stickBase.style.top = '';
    stickBase.style.bottom = '';
    stickNub.style.transform = 'translate3d(0, 0, 0)';
    stickArc.style.setProperty('--arc-op', '0');
  }

  function updateStickFromPointer(clientX, clientY) {
    const maxR = 52 * getScaleFactor();
    const dx = clientX - input.stickOriginX;
    const dy = clientY - input.stickOriginY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const ny = dist > 0 ? Math.sin(angle) * clampedDist : 0;

    stickNub.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;

    const rawX = clamp(dx / maxR, -1, 1);
    input.stickX = applyStickCurve(rawX);

    const deg = (angle * 180) / Math.PI + 90;
    const op = clamp((clampedDist / maxR - 0.1) * 1.25, 0, 1);
    stickArc.style.setProperty('--arc-deg', `${deg.toFixed(1)}deg`);
    stickArc.style.setProperty('--arc-op', op.toFixed(2));
  }

  stickZone.addEventListener('pointerdown', (e) => {
    if (state.presetId !== 'stick' || state.sheetOpen) return;
    if (input.stickPtr !== null) return;
    e.preventDefault();
    startRunIfReady();
    input.stickPtr = e.pointerId;
    try { stickZone.setPointerCapture(e.pointerId); } catch (_) {}

    const rect = stickZone.getBoundingClientRect();
    const baseSize = 122 * getScaleFactor();
    const half = baseSize / 2;
    const localX = clamp(e.clientX - rect.left, half, Math.max(half, rect.width - half));
    const localY = clamp(e.clientY - rect.top, half, Math.max(half, rect.height - half));

    input.stickOriginX = rect.left + localX;
    input.stickOriginY = rect.top + localY;

    stickBase.style.left = `${(localX - half).toFixed(1)}px`;
    stickBase.style.top = `${(localY - half).toFixed(1)}px`;
    stickBase.style.right = 'auto';
    stickBase.style.bottom = 'auto';
    stickBase.classList.add('is-active');
    updateStickFromPointer(e.clientX, e.clientY);
  });

  stickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.stickPtr) return;
    e.preventDefault();
    updateStickFromPointer(e.clientX, e.clientY);
  });

  function endStick(e) {
    if (e.pointerId !== input.stickPtr) return;
    input.stickPtr = null;
    input.stickX = 0;
    resetStickVisual();
  }
  stickZone.addEventListener('pointerup', endStick);
  stickZone.addEventListener('pointercancel', endStick);

  // =========================================================================
  // CONTROLLER 2: PRECISION STEER RIBBON (flow)
  // =========================================================================
  function updateRibbonVisual(normX, active) {
    ribbonTrack.classList.toggle('is-active', active);
    const pct = 50 + clamp(normX, -1, 1) * 42;
    ribbonPuck.style.left = `${pct.toFixed(2)}%`;
    if (normX >= 0) {
      ribbonFill.style.left = '50%';
      ribbonFill.style.width = `${(normX * 42).toFixed(2)}%`;
    } else {
      const w = Math.abs(normX) * 42;
      ribbonFill.style.left = `${(50 - w).toFixed(2)}%`;
      ribbonFill.style.width = `${w.toFixed(2)}%`;
    }
  }

  function updateRibbonFromPointer(clientX, clientY) {
    const rect = ribbonTrack.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const halfSpan = Math.max(40, rect.width * 0.44);
    const raw = clamp((clientX - cx) / halfSpan, -1, 1);
    const a = Math.abs(raw);
    const dz = 0.08;
    const x = a < dz ? 0 : Math.sign(raw) * ((a - dz) / (1 - dz));
    // Gentle cubic feel for precision threading
    input.ribbonX = clamp(0.62 * x + 0.38 * x * x * x, -1, 1);

    // Optional one-handed vertical slide for boost/brake
    const dy = clientY - cy;
    input.ribbonBoost = dy < -26;
    input.ribbonBrake = dy > 26;
    updateRibbonVisual(raw, true);
  }

  ribbonTrack.addEventListener('pointerdown', (e) => {
    if (state.presetId !== 'ribbon' || state.sheetOpen) return;
    e.preventDefault();
    startRunIfReady();
    input.ribbonPtr = e.pointerId;
    try { ribbonTrack.setPointerCapture(e.pointerId); } catch (_) {}
    updateRibbonFromPointer(e.clientX, e.clientY);
  });

  ribbonTrack.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.ribbonPtr) return;
    e.preventDefault();
    updateRibbonFromPointer(e.clientX, e.clientY);
  });

  function endRibbon(e) {
    if (e.pointerId !== input.ribbonPtr) return;
    input.ribbonPtr = null;
    input.ribbonX = 0;
    input.ribbonBoost = false;
    input.ribbonBrake = false;
    updateRibbonVisual(0, false);
  }
  ribbonTrack.addEventListener('pointerup', endRibbon);
  ribbonTrack.addEventListener('pointercancel', endRibbon);

  // =========================================================================
  // CONTROLLER 3: LANE STEP ROCKER + SWIPE (step)
  // =========================================================================
  function enqueueStep(dir) {
    if (!dir) return;
    if (input.stepQueue.length < 4) {
      input.stepQueue.push(dir);
    }
    haptic(10);
  }

  function updateLanePips(lane) {
    lanePips.forEach((pip) => {
      pip.classList.toggle('is-active', Number(pip.dataset.lane) === lane);
    });
  }

  function dpadDirAt(clientX) {
    const rect = dpadRocker.getBoundingClientRect();
    const mid = rect.left + rect.width / 2;
    return clientX < mid ? -1 : 1;
  }

  function setDpadVisual(dir) {
    dpadLeft.classList.toggle('is-held', dir === -1);
    dpadRight.classList.toggle('is-held', dir === 1);
  }

  dpadRocker.addEventListener('pointerdown', (e) => {
    if (state.presetId !== 'dpad' || state.sheetOpen) return;
    e.preventDefault();
    startRunIfReady();
    input.dpadPtr = e.pointerId;
    try { dpadRocker.setPointerCapture(e.pointerId); } catch (_) {}
    const dir = dpadDirAt(e.clientX);
    input.dpadDir = dir;
    setDpadVisual(dir);
    enqueueStep(dir);
  });

  dpadRocker.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.dpadPtr) return;
    e.preventDefault();
    const dir = dpadDirAt(e.clientX);
    if (dir !== input.dpadDir) {
      input.dpadDir = dir;
      setDpadVisual(dir);
      enqueueStep(dir);
    }
  });

  function endDpad(e) {
    if (e.pointerId !== input.dpadPtr) return;
    input.dpadPtr = null;
    input.dpadDir = 0;
    setDpadVisual(0);
  }
  dpadRocker.addEventListener('pointerup', endDpad);
  dpadRocker.addEventListener('pointercancel', endDpad);

  // Swipe-to-step anywhere on the open canvas in Lane Rocker mode
  canvas.addEventListener('pointerdown', (e) => {
    if (state.presetId !== 'dpad' || state.sheetOpen) return;
    input.swipePtr = e.pointerId;
    input.swipeStartX = e.clientX;
    input.swipeStartY = e.clientY;
    input.swipeTriggered = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.swipePtr || input.swipeTriggered) return;
    const dx = e.clientX - input.swipeStartX;
    const dy = e.clientY - input.swipeStartY;
    if (Math.abs(dx) >= 28 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      startRunIfReady();
      enqueueStep(Math.sign(dx));
      input.swipeStartX = e.clientX; // Allow chaining consecutive swipes cleanly
      input.swipeTriggered = false;
    }
  });

  function endSwipe(e) {
    if (e.pointerId !== input.swipePtr) return;
    input.swipePtr = null;
  }
  canvas.addEventListener('pointerup', endSwipe);
  canvas.addEventListener('pointercancel', endSwipe);

  // =========================================================================
  // CONTROLLER 4: DIRECT ROAD TOUCH (point)
  // =========================================================================
  function updatePointVisual(target) {
    const pct = 50 + clamp(target / 0.91, -1, 1) * 44;
    pointReticle.style.left = `${pct.toFixed(2)}%`;
  }

  function clientXToRoadTarget(clientX) {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    // Match run.js car screen projection: X(1, pos) = W/2 + road * 0.47 * pos
    const road = Math.min(w * 0.44, h * 0.615);
    const span = Math.max(72, road * 0.56);
    return clamp((clientX - w / 2) / span, -0.91, 0.91);
  }

  pointZone.addEventListener('pointerdown', (e) => {
    if (state.presetId !== 'point' || state.sheetOpen) return;
    e.preventDefault();
    startRunIfReady();
    input.pointPtr = e.pointerId;
    try { pointZone.setPointerCapture(e.pointerId); } catch (_) {}
    pointZone.classList.add('is-active');
    input.pointTarget = clientXToRoadTarget(e.clientX);
    updatePointVisual(input.pointTarget);
  });

  pointZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.pointPtr) return;
    e.preventDefault();
    input.pointTarget = clientXToRoadTarget(e.clientX);
    updatePointVisual(input.pointTarget);
  });

  function endPoint(e) {
    if (e.pointerId !== input.pointPtr) return;
    input.pointPtr = null;
    pointZone.classList.remove('is-active');
  }
  pointZone.addEventListener('pointerup', endPoint);
  pointZone.addEventListener('pointercancel', endPoint);

  // =========================================================================
  // CONTROLLER 5: TILT STEER (flow • DeviceOrientation + fallback scrubber)
  // =========================================================================
  let tiltBound = false;

  function onDeviceOrientation(e) {
    if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
    input.tiltHasSensor = true;
    input.tiltBeta = e.beta;
    input.tiltGamma = e.gamma;
    if (input.tiltRefBeta === null) {
      input.tiltRefBeta = e.beta;
      input.tiltRefGamma = e.gamma;
    }
    const rad = (getScreenAngle() * Math.PI) / 180;
    const gx = e.gamma - input.tiltRefGamma;
    const by = e.beta - input.tiltRefBeta;
    // Rotate device roll/pitch into screen-relative horizontal steering
    const raw = clamp((gx * Math.cos(rad) - by * Math.sin(rad)) / 15, -1, 1);
    input.tiltX = applyStickCurve(raw);
    tiltHint.textContent = 'TILT PHONE TO STEER';
  }

  function setupTiltListeners() {
    const needsPerm =
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function';
    input.tiltPermNeeded = needsPerm && !input.tiltActive;
    btnTiltPerm.hidden = !input.tiltPermNeeded;

    if (!needsPerm && !tiltBound && 'DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', onDeviceOrientation);
      tiltBound = true;
      input.tiltActive = true;
    }

    if (!input.tiltHasSensor) {
      tiltHint.textContent = needsPerm
        ? 'TAP ENABLE MOTION OR DRAG BAR'
        : 'TILT PHONE • OR DRAG LEVEL BAR';
    }
  }

  btnTiltPerm.addEventListener('click', async () => {
    if (typeof DeviceOrientationEvent === 'undefined' || typeof DeviceOrientationEvent.requestPermission !== 'function') {
      return;
    }
    try {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res === 'granted') {
        if (!tiltBound) {
          window.addEventListener('deviceorientation', onDeviceOrientation);
          tiltBound = true;
        }
        input.tiltActive = true;
        input.tiltPermNeeded = false;
        input.tiltRefBeta = null;
        input.tiltRefGamma = null;
        btnTiltPerm.hidden = true;
        tiltHint.textContent = 'MOTION ACTIVE • TILT TO STEER';
      } else {
        tiltHint.textContent = 'MOTION DENIED • DRAG LEVEL BAR';
      }
    } catch (_) {
      tiltHint.textContent = 'MOTION UNAVAILABLE • DRAG BAR';
    }
  });

  btnTiltZero.addEventListener('click', () => {
    input.tiltRefBeta = input.tiltBeta;
    input.tiltRefGamma = input.tiltGamma;
    input.tiltX = 0;
    input.tiltScrubX = 0;
    updateTiltVisual(0);
    haptic(12);
  });

  // Fallback interactive scrubber on the tilt level gauge (great for desktop / non-gyro testing)
  function updateTiltScrub(clientX) {
    const rect = tiltGauge.getBoundingClientRect();
    const raw = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    input.tiltScrubX = applyStickCurve(raw);
    updateTiltVisual(input.tiltScrubX);
  }

  tiltGauge.addEventListener('pointerdown', (e) => {
    if (state.presetId !== 'tilt' || state.sheetOpen) return;
    e.preventDefault();
    startRunIfReady();
    input.tiltScrubPtr = e.pointerId;
    try { tiltGauge.setPointerCapture(e.pointerId); } catch (_) {}
    updateTiltScrub(e.clientX);
  });

  tiltGauge.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.tiltScrubPtr) return;
    e.preventDefault();
    updateTiltScrub(e.clientX);
  });

  function endTiltScrub(e) {
    if (e.pointerId !== input.tiltScrubPtr) return;
    input.tiltScrubPtr = null;
    input.tiltScrubX = 0;
  }
  tiltGauge.addEventListener('pointerup', endTiltScrub);
  tiltGauge.addEventListener('pointercancel', endTiltScrub);

  function updateTiltVisual(x) {
    const pct = 50 + clamp(x, -1, 1) * 44;
    tiltBubble.style.left = `${pct.toFixed(2)}%`;
    if (x >= 0) {
      tiltFill.style.left = '50%';
      tiltFill.style.width = `${(x * 44).toFixed(2)}%`;
    } else {
      const w = Math.abs(x) * 44;
      tiltFill.style.left = `${(50 - w).toFixed(2)}%`;
      tiltFill.style.width = `${w.toFixed(2)}%`;
    }
  }

  // =========================================================================
  // SHARED MULTI-TOUCH PEDALS (with thumb-roll inside pedal clusters)
  // =========================================================================
  function syncPedalVisuals() {
    let boost = input.ribbonBoost;
    let brake = input.ribbonBrake;
    for (const kind of input.pedalPtrs.values()) {
      if (kind === 'boost') boost = true;
      if (kind === 'brake') brake = true;
    }
    if (
      input.keys.has('ArrowUp') ||
      input.keys.has('KeyW') ||
      input.keys.has('Space') ||
      input.keys.has('ShiftLeft') ||
      input.keys.has('ShiftRight')
    ) {
      boost = true;
    }
    if (input.keys.has('ArrowDown') || input.keys.has('KeyS') || input.keys.has('KeyB')) {
      brake = true;
    }
    document.querySelectorAll('[data-pedal="boost"]').forEach((el) => {
      el.classList.toggle('is-held', boost && !brake);
    });
    document.querySelectorAll('[data-pedal="brake"]').forEach((el) => {
      el.classList.toggle('is-held', brake);
    });
  }

  // Pedal clusters support rolling a thumb between Boost and Brake without lifting
  document.querySelectorAll('[data-pedal-cluster]').forEach((cluster) => {
    function pedalUnder(x, y) {
      const target = document.elementFromPoint(x, y);
      const btn = target && target.closest ? target.closest('[data-pedal]') : null;
      return btn && cluster.contains(btn) ? btn.dataset.pedal : null;
    }

    cluster.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('[data-pedal]');
      if (!btn || state.sheetOpen) return;
      e.preventDefault();
      startRunIfReady();
      input.pedalPtrs.set(e.pointerId, btn.dataset.pedal);
      try { cluster.setPointerCapture(e.pointerId); } catch (_) {}
      haptic(8);
      syncPedalVisuals();
    });

    cluster.addEventListener('pointermove', (e) => {
      if (!input.pedalPtrs.has(e.pointerId)) return;
      const kind = pedalUnder(e.clientX, e.clientY);
      if (kind && input.pedalPtrs.get(e.pointerId) !== kind) {
        input.pedalPtrs.set(e.pointerId, kind);
        haptic(6);
        syncPedalVisuals();
      }
    });

    function releaseCluster(e) {
      if (!input.pedalPtrs.has(e.pointerId)) return;
      input.pedalPtrs.delete(e.pointerId);
      syncPedalVisuals();
    }
    cluster.addEventListener('pointerup', releaseCluster);
    cluster.addEventListener('pointercancel', releaseCluster);
  });

  // Standalone pedal tabs (Ribbon & Tilt wings)
  document.querySelectorAll('.ribbon-tab[data-pedal], .tilt-wing-pedal[data-pedal]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      if (state.sheetOpen) return;
      e.preventDefault();
      startRunIfReady();
      input.pedalPtrs.set(e.pointerId, btn.dataset.pedal);
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      haptic(8);
      syncPedalVisuals();
    });
    function releaseTab(e) {
      if (!input.pedalPtrs.has(e.pointerId)) return;
      input.pedalPtrs.delete(e.pointerId);
      syncPedalVisuals();
    }
    btn.addEventListener('pointerup', releaseTab);
    btn.addEventListener('pointercancel', releaseTab);
  });

  // =========================================================================
  // KEYBOARD & HARDWARE GAMEPAD SUPPORT
  // =========================================================================
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (state.sheetOpen) closeSheet();
      else if (state.phase === 'playing') pauseRun('PAUSED');
      else if (state.phase === 'paused') resumeRun();
      return;
    }
    if (state.sheetOpen) return;

    if (code === 'KeyR') {
      restartRun(true);
      return;
    }
    if (code === 'KeyF') {
      toggleFullscreen();
      return;
    }
    const quickMap = { Digit1: 'stick', Digit2: 'ribbon', Digit3: 'dpad', Digit4: 'point', Digit5: 'tilt' };
    if (quickMap[code]) {
      selectPreset(quickMap[code]);
      return;
    }

    const isSteerKey = code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD';
    const isActionKey =
      code === 'ArrowUp' || code === 'KeyW' || code === 'Space' || code === 'ArrowDown' || code === 'KeyS';

    if (isSteerKey || isActionKey) {
      startRunIfReady();
    }

    if (!e.repeat && state.presetId === 'dpad') {
      if (code === 'ArrowLeft' || code === 'KeyA') enqueueStep(-1);
      if (code === 'ArrowRight' || code === 'KeyD') enqueueStep(1);
    }

    input.keys.add(code);
    syncPedalVisuals();
  });

  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    syncPedalVisuals();
  });

  function pollGamepad() {
    if (!navigator.getGamepads) return { x: 0, boost: false, brake: false };
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;

      const startPressed = Boolean(gp.buttons[9] && gp.buttons[9].pressed);
      if (startPressed && !input.gpPrevStart) {
        if (state.phase === 'playing') pauseRun('PAUSED');
        else if (state.phase === 'paused') resumeRun();
        else if (state.phase === 'ready') startRunIfReady();
      }
      input.gpPrevStart = startPressed;

      const axisX = gp.axes[0] || 0;
      const dLeft = Boolean(gp.buttons[14] && gp.buttons[14].pressed);
      const dRight = Boolean(gp.buttons[15] && gp.buttons[15].pressed);
      const dDir = (dRight ? 1 : 0) - (dLeft ? 1 : 0);

      if (state.presetId === 'dpad' && dDir !== 0 && dDir !== input.gpPrevDpad) {
        startRunIfReady();
        enqueueStep(dDir);
      }
      input.gpPrevDpad = dDir;

      const x = dDir !== 0 ? dDir : applyStickCurve(axisX);
      const boost = Boolean(
        (gp.buttons[0] && gp.buttons[0].pressed) ||
        (gp.buttons[7] && gp.buttons[7].value > 0.25) ||
        (gp.buttons[5] && gp.buttons[5].pressed)
      );
      const brake = Boolean(
        (gp.buttons[1] && gp.buttons[1].pressed) ||
        (gp.buttons[6] && gp.buttons[6].value > 0.25) ||
        (gp.buttons[4] && gp.buttons[4].pressed)
      );
      if (Math.abs(x) > 0.2 || boost || brake) {
        startRunIfReady();
      }
      return { x, boost, brake };
    }
    return { x: 0, boost: false, brake: false };
  }

  // =========================================================================
  // UI WIRE-UP (HUD, OVERLAYS, HALF-SHEET)
  // =========================================================================
  btnStart.addEventListener('click', () => {
    setPhase('playing');
  });

  btnReadyScreen.addEventListener('click', () => openSheet('screen'));

  document.querySelectorAll('[data-quick-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectPreset(btn.dataset.quickMode, { keepPhaseReady: true });
      haptic(8);
    });
  });

  btnController.addEventListener('click', () => openSheet('controls'));
  btnScreen.addEventListener('click', () => {
    const env = getEnvInfo();
    if (env.canFullscreen && !env.isStandalone) {
      toggleFullscreen();
    } else {
      openSheet('screen');
    }
  });

  btnPause.addEventListener('click', () => {
    if (state.phase === 'playing') pauseRun('PAUSED');
    else if (state.phase === 'paused') resumeRun();
    else if (state.phase === 'ready') setPhase('playing');
    else if (state.phase === 'done') restartRun(true);
  });

  btnResume.addEventListener('click', resumeRun);
  btnRestart.addEventListener('click', () => restartRun(true));
  btnPauseConfig.addEventListener('click', () => openSheet('controls'));

  btnAgain.addEventListener('click', () => restartRun(true));
  btnTryAnother.addEventListener('click', () => openSheet('controls'));

  btnSheetClose.addEventListener('click', closeSheet);
  sheetBackdrop.addEventListener('click', closeSheet);
  tabControls.addEventListener('click', () => switchSheetTab('controls'));
  tabScreen.addEventListener('click', () => switchSheetTab('screen'));

  document.querySelectorAll('.preset-card[data-preset]').forEach((card) => {
    card.addEventListener('click', () => {
      selectPreset(card.dataset.preset, { keepPhaseReady: true });
      haptic(10);
    });
  });

  document.querySelectorAll('.seg-group[data-setting]').forEach((group) => {
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      prefs[group.dataset.setting] = btn.dataset.val;
      applyPrefs();
      savePrefs();
      haptic(6);
    });
  });

  toggleHaptics.addEventListener('click', () => {
    prefs.haptics = !prefs.haptics;
    applyPrefs();
    savePrefs();
    if (prefs.haptics) haptic(10);
  });

  toggleRotPause.addEventListener('click', () => {
    prefs.autoPauseRotate = !prefs.autoPauseRotate;
    applyPrefs();
    savePrefs();
  });

  toggleSafeGuide.addEventListener('click', () => {
    prefs.safeGuide = !prefs.safeGuide;
    applyPrefs();
  });

  btnSheetFs.addEventListener('click', toggleFullscreen);
  btnOrientLock.addEventListener('click', toggleOrientationLock);

  // Prevent Safari pinch/gesture zoom & long-press callout on stage
  window.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // Interrupt listeners: clear inputs & pause safely
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearAllInputs();
      if (state.phase === 'playing') pauseRun('TAB INTERRUPTED');
    }
  });
  window.addEventListener('blur', () => {
    clearAllInputs();
    if (state.phase === 'playing') pauseRun('FOCUS LOST');
  });
  window.addEventListener('pagehide', () => {
    clearAllInputs();
    if (state.phase === 'playing') pauseRun('PAUSED');
  });

  // Resize / orientation / fullscreen / visualViewport listeners
  window.addEventListener('resize', () => syncViewport(false));
  window.addEventListener('orientationchange', () => {
    syncViewport(true);
    setTimeout(() => syncViewport(false), 180);
  });
  document.addEventListener('fullscreenchange', () => syncViewport(false));
  document.addEventListener('webkitfullscreenchange', () => syncViewport(false));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => syncViewport(false));
    window.visualViewport.addEventListener('scroll', () => syncViewport(false));
  }

  // =========================================================================
  // MAIN FRAME LOOP
  // =========================================================================
  function buildTickPayload(dt) {
    const gp = pollGamepad();
    const keyX =
      (input.keys.has('ArrowRight') || input.keys.has('KeyD') ? 1 : 0) -
      (input.keys.has('ArrowLeft') || input.keys.has('KeyA') ? 1 : 0);

    let boost = gp.boost || input.ribbonBoost;
    let brake = gp.brake || input.ribbonBrake;
    for (const kind of input.pedalPtrs.values()) {
      if (kind === 'boost') boost = true;
      if (kind === 'brake') brake = true;
    }
    if (
      input.keys.has('ArrowUp') ||
      input.keys.has('KeyW') ||
      input.keys.has('Space') ||
      input.keys.has('ShiftLeft') ||
      input.keys.has('ShiftRight')
    ) {
      boost = true;
    }
    if (input.keys.has('ArrowDown') || input.keys.has('KeyS') || input.keys.has('KeyB')) {
      brake = true;
    }

    let x = 0;
    let target;

    if (state.presetId === 'stick') {
      x = input.stickPtr !== null ? input.stickX : keyX !== 0 ? keyX : gp.x;
    } else if (state.presetId === 'ribbon') {
      x = input.ribbonPtr !== null ? input.ribbonX : keyX !== 0 ? keyX : gp.x;
    } else if (state.presetId === 'dpad') {
      // Ensure clean 0-frame separation between queued same-direction taps
      if (input.stepNeedsZero) {
        x = 0;
        input.stepNeedsZero = false;
      } else if (input.stepQueue.length > 0) {
        const nextDir = input.stepQueue.shift();
        x = nextDir;
        input.stepNeedsZero = true;
      } else {
        x = 0;
      }
    } else if (state.presetId === 'point') {
      if (input.pointPtr === null && (keyX !== 0 || Math.abs(gp.x) > 0.05)) {
        const vel = keyX !== 0 ? keyX : gp.x;
        input.pointTarget = clamp(input.pointTarget + vel * dt * 1.65, -0.91, 0.91);
        updatePointVisual(input.pointTarget);
      }
      target = input.pointTarget;
    } else if (state.presetId === 'tilt') {
      const tiltVal = input.tiltScrubPtr !== null ? input.tiltScrubX : input.tiltX;
      x = keyX !== 0 ? keyX : Math.abs(gp.x) > 0.05 ? gp.x : tiltVal;
      updateTiltVisual(x);
    }

    const driving =
      input.stickPtr !== null ||
      input.ribbonPtr !== null ||
      input.pointPtr !== null ||
      input.pedalPtrs.size > 0 ||
      Math.abs(x) > 0.05;
    appEl.dataset.driving = driving ? 'true' : 'false';

    return target !== undefined ? { x, target, boost, brake } : { x, boost, brake };
  }

  let scoreFlashTimer = 0;

  function updateHud() {
    const s = run.state;
    hudScore.innerHTML = `${s.score}<span class="hud-dim">/${s.total}</span>`;
    hudSpeed.textContent = String(Math.round(s.speed));
    progressFill.style.width = `${(s.progress * 100).toFixed(2)}%`;

    hudSpeedPill.classList.toggle('is-boost', Boolean(s.boost));
    hudSpeedPill.classList.toggle('is-brake', Boolean(s.brake));
    hudSpeedPill.classList.toggle('is-edge', Boolean(s.edge));

    if (s.passed !== state.lastPassed) {
      const hit = s.score > state.lastScore;
      state.lastPassed = s.passed;
      state.lastScore = s.score;
      hudScorePill.classList.remove('is-hit', 'is-miss');
      void hudScorePill.offsetWidth;
      hudScorePill.classList.add(hit ? 'is-hit' : 'is-miss');
      clearTimeout(scoreFlashTimer);
      scoreFlashTimer = setTimeout(() => {
        hudScorePill.classList.remove('is-hit', 'is-miss');
      }, 360);
      haptic(hit ? [14, 24, 18] : 28);
    }

    if (state.presetId === 'dpad' && s.lane !== state.lastLane) {
      state.lastLane = s.lane;
      updateLanePips(s.lane);
    }

    if (s.done && state.phase !== 'done') {
      clearAllInputs();
      const acc = Math.round((s.score / Math.max(1, s.total)) * 100);
      doneGatesEl.textContent = `${s.score}/${s.total}`;
      doneAccEl.textContent = `${acc}%`;
      doneTimeEl.textContent = `${s.seconds.toFixed(1)}s`;
      const preset = PRESETS[state.presetId];
      doneNoteEl.textContent = `Completed with ${preset.name} (${preset.runMode})`;
      setPhase('done');
    }
  }

  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;

    if (state.phase === 'playing' && !state.sheetOpen) {
      const payload = buildTickPayload(dt);
      run.tick(dt, payload);
      updateHud();
    }

    run.draw();
    requestAnimationFrame(frame);
  }

  // Boot
  loadPrefs();
  applyPrefs();

  // Optional query-string override for quick direct testing (default stays 'stick' / 'flow')
  const params = new URLSearchParams(window.location.search);
  const requestedPreset = params.get('controller');
  if (requestedPreset && PRESETS[requestedPreset]) {
    selectPreset(requestedPreset, { keepPhaseReady: true });
  } else {
    selectPreset('stick', { keepPhaseReady: true });
  }

  syncViewport(false);
  requestAnimationFrame(frame);

  // Clean read-only/test inspection interface (no private data)
  globalThis.__arcadeOS = {
    getState: () => ({
      phase: state.phase,
      presetId: state.presetId,
      runMode: run.state.mode,
      sheetOpen: state.sheetOpen,
      sheetTab: state.sheetTab,
      orient: appEl.dataset.orient,
      prefs: { ...prefs },
      run: {
        distance: run.state.distance,
        position: run.state.position,
        lane: run.state.lane,
        speed: run.state.speed,
        score: run.state.score,
        passed: run.state.passed,
        total: run.state.total,
        progress: run.state.progress,
        seconds: run.state.seconds,
        done: run.state.done,
      },
    }),
    getTelemetry: () => ({
      env: getEnvInfo(),
      safe: readSafeInsets(),
      viewport: { w: window.innerWidth, h: window.innerHeight },
      visualViewport: window.visualViewport
        ? { w: window.visualViewport.width, h: window.visualViewport.height }
        : null,
      canvas: {
        cssW: canvas.clientWidth,
        cssH: canvas.clientHeight,
        bufW: canvas.width,
        bufH: canvas.height,
      },
    }),
    setPreset: (id) => selectPreset(id, { keepPhaseReady: true }),
    start: () => setPhase('playing'),
    pause: (reason) => pauseRun(reason),
    resume: () => resumeRun(),
    restart: (autoStart) => restartRun(autoStart),
    openSheet: (tab) => openSheet(tab),
    closeSheet: () => closeSheet(),
  };
})();

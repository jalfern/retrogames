/**
 * AiBadge — the one AI status strip, shared by every game.
 *
 * Every game used to hand-roll its own (King's Quest had a 30-line inline strip
 * wired to a backend that no longer answers). This is the replacement, and it
 * has one non-negotiable job: **it always prints which sensor the agent is
 * using.** `SENSING: RAM` is a different claim than `SENSING: EYE`, and a
 * visitor is entitled to know which one they are watching. The lab switch sits
 * next to it so the A/B can be flipped mid-run.
 *
 * `tone` is the phosphor the glass rides. 'green' (default, byte-identical to
 * the green P1 glass the trilogy shipped on) and 'amber' — ZORK III's 1982 P3
 * — carry one ink family each, with brightness carrying the roles a colour
 * tube splits across hues: the full amber is the honest ink, the bright cream
 * is the attention state (stuck/stopped), the dim amber is the passive shell,
 * and errors invert (dark ink on glass, reverse video) exactly as the
 * phosphor terminal does. Everything original, one family per tone.
 *
 * Presentational only — no loops, no state beyond the arm hover.
 */

const TONES = {
  green: {
    bg: '#050f05',
    border: '#3a5f3a',               // DIM
    primary: '#4ade80',              // GREEN
    attention: '#f59e0b',            // AMBER — stuck / stopped
    thinking: '#60a5fa',             // BLUE — thinking / waking / reject
    off: '#3a5f3a',
    danger: '#ef4444',
    dangerBg: undefined,
    sensing: '#2a6a2a',
    armEye: '#f59e0b',
    armRam: '#60a5fa',
    armOther: '#4ade80',
    toggleOnBg: '#14532d',
    toggleOnBorder: '#4ade80',
    toggleOnText: '#4ade80',
    toggleOffBg: '#111',
    toggleOffBorder: '#444',
    toggleOffText: '#777',
    armsActiveBg: '#122612',
    armsActiveBorder: '#4ade80',
    armsActiveText: '#4ade80',
    armsInactiveBorder: '#223a22',
    armsInactiveText: '#2a5a2a',
    progressBg: '#0b1a0b',
    progressBorder: '#1a3a1a',
    progressHigh: '#4ade80',
    progressMid: '#f59e0b',
    progressLow: '#7c2d12',
    progressValue: '#4ade80',
    diaryColor: '#4b5563',
    diaryOk: '#6b7280',
    diaryOkNull: '#3a5f3a',
    diaryOkFalseBg: undefined,
    diarySaw: '#374151',
    actRate: '#374151',
    steps: '#2a4a2a',
    detail: '#3a5f3a',
  },
  amber: {
    bg: '#0b0600',
    border: '#4a3312',
    primary: '#ffb61a',              // amber core
    attention: '#ffe9a8',            // bright cream — stuck / stopped
    thinking: '#ffb61a',
    off: '#6b4a1a',
    danger: '#0b0600',
    dangerBg: '#ffb61a',
    sensing: '#4a3312',
    armEye: '#ffe9a8',
    armRam: '#c98a10',
    armOther: '#ffb61a',
    toggleOnBg: '#2e1c05',
    toggleOnBorder: '#ffb61a',
    toggleOnText: '#ffb61a',
    toggleOffBg: '#140a00',
    toggleOffBorder: '#4a3312',
    toggleOffText: '#9a7a40',
    armsActiveBg: '#241804',
    armsActiveBorder: '#ffb61a',
    armsActiveText: '#ffb61a',
    armsInactiveBorder: '#3a2a10',
    armsInactiveText: '#6b4a1a',
    progressBg: '#140a00',
    progressBorder: '#3a2810',
    progressHigh: '#ffb61a',
    progressMid: '#d9962e',
    progressLow: '#8a3a10',
    progressValue: '#ffb61a',
    diaryColor: '#8a7648',
    diaryOk: '#a89368',
    diaryOkNull: '#6b4a1a',
    diaryOkFalseBg: '#ffb61a',
    diarySaw: '#5a4c30',
    actRate: '#5a4c30',
    steps: '#6b4a1a',
    detail: '#c98a10',
  },
}

const mono = (size) => ({ fontFamily: 'monospace', fontSize: size, lineHeight: 1.4 })

function statusOf(status, running, T) {
  if (!running) {
    if (status && status.reason && status.reason !== 'stopped') return { text: `stopped · ${status.reason}`, color: T.attention }
    return { text: 'off', color: T.off }
  }
  if (!status) return { text: 'waking…', color: T.thinking }
  if (status.stuck) return { text: `stuck ×${status.stuck}`, color: T.attention }
  if (status.invalid) return { text: `thinking · ${status.invalid} rejected`, color: T.thinking }
  return { text: 'thinking', color: T.thinking }
}

/** Reverse video on amber, plain danger ink on green — one danger rule per tone. */
function dangerStyle(T) {
  return T.dangerBg
    ? { color: T.danger, background: T.dangerBg, fontWeight: 700, padding: '0 3px', borderRadius: 2 }
    : { color: T.danger, fontWeight: 700 }
}

export default function AiBadge({
  status = null,
  running = false,
  arm = 'hybrid',
  arms = ['hybrid'],
  onArm = null,
  onToggle = null,
  progress = null,      // { label, value, max }
  detail = null,        // brain-provided one-liner (diagnose)
  tone = 'green',       // 'green' (default) | 'amber' — the phosphor the glass rides
}) {
  const T = TONES[tone] || TONES.green
  const s = statusOf(status, running, T)
  const last = status && status.diary && status.diary.length ? status.diary[status.diary.length - 1] : null
  const pct = progress && progress.max ? Math.max(0, Math.min(100, Math.round((progress.value / progress.max) * 100))) : null
  const rate = status && status.successRate !== null && status.successRate !== undefined
    ? `${Math.round(status.successRate * 100)}%` : null

  return (
    <div style={{
      flexShrink: 0,
      display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
      padding: '4px 12px',
      background: T.bg,
      borderTop: `1px solid ${T.border}`,
      ...mono(11),
    }}>
      {/* No dead buttons. A title without a brain gets the arm label and the lab
          switch, but never a ▶ AI control that does nothing — King's Quest shipped
          exactly that, a working-looking button wired to a host that had stopped
          answering. If onToggle is absent, do not render the affordance. */}
      {onToggle && (
        <button
          onClick={onToggle}
          style={{
            ...mono(11),
            cursor: 'pointer',
            background: running ? T.toggleOnBg : T.toggleOffBg,
            border: `1px solid ${running ? T.toggleOnBorder : T.toggleOffBorder}`,
            borderRadius: 6,
            color: running ? T.toggleOnText : T.toggleOffText,
            padding: '3px 9px',
          }}
        >
          {running ? '⏸ AI' : '▶ AI'}
        </button>
      )}

      <span style={{ color: s.color }}>{s.text}</span>

      {/* The honest label. Never hidden, never abbreviated away. */}
      <span style={{ color: T.sensing }}>
        SENSING:
        {arm ? (
          <span style={{ color: arm === 'eye' ? T.armEye : arm === 'ram' ? T.armRam : T.armOther, fontWeight: 700 }}>
            {' '}{arm.toUpperCase()}
          </span>
        ) : (
          /* No sensor is implemented for this title. Say so. The previous AI on
             this page showed a working-looking button for a backend that had
             been offline for months; "we do not have this yet" is the floor. */
          <span style={dangerStyle(T)}> NOT IMPLEMENTED</span>
        )}
      </span>

      {arms.length > 1 && (
        <span style={{ display: 'inline-flex', gap: 4 }}>
          {arms.map((a) => (
            <button
              key={a}
              onClick={() => onArm && onArm(a)}
              title={`switch the sensor to ${a} — same brain, different eyes`}
              style={{
                ...mono(10),
                cursor: 'pointer',
                padding: '2px 6px',
                borderRadius: 4,
                background: a === arm ? T.armsActiveBg : 'transparent',
                border: `1px solid ${a === arm ? T.armsActiveBorder : T.armsInactiveBorder}`,
                color: a === arm ? T.armsActiveText : T.armsInactiveText,
              }}
            >
              {a}
            </button>
          ))}
        </span>
      )}

      {pct !== null && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 130 }}>
          <span style={{ color: T.off }}>{progress.label}</span>
          <span style={{
            display: 'inline-block', width: 70, height: 6, background: T.progressBg,
            border: `1px solid ${T.progressBorder}`, position: 'relative',
          }}>
            <span style={{
              display: 'block', height: '100%', width: `${pct}%`,
              background: pct > 66 ? T.progressHigh : pct > 25 ? T.progressMid : T.progressLow,
            }} />
          </span>
          <span style={{ color: T.progressValue }}>{progress.value}/{progress.max}</span>
        </span>
      )}

      {last && (
        <span style={{ color: T.diaryColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '38%' }}>
          <span style={
            last.ok === false
              ? (T.diaryOkFalseBg ? { color: T.danger, background: T.diaryOkFalseBg, fontWeight: 700, padding: '0 3px', borderRadius: 2 } : dangerStyle(T))
              : { color: last.ok === null ? T.diaryOkNull : T.diaryOk }
          }>
            › {last.did}
          </span>
          {last.saw ? <span style={{ color: T.diarySaw }}>  ·  {last.saw}</span> : null}
        </span>
      )}

      {rate && <span style={{ color: T.actRate }}>act {rate}</span>}
      {status && status.steps ? <span style={{ color: T.steps }}>step {status.steps}</span> : null}
      {detail && <span style={{ color: T.detail }}>{detail}</span>}
    </div>
  )
}

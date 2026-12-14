import { duration as defaultDuration } from './trip.js'
import { sanitizeName } from './leaderboard.js'

const TABS = {
  sprint: {
    id: 'sprint',
    label: 'Daily Sprint',
    boardTitle: 'Punta Baja Daily Sprint',
    ctaAction: 'race',
    ctaLabel: 'Play Daily Sprint',
    ctaHint: '9 gates · 650 m',
    ctaIcon: 'timer',
    shareAction: 'share',
    shareHint: 'Time + ghost link',
    inviteAction: 'invite',
    inviteHint: 'Paste sprint link or code',
    emptyRank: 'No sprint time posted today — run Punta Baja to claim your rank.',
  },
  crawl: {
    id: 'crawl',
    label: 'Santa María 4×4',
    boardTitle: 'Misión Santa María 4×4',
    ctaAction: 'trail',
    ctaLabel: 'Run Misión Santa María 4×4',
    ctaHint: '4-LO rock crawl',
    ctaIcon: 'trail',
    shareAction: 'sharecrawl',
    shareHint: '4×4 score link',
    inviteAction: 'invitecrawl',
    inviteHint: 'Paste 4×4 link or code',
    emptyRank: 'No 4×4 score posted today — crawl Misión Santa María to rank.',
  },
  light: {
    id: 'light',
    label: 'Last Light',
    boardTitle: 'Last Light at Rosarito',
    ctaAction: 'light',
    ctaLabel: 'Play Last Light',
    ctaHint: 'Drive + surf',
    ctaIcon: 'sun',
    shareAction: 'sharelight',
    shareHint: 'Rosarito invite link',
    inviteAction: 'invitelight',
    inviteHint: 'Paste Last Light code',
    emptyRank: 'No Last Light score posted today — chase sunset to rank.',
  },
}

export const COMPETE_TABS = ['sprint', 'crawl', 'light']

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function formatMetric(mode, row, durationFn) {
  if (mode === 'sprint') return durationFn((row.ticks || 0) / 100)
  return `${Math.round(row.score || 0)} pts`
}

function rowSubtitle(row) {
  const rig = row.rig ? String(row.rig) : ''
  if (row.kind === 'friend') return rig ? `Friend · ${rig}` : 'Friend'
  if (row.kind === 'global') return rig ? `Global · ${rig}` : 'Global'
  return rig
}

export function renderBoardRows(mode, rows = [], durationFn = defaultDuration, maxRows = 8) {
  const list = Array.isArray(rows) ? rows : []
  if (!list.length) {
    return '<div class="board-row"><span>No entries yet today.</span></div>'
  }
  const visible = list.slice(0, maxRows)
  const youRow = list.find((r) => r.kind === 'you')
  if (youRow && !visible.includes(youRow)) visible.push(youRow)

  return visible
    .map((row) => {
      const kind = ['you', 'friend', 'global', 'local'].includes(row.kind) ? row.kind : 'local'
      const sub = rowSubtitle(row)
      const metric = formatMetric(mode, row, durationFn)
      const ghostBtn =
        mode === 'sprint' && row.kind === 'friend' && row.ghost
          ? `<button type="button" class="ghost-race-btn" data-action="raceghost" data-ghost="${escapeHtml(row.ghost)}" data-name="${escapeHtml(row.name)}" data-ticks="${Math.round(row.ticks || 0)}">Race ghost</button>`
          : ''
      return `<div class="board-row ${kind}"><b>#${row.rank}</b><span>${escapeHtml(row.name)}${sub ? ` <small>${escapeHtml(sub)}</small>` : ''}</span>${ghostBtn}<strong>${escapeHtml(metric)}</strong></div>`
    })
    .join('')
}

function renderRankSummary(mode, rows, meta, durationFn) {
  const list = Array.isArray(rows) ? rows : []
  const youRow = list.find((r) => r.kind === 'you')
  const friendCount = list.filter((r) => r.kind === 'friend').length
  const friendNote = friendCount ? ` · ${friendCount} friend${friendCount === 1 ? '' : 's'}` : ''

  if (!youRow) {
    return `<div class="level-row" role="status"><span>${escapeHtml(meta.emptyRank)}${escapeHtml(friendNote)}</span></div>`
  }

  let status = 'Leading today’s board!'
  if (youRow.rank > 1) {
    const ahead = list[youRow.rank - 2]
    if (ahead) {
      status =
        mode === 'sprint'
          ? `+${((youRow.ticks - ahead.ticks) / 100).toFixed(2)}s behind #${ahead.rank}`
          : `${Math.max(1, ahead.score - youRow.score)} pts behind #${ahead.rank}`
    }
  }
  const metric = formatMetric(mode, youRow, durationFn)
  return `<div class="level-row" role="status"><span>Your rank <b>#${youRow.rank}</b> of ${list.length}${escapeHtml(friendNote)}</span><b>${escapeHtml(metric)} · ${escapeHtml(status)}</b></div>`
}

export function renderCompeteSheet({
  tab = 'sprint',
  date = '',
  callsign = 'You',
  boards = {},
  button,
  icon = () => '',
  duration = defaultDuration,
} = {}) {
  const activeTab = TABS[tab] ? tab : 'sprint'
  const meta = TABS[activeTab]
  const cleanCallsign = sanitizeName(callsign)
  const rows = Array.isArray(boards?.[activeTab]) ? boards[activeTab] : []

  const btn =
    typeof button === 'function'
      ? button
      : (id, label, hint = '', primary = false, disabled = false, symbol = '') =>
          `<button data-action="${id}" class="action ${primary ? 'primary' : ''}" ${disabled ? 'disabled' : ''}>${symbol ? icon(symbol) : ''}<span>${label}</span>${hint ? '<small>' + hint + '</small>' : ''}</button>`

  const callsignRow = `<div class="callsign-row" style="display:flex;align-items:center;gap:8px;margin:8px 0 12px">
    <label for="callsign-input" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#a8c2be;white-space:nowrap">Callsign</label>
    <input id="callsign-input" type="text" maxlength="18" autocomplete="nickname" spellcheck="false" value="${escapeHtml(cleanCallsign)}" placeholder="Your callsign" aria-label="Driver callsign" style="flex:1;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid #fff5d540;background:#071b22cc;color:var(--paper);font:700 15px Barlow,Arial,sans-serif;user-select:text;-webkit-user-select:text">
    <button type="button" data-action="savecallsign" style="padding:8px 13px;border-radius:8px;background:var(--amber);color:var(--ink);font-size:14px;font-weight:800;flex-shrink:0">Save</button>
  </div>`

  const tabsHtml = `<div class="journal-tabs" role="tablist" aria-label="Leaderboard modes">${COMPETE_TABS.map(
    (id) => {
      const t = TABS[id]
      const chosen = id === activeTab
      return `<button type="button" role="tab" aria-selected="${chosen}" data-compete="${id}" class="${chosen ? 'chosen' : ''}">${escapeHtml(t.label)}</button>`
    },
  ).join('')}</div>`

  const summaryHtml = renderRankSummary(activeTab, rows, meta, duration)

  const boardHtml = `<div class="board" role="region" aria-label="${escapeHtml(meta.boardTitle)}">
    <div class="board-head"><span>${escapeHtml(meta.boardTitle)}</span><span>${escapeHtml(date)}</span></div>
    ${renderBoardRows(activeTab, rows, duration)}
  </div>`

  const actionsHtml =
    btn(meta.ctaAction, meta.ctaLabel, meta.ctaHint, true, false, meta.ctaIcon) +
    btn(meta.shareAction, 'Copy Challenge Link', meta.shareHint, false, false, 'flag') +
    btn(meta.inviteAction, 'Enter Friend’s Challenge', meta.inviteHint, false, false, 'trophy') +
    btn('close', 'Back to the trip')

  return callsignRow + tabsHtml + summaryHtml + boardHtml + actionsHtml
}

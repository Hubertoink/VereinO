import FinanceKpiTable from '../../components/finance/FinanceKpiTable'
import StackedMonthlyCard from './StackedMonthlyCard'
import HoverTooltip from '../../components/common/HoverTooltip'
import { DashboardRecentActivity } from '../Dashboard/DashboardView'
import DashboardInsights from './DashboardInsights'
import DashboardAssistant from './DashboardAssistant'
import DashboardTasks from './DashboardTasks'
import type { DashboardTaskTarget } from '../../../../shared/dashboardTasks'
import { useEffect, useId, useRef, useState } from 'react';
import { IconArrowUpRight, IconArrowDownRight, IconBuildingBank, IconReceipt2, IconUsers, IconWallet } from '@tabler/icons-react';
import type { DashboardSnapshot } from '../../../../shared/dashboard'
import { defaultReportScope, type ReportBookingSource } from '../../../../shared/aiReporting'
import { openingsByPeriod, type AccountOpening } from '../../../../shared/accountOpening'
import { OpeningCaption, OpeningMarker, OpeningTooltipLines } from '../../components/booking/AccountOpeningChart'
import { totalAccountBalance, type CashBalance } from '../../utils/accountBalance'
import { localIsoDate } from '../../../../shared/recurrence'
import { addDataChangedListener } from '../../utils/refresh'
import { useScrollToLatest } from '../../hooks/useScrollToLatest'
import { buildDashboardMonths, dashboardMonths, type MonthRow } from './dashboardPlusModel'
import './dashboardPlus.css'
import { useWorkYear } from '../../context/WorkYearContext'

const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const shortMonth = (key: string) => new Intl.DateTimeFormat('de-DE', { month: 'short' }).format(new Date(`${key}-01T12:00:00`))
const longMonth = (key: string) => new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' }).format(new Date(`${key}-01T12:00:00`))
const dateLabel = (date: string) => new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' }).format(new Date(`${date}T12:00:00`))
type Data = { snapshot: DashboardSnapshot; months: MonthRow[]; balances: CashBalance }
type Props = { membersEnabled?: boolean; generalProfile?: boolean; today: string; onTaskNavigate: (target: DashboardTaskTarget) => void; drafts?: Array<{ id: string; title: string }>; onOpenDraft?: (id: string) => void; onGoToBookings: (source?: ReportBookingSource) => void; onGoToInvoices: () => void; onGoToMembers: () => void; onGoToBudgets: () => void; onGoToBindings: () => void; onGoToAI: () => void; onGoToVoucher: (args: { voucherId: number; recordDate?: string | null }) => void }

function BalanceLine({ rows, openings }: { rows: MonthRow[]; openings: AccountOpening[] }) {
  const byMonth = openingsByPeriod(openings)
  const values = rows.map(row => row.balance)
  const id = useId().replace(/:/g, '')
  const min = Math.min(...values)
  const max = Math.max(...values)
  const points = values.map((value, index) => ({
    x: 400 * (index + 0.5) / values.length,
    y: max === min ? 76 : 122 - (value - min) / (max - min) * 100
  }))
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return null
  const line = points.map(({ x, y }) => `${x},${y}`)
  return <div className="dp-balance-chart"><svg viewBox="0 0 400 145" className="dp-balance-line" role="img" aria-label="Verlauf des gebuchten Gesamtbestands an den Monatsenden">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".25" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    <path d={`M${first.x},145 L${line.join(' L')} L${last.x},145 Z`} fill={`url(#${id})`} />
    <polyline points={line.join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <circle cx={last.x} cy={last.y} r="3.5" fill="currentColor" />
    {rows.map((row, index) => {
      const { x, y } = points[index]
      return <OpeningMarker key={row.month} entries={byMonth.get(row.month)} x={x} y={y} />
    })}
  </svg><div className="dp-balance-targets">{rows.map(row => <HoverTooltip key={row.month} className="dp-tooltip" content={<><strong>{longMonth(row.month)}</strong><span>Gebuchter Bestand <b>{money.format(row.balance)}</b></span><span>Monatssaldo <b>{money.format(row.net)}</b></span><OpeningTooltipLines entries={byMonth.get(row.month)} /></>}>{({ ref, props }) => <button type="button" ref={ref} {...props} aria-label={`${longMonth(row.month)}: Bestand ${money.format(row.balance)}`} />}</HoverTooltip>)}</div></div>
}

function ProgressRing({ value, label, caption, gauge = false }: { value: number; label: string; caption: string; gauge?: boolean }) {
  const fraction = Math.max(0, Math.min(value, 1))
  return <div className={`dp-ring${gauge ? ' dp-ring--gauge' : ''}`}>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle className="dp-ring-track" cx="100" cy="100" r="80" pathLength="100" fill="none" strokeWidth="9" strokeDasharray={gauge ? '75 25' : undefined} transform={`rotate(${gauge ? 135 : -90} 100 100)`} />
      <circle cx="100" cy="100" r="80" pathLength="100" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${fraction * (gauge ? 75 : 100)} 100`} transform={`rotate(${gauge ? 135 : -90} 100 100)`} />
    </svg><div><strong>{label}</strong><span>{caption}</span></div>
  </div>
}

export default function DashboardPlusView({ today: initialToday, generalProfile = false, membersEnabled = true, onTaskNavigate, drafts, onOpenDraft, onGoToBookings, onGoToInvoices, onGoToMembers, onGoToBudgets, onGoToBindings, onGoToAI, onGoToVoucher }: Props) {
  const workYear = useWorkYear()
  const [actualToday, setToday] = useState(initialToday)
  const today = workYear.activeYear && workYear.activeYear !== Number(actualToday.slice(0, 4)) ? `${workYear.activeYear}-12-31` : actualToday
  const [coverageMonth, setCoverageMonth] = useState(initialToday.slice(0, 7))
  useEffect(() => {
    const update = () => setToday(localIsoDate())
    update()
    const timer = window.setInterval(update, 60000)
    window.addEventListener('focus', update)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update) }
  }, [])
  const [tab, setTab] = useState<'overview' | 'activity'>('overview')
  const [range, setRange] = useState<3 | 6 | 12 | 'all'>('all')
  const [metric, setMetric] = useState<'income' | 'expense' | 'net'>('income')
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7))
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => addDataChangedListener(['vouchers', 'members', 'invoices', 'budgets', 'earmarks', 'settings', 'organizations'], () => setRevision(value => value + 1)), [])
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(false)
    Promise.all([
      window.api.reports.monthly({ from: workYear.movementsFrom, to: today, type: 'IN' }),
      window.api.reports.monthly({ from: workYear.movementsFrom, to: today, type: 'OUT' }),
      window.api.budgets.list({ includeArchived: true, year: workYear.activeYear }),
      window.api.reports.cashBalance({ to: today, movementsFrom: workYear.movementsFrom }),
      window.api.app.dashboardSnapshot({ from: '0001-01-01', to: today, today: actualToday })
    ]).then(([income, expense, budgets, balances, snapshot]) => {
      const first = defaultReportScope(today, [...snapshot.openings.map(opening => opening.date.slice(0, 7)), ...income.buckets.map(row => row.month), ...expense.buckets.map(row => row.month), ...budgets.rows.map(row => (row.startDate || `${row.year}-01-01`).slice(0, 7))]).from.slice(0, 7)
      const count = (Number(today.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(first.slice(5, 7)) + 1
      const keys = dashboardMonths(today, Math.max(12, count))
      // Retain configured openings, with movements scoped according to the working-year setting.
      const months = buildDashboardMonths(keys, income.buckets, expense.buckets, 0, snapshot.openings)
        .filter(row => !workYear.activeYear || row.month.startsWith(`${workYear.activeYear}-`))
      if (alive) setData({ snapshot, months, balances })
    }).catch(() => { if (alive) setError(true) }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [today, actualToday, revision, workYear.activeYear, workYear.movementsFrom])
  useEffect(() => { setCoverageMonth(today.slice(0, 7)); setSelectedMonth(today.slice(0, 7)) }, [today])
  const accounts = (data?.balances.accounts ?? []).filter(account => account.id > 0 || account.balance !== 0)
  const activeAccounts = accounts.filter(account => account.id > 0 && account.isActive !== 0)
  const months = (range === 'all' ? data?.months : data?.months.slice(-range)) || []
  const monthlyChartRef = useRef<HTMLDivElement>(null)
  useScrollToLatest(monthlyChartRef, `${tab}:${range}:${months.map(row => row.month).join(',')}`)
  const rangeLabel = range === 'all' ? workYear.activeYear ? `Arbeitsjahr ${workYear.activeYear}` : 'Gesamter Zeitraum' : `${range} Monate`
  const rangeFrom = `${months[0]?.month || today.slice(0, 7)}-01`
  const selected = months.find(row => row.month === selectedMonth) || months[months.length - 1]
  const current = data?.months[data.months.length - 1]
  const previous = data?.months[data.months.length - 2]
  const total = months.reduce((sum, row) => sum + row[metric], 0)
  const maxBar = Math.max(1, ...months.flatMap(row => [Math.abs(row[metric])]))
  const heading = metric === 'income' ? 'Einnahmen' : metric === 'expense' ? 'Ausgaben' : 'Saldo'
  const selectRange = (value: 3 | 6 | 12 | 'all') => { setRange(value); setSelectedMonth(today.slice(0, 7)) }
  const snapshot = data?.snapshot
  const membershipShare = snapshot?.members.total ? snapshot.members.active / snapshot.members.total : 0
  const covered = coverageMonth === 'period' ? { income: months.reduce((sum, row) => sum + row.income, 0), expense: months.reduce((sum, row) => sum + row.expense, 0), net: months.reduce((sum, row) => sum + row.net, 0) } : data?.months.find(row => row.month === coverageMonth) || current
  const coverage = covered && covered.expense > 0 ? covered.income / covered.expense : 0
  const overdueShare = snapshot?.invoices.open.remaining ? snapshot.invoices.overdue.remaining / snapshot.invoices.open.remaining : 0

  return <section className="dashboard-plus" aria-label="Dashboard">
    <header className="dp-page-heading"><div><h1>Dashboard</h1></div>{snapshot?.organization.logoDataUrl && <img className="dp-org-logo" src={snapshot.organization.logoDataUrl} alt="Organisationslogo" />}</header>
    <div className="dp-navigation"><div className="dp-segments" role="tablist" aria-label="Dashboardansicht" onKeyDown={event => {
      const tabs = ['overview', 'activity'] as const
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1] : tabs[(tabs.indexOf(tab) + (event.key === 'ArrowLeft' ? tabs.length - 1 : 1)) % tabs.length]
      setTab(next); document.getElementById(`dp-${next}-tab`)?.focus()
    }}>{(['overview', 'activity'] as const).map(value => <button key={value} role="tab" id={`dp-${value}-tab`} tabIndex={tab === value ? 0 : -1} aria-controls="dp-content" aria-selected={tab === value} onClick={() => setTab(value)}>{value === 'overview' ? 'Übersicht' : 'Letzte Aktionen'}</button>)}</div><div className="dp-segments dp-range" aria-label="Dashboard-Zeitraum">{([3, 6, 12, 'all'] as const).map(value => <button key={value} aria-pressed={range === value} onClick={() => selectRange(value)}>{value === 'all' ? 'Gesamt' : `${value}M`}</button>)}</div></div>
    {error ? <div className="dp-state" role="alert"><h2>Dashboard konnte nicht geladen werden</h2><p>Bitte versuche es erneut.</p><button className="btn" onClick={() => setRevision(value => value + 1)}>Erneut versuchen</button></div> : !data || !selected || !current || !snapshot ? <div className="dp-state" role="status">Dashboard wird geladen …</div> : <div id="dp-content" role="tabpanel" aria-labelledby={`dp-${tab}-tab`} aria-busy={loading}>
      {tab === 'activity' ? <DashboardRecentActivity table onGoToVoucher={onGoToVoucher} /> : <><DashboardTasks membersEnabled={membersEnabled} today={actualToday} generalProfile={generalProfile} drafts={drafts} onOpenDraft={onOpenDraft} onNavigate={onTaskNavigate} /><div className="dp-grid">
        {tab === 'overview' && <article className="dp-card dp-balance"><div className="dp-card-heading"><span className="dp-icon"><IconBuildingBank size={21} /></span><h2>{generalProfile ? 'Gebuchte Mittel' : 'Vereinsmittel'}</h2><span className="dp-currency">EUR</span></div><div className="dp-balance-value"><span>Gebuchter Gesamtbestand</span><strong>{money.format(totalAccountBalance(data.balances))}</strong><OpeningCaption entries={snapshot.openings} /><p>{current.net < 0 ? <IconArrowDownRight size={14} /> : <IconArrowUpRight size={14} />}{money.format(current.net)} <span>{today === actualToday ? 'im laufenden Monat' : 'im letzten angezeigten Monat'}</span></p></div><BalanceLine rows={months} openings={snapshot.openings} /><div className="dp-balance-caption">{rangeLabel} · Stand {dateLabel(today)}</div><footer><details className="dp-account-breakdown"><summary>Kontostände ({accounts.length})</summary>
          <dl>{accounts.map(account => <div key={account.id}><dt>{account.id === 0 ? 'Ohne Konto' : account.name}{account.isActive === 0 && ' (archiviert)'}</dt><dd>{money.format(account.balance)}</dd></div>)}</dl>
        </details><button onClick={() => onGoToBookings()}>Buchungen <IconArrowUpRight size={16} /></button></footer></article>}
        <article className="dp-card dp-monthly"><div className="dp-card-heading"><h2>Monatliche Entwicklung</h2><span className="dp-card-period">{rangeLabel}</span></div>
          <div className="dp-chart-summary"><div><strong>{money.format(total)}</strong><span>{heading} · {rangeLabel} · Stand {dateLabel(today)}</span></div>{tab === 'overview' && <div className="dp-metric-select">{(['income', 'expense', 'net'] as const).map(value => <button key={value} aria-pressed={metric === value} onClick={() => setMetric(value)}>{value === 'income' ? 'Einnahmen' : value === 'expense' ? 'Ausgaben' : 'Saldo'}</button>)}</div>}</div>
          <div ref={monthlyChartRef} className="dp-chart" aria-label="Monatswerte"><div className="dp-chart-grid" aria-hidden="true"><span>{money.format(maxBar)}</span><span>{money.format(maxBar / 2)}</span><span>0</span></div><div className="dp-bars" style={{ minWidth: months.length > 12 ? months.length * 46 : undefined }}>{months.map(row => <HoverTooltip key={row.month} className="dp-tooltip" content={<><strong>{longMonth(row.month)}</strong><span>Einnahmen <b>{money.format(row.income)}</b></span><span>Ausgaben <b>{money.format(row.expense)}</b></span><span>Saldo <b>{money.format(row.net)}</b></span>{row.month === actualToday.slice(0, 7) && <small>Laufender Monat bis {dateLabel(today)}</small>}</>}>{({ ref, props }) => <button ref={ref} {...props} className={`dp-month${row.month === actualToday.slice(0, 7) ? ' is-current' : ''}${row.month === selected.month ? ' is-selected' : ''}`} aria-pressed={row.month === selected.month} aria-label={`${longMonth(row.month)}: Einnahmen ${money.format(row.income)}, Ausgaben ${money.format(row.expense)}, Saldo ${money.format(row.net)}`} onClick={() => setSelectedMonth(row.month)}><span className="dp-bar-space">{[metric].map(value => <i key={value} className={`dp-bar dp-bar--${value}${row[value] < 0 ? ' is-negative' : ''}`} style={{ height: `${Math.abs(row[value]) / maxBar * 100}%`, minHeight: row[value] !== 0 ? 3 : 0 }} />)}</span><span className="dp-month-label">{shortMonth(row.month)}{row.month === actualToday.slice(0, 7) ? '*' : ''}</span></button>}</HoverTooltip>)}</div></div>
          <div className="dp-chart-legend"><span><i />{heading}{metric === 'net' && tab === 'overview' ? ' · Balkenhöhe = absoluter Betrag' : ''}</span><small>{today === actualToday ? `* Laufender Monat bis ${dateLabel(today)}` : `Stand ${dateLabel(today)}`}</small></div>
          <div className="dp-month-caption">{longMonth(selected.month)}{selected.month === actualToday.slice(0, 7) ? ' · bisher' : ''}</div><dl className="dp-month-facts"><div><dt>Einnahmen</dt><dd>{money.format(selected.income)}</dd></div><div><dt>Ausgaben</dt><dd>{money.format(selected.expense)}</dd></div><div><dt>Monatssaldo</dt><dd className={selected.net < 0 ? 'dp-negative' : 'dp-positive'}>{money.format(selected.net)}</dd></div></dl>
        </article>
        {tab === 'overview' && <>
          <article className="dp-card dp-coverage"><div className="dp-card-heading"><h2>Ausgaben gedeckt</h2><IconWallet size={18} /></div><select className="input dp-coverage-select" aria-label="Monat der Ausgabendeckung" value={coverageMonth} onChange={event => setCoverageMonth(event.target.value)}><option value="period">{rangeLabel}</option>{[...data.months].reverse().map(row => <option key={row.month} value={row.month}>{longMonth(row.month)}</option>)}</select><ProgressRing gauge value={coverage} label={(covered?.expense || 0) > 0 ? `${Math.round(coverage * 100)} %` : '—'} caption={(covered?.expense || 0) > 0 ? 'durch Einnahmen' : 'Keine Ausgaben'} /><p className="dp-card-note">{coverageMonth === 'period' ? rangeLabel : longMonth(coverageMonth)}{coverageMonth === actualToday.slice(0, 7) ? ' · bisher' : ''}</p><footer><span>{coverageMonth === 'period' ? 'Zeitraumsaldo' : 'Monatssaldo'}</span><strong className={(covered?.net || 0) < 0 ? 'dp-negative' : 'dp-positive'}>{money.format((covered?.net || 0))}</strong></footer></article>
          {!membersEnabled ? <article className="dp-card dp-members"><div className="dp-card-heading"><h2>Konten im Überblick</h2><small>Aktuell</small><IconBuildingBank size={18} /></div><div className="dp-members-body"><ProgressRing value={activeAccounts.length ? 1 : 0} label={String(activeAccounts.length)} caption="aktive Konten" /><div>{activeAccounts.map(account => <p key={account.id}>{account.name}</p>)}</div></div><footer><button onClick={() => onGoToBookings()}>Buchungen ansehen ↗</button></footer></article> : <article className="dp-card dp-members"><div className="dp-card-heading"><h2>{generalProfile ? 'Mitglieder' : 'Menschen im Verein'}</h2><small>Aktuell</small><IconUsers size={18} /></div><div className="dp-members-body"><ProgressRing value={membershipShare} label={String(snapshot.members.active)} caption={`von ${snapshot.members.total}`} /><div><h3>Aktive Mitglieder</h3><p>{snapshot.members.new} neu · {snapshot.members.paused} pausiert</p><span>{snapshot.tasks.dueMembershipFees.dueMembers ? `${snapshot.tasks.dueMembershipFees.dueMembers} mit fälligen Beiträgen` : 'Keine fälligen Beiträge'}</span></div></div><footer><button onClick={onGoToMembers}>Mitglieder ansehen <IconArrowUpRight size={16} /></button></footer></article>}
          <article className="dp-card dp-open"><div className="dp-card-heading"><h2>Offene Posten</h2><small>Aktuell</small><IconReceipt2 size={20} /></div><strong className="dp-open-value">{money.format(snapshot.invoices.open.remaining)}</strong><p className="dp-card-note">aus {snapshot.invoices.open.count} offenen Rechnungen / Forderungen</p><div className="dp-open-track" aria-hidden="true"><i style={{ flex: snapshot.invoices.open.remaining ? 1 - overdueShare : 0 }} /><i style={{ flex: overdueShare }} /></div><div className="dp-overdue"><span>{snapshot.invoices.overdue.count} überfällig</span><strong>{money.format(snapshot.invoices.overdue.remaining)}</strong></div><p className="dp-card-note">{snapshot.invoices.dueSoon.count} in den nächsten 5 Tagen fällig</p><footer><button onClick={onGoToInvoices}>Offene Posten prüfen <IconArrowUpRight size={16} /></button></footer></article>
        </>}
      </div>
      <FinanceKpiTable months={months} today={today} />
      <StackedMonthlyCard from={rangeFrom} to={today} months={months.map(row => row.month)} general={generalProfile} revision={revision} />
      <DashboardInsights from={rangeFrom} to={today} revision={revision} onBudgets={onGoToBudgets} onBindings={onGoToBindings} />
      </>}
      <DashboardAssistant from={rangeFrom} to={today} onSetup={onGoToAI} onSource={onGoToBookings} />
      <p className="dp-footnote">Gebuchte Werte bis {dateLabel(today)}.{workYear.movementsFrom && ` Bestände enthalten den Anfangsbestand und Bewegungen ab ${dateLabel(workYear.movementsFrom)}.`} Offene Posten sind nicht im Bestand enthalten.{previous && ` Vormonatssaldo: ${money.format(previous.net)}.`}</p>
    </div>}
  </section>
}

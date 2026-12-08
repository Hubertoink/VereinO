import { useEffect, useState } from 'react';
import { addDataChangedListener } from '../../utils/refresh'
import { IconLock } from '@tabler/icons-react'
import { financeUsage } from '../finance/financeModel'
import { readAssignmentPins } from '../../hooks/useSidebarAssignmentPins'
import { useWorkYear } from '../../context/WorkYearContext'
import { workYearRange } from '../../utils/workYear'

export type SidebarAssignmentKind = 'budget' | 'earmark'
type Entry = { id: number; name?: string | null; code?: string; year?: number; categoryName?: string | null; projectName?: string | null; isArchived?: number; isActive?: number; amountPlanned?: number; budget?: number | null; startDate?: string | null; endDate?: string | null; enforceTimeRange?: number; remaining?: number | null; loading?: boolean }
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const dateLabel = (date: string) => date.slice(0, 10).split('-').reverse().join('.')
const rangeLabel = (entry: Entry) => entry.startDate && entry.endDate ? `${dateLabel(entry.startDate)} – ${dateLabel(entry.endDate)}` : entry.startDate ? `ab ${dateLabel(entry.startDate)}` : entry.endDate ? `bis ${dateLabel(entry.endDate)}` : ''

export function SidebarRecentAssignments({ kind, onSelect }: { kind: SidebarAssignmentKind; onSelect: (kind: SidebarAssignmentKind, id: number) => void }) {
  const { activeYear } = useWorkYear()
  const [entries, setEntries] = useState<Entry[]>([])
  useEffect(() => {
    let disposed = false
    let request = 0
    const load = async () => {
      const current = ++request
      try {
        const result = kind === 'budget'
          ? await window.api.budgets.list({ includeArchived: false, year: activeYear })
          : await window.api.bindings.list({ activeOnly: true })
        if (disposed || current !== request) return
        const rows: Entry[] = result.rows
        const pins = await readAssignmentPins(kind, rows)
        if (disposed || current !== request) return
        const recent = rows.filter(entry => pins.includes(entry.id) && (kind === 'budget' ? !entry.isArchived : entry.isActive !== 0))
          .sort((a, b) => pins.indexOf(a.id) - pins.indexOf(b.id))
        setEntries(recent.map(entry => ({ ...entry, loading: true })))
        const enriched = await Promise.all(recent.map(async entry => {
          const plan = Number((kind === 'budget' ? entry.amountPlanned : entry.budget) ?? 0)
          try {
            const remaining = kind === 'budget'
              ? await window.api.budgets.usage({ budgetId: entry.id, ...workYearRange(activeYear) }).then(usage => financeUsage(plan > 0 ? usage.planned ?? plan : 0, usage.inflow, usage.spent, usage.opening).remaining)
              : await window.api.bindings.usage({ earmarkId: entry.id }).then(usage => plan > 0 || usage.opening ? financeUsage(usage.budget ?? plan, usage.allocated, usage.released, usage.opening).remaining : null)
            return { ...entry, remaining: Number.isFinite(remaining) ? remaining : null }
          } catch { return { ...entry, remaining: null } }
        }))
        if (!disposed && current === request) setEntries(enriched)
      } catch { if (!disposed && current === request) setEntries([]) }
    }
    const offChange = addDataChangedListener([kind === 'budget' ? 'budgets' : 'earmarks', 'vouchers', 'settings'], () => { void load() })
    const offSwitch = window.api.organizations.onSwitched(() => { setEntries([]); void load() })
    void load()
    return () => { disposed = true; offChange(); offSwitch?.() }
  }, [kind, activeYear])
  if (!entries.length) return null
  return <div className="sidebar-recent-assignments" role="group" aria-label={kind === 'budget' ? 'Aktuelle Budgets' : 'Aktuelle Zweckbindungen'}>
    {entries.map(entry => {
      const name = entry.name || entry.categoryName || entry.projectName || entry.code || `Budget ${entry.year || ''}`.trim()
      const range = rangeLabel(entry)
      const hasPlan = Number(kind === 'budget' ? entry.amountPlanned : entry.budget) > 0
      const showBalance = kind === 'budget' || hasPlan || entry.remaining != null
      const balance = entry.loading ? '…' : entry.remaining == null ? '—' : euro.format(entry.remaining)
      const balanceLabel = hasPlan ? 'Reststand' : 'Saldo'
      const balanceDescription = !showBalance ? '' : entry.loading ? `${balanceLabel} wird geladen` : entry.remaining == null ? `${balanceLabel} nicht verfügbar` : hasPlan ? `Rest zum Plan: ${balance}` : `Saldo (Einnahmen − Ausgaben): ${balance}`
      return <button type="button" key={entry.id} className="sidebar-recent-assignment" onClick={() => onSelect(kind, entry.id)} title={[`Buchungen zu ${name} anzeigen`, balanceDescription, range ? `${range}${entry.enforceTimeRange ? ' · verbindlicher Zeitraum' : ' · unverbindlicher Zeitraum'}` : ''].filter(Boolean).join('\n')}>
        <span className="sidebar-assignment-heading"><span className="sidebar-assignment-name">{name}</span>{showBalance && <span className={`sidebar-assignment-balance${entry.remaining != null && entry.remaining < 0 ? ' is-negative' : ''}`} aria-label={balanceDescription}>{balance}</span>}</span>
        {range && <span className="sidebar-assignment-period">{entry.enforceTimeRange ? <IconLock size={12} aria-label="Verbindlicher Zeitraum" /> : null}<span>{range}</span></span>}
      </button>
    })}
  </div>
}

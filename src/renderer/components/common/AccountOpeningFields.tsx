import { useEffect, useId, useState } from 'react'
import type { OpeningAllocation } from '../../../../shared/accountOpening'
import { openingAllocationError } from '../../../../shared/accountOpening'
import type { OpeningDraft } from '../../utils/accountOpening'
import MoneyInput from './MoneyInput'

type Option = { id: number; label: string; active: boolean; start?: string | null; end?: string | null }
type Kind = OpeningAllocation['kind']
const labels = { budget: 'Budget', earmark: 'Zweckbindung' }
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })

export function OpeningAllocations({ value, amount, onChange }: { value: OpeningDraft; amount: number; onChange: (value: OpeningDraft) => void }) {
  const [choices, setChoices] = useState<Record<Kind, Option[]>>()
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const [budgets, bindings] = await Promise.all([
          window.api.budgets.list({ includeArchived: true }), window.api.bindings.list({})
        ])
        if (alive) setChoices({
          budget: budgets.rows.map(b => ({ id: b.id, label: `${b.year} · ${b.name || b.categoryName || b.projectName || b.primaryClassificationName || b.sphere}`,
            active: !b.isArchived, start: b.enforceTimeRange ? b.startDate || `${b.year}-01-01` : null, end: b.enforceTimeRange ? b.endDate || `${b.year}-12-31` : null })),
          earmark: bindings.rows.map(e => ({ id: e.id, label: [e.code, e.name].filter(Boolean).join(' · '),
            active: !!e.isActive, start: e.enforceTimeRange ? e.startDate : null, end: e.enforceTimeRange ? e.endDate : null }))
        })
      } catch { if (alive) setError(true) }
    }
    void load()
    return () => { alive = false }
  }, [retry])
  const allocations = value.allocations ?? []
  const replace = (kind: Kind, rows: OpeningAllocation[]) => onChange({ ...value, allocations: [...allocations.filter(row => row.kind !== kind), ...rows] })
  const limit = Math.abs(Math.round(amount * 100))
  const allocationError = openingAllocationError(allocations, limit)
  if (choices && !allocations.length && !choices.budget.some(o => o.active) && !choices.earmark.some(o => o.active)) {
    return <p className="helper">Zuordnungen werden verfügbar, sobald ein Budget oder eine Zweckbindung angelegt ist.</p>
  }
  return <section className="opening-assignments" aria-label="Zuordnungen">
    {error && <div role="alert">Zuordnungen konnten nicht geladen werden. <button type="button" className="btn ghost" onClick={() => { setError(false); setRetry(retry + 1) }}>Erneut versuchen</button></div>}
    {(['budget', 'earmark'] as const).map(kind => {
      const rows = allocations.filter(row => row.kind === kind)
      const options = choices?.[kind] ?? []
      const available = options.filter(o => o.active && (!value.date || ((!o.start || o.start <= value.date) && (!o.end || o.end >= value.date))))
      const remaining = limit - rows.reduce((sum, row) => sum + row.amountCents, 0)
      function update(index: number, patch: Partial<OpeningAllocation>) {
        replace(kind, rows.map((row, i) => i === index ? { ...row, ...patch } : row))
      }
      return <div key={kind} className="opening-assignment-group">
        <div className="quick-add-assignment-title">{labels[kind]}
          <button type="button" className="btn ghost" aria-label={labels[kind] + ' hinzufügen'} disabled={!available.some(o => !rows.some(row => row.id === o.id)) || rows.some(row => !row.id)}
            onClick={() => replace(kind, [...rows, { kind, id: 0, amountCents: Math.max(remaining, 0) }])}>+</button>
        </div>
        {rows.map((row, index) => <div key={index} className="opening-assignment-row">
          <select className="input" aria-label={`${labels[kind]} ${index + 1}`} value={row.id} onChange={event => update(index, { id: Number(event.target.value) })}>
            <option value={0}>{labels[kind]} wählen</option>
            {options.filter(o => o.id === row.id || (available.includes(o) && !rows.some(r => r.id === o.id))).map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          <span className="adorn-wrap"><MoneyInput className="input" aria-label={`${kind === 'budget' ? 'Budgetbetrag' : 'Zweckbindungsbetrag'} ${index + 1}`} value={row.amountCents / 100 || ''}
            onValueChange={n => update(index, { amountCents: Math.round((n ?? 0) * 100) })} /><span className="adorn-suffix">€</span></span>
          <button type="button" className="btn ghost" aria-label={`${labels[kind]} ${index + 1} entfernen`} onClick={() => replace(kind, rows.filter((_, i) => i !== index))}>×</button>
        </div>)}
        {rows.length > 0 && <small className="helper">Noch zuordenbar: {euro.format(remaining / 100)}</small>}
      </div>
    })}
    {allocationError && <small role="alert">{allocationError}</small>}
  </section>
}

export default function AccountOpeningFields({ value, onChange, readOnly = false }: { readOnly?: boolean; value: OpeningDraft; onChange: (value: OpeningDraft) => void }) {
  const id = useId()
  const amount = value.amount ? Number(value.amount.replace(',', '.')) : undefined
  return <>
    <div className="dialog-form-grid">
      <div className="field"><label htmlFor={id}>Anfangsbestand (€)</label><MoneyInput id={id} className="input" readOnly={readOnly} placeholder="0,00" value={amount} onValueChange={n => onChange({ ...value, amount: n == null ? '' : String(n).replace('.', ',') })} /></div>
      <div className="field"><label htmlFor={id + '-date'}>Stichtag</label><input id={id + '-date'} className="input" readOnly={readOnly} type="date" value={value.date} onChange={e => onChange({ ...value, date: e.target.value })} /></div>
    </div>
    {(!!amount || !!value.allocations?.length) && <OpeningAllocations value={value} amount={amount ?? 0} onChange={onChange} />}
  </>
}

import { useId } from 'react'
import type { OpeningAllocation } from '../../../../shared/accountOpening'
import { openingAllocationError } from '../../../../shared/accountOpening'
import type { OpeningDraft } from '../../utils/accountOpening'
import { useOpeningAllocationOptions } from '../../hooks/useOpeningAllocationOptions'
import MoneyInput from './MoneyInput'

type Kind = OpeningAllocation['kind']
const labels = { budget: 'Budget', earmark: 'Zweckbindung' }
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })

export function OpeningAllocations({ value, amount, onChange }: { value: OpeningDraft; amount: number; onChange: (value: OpeningDraft) => void }) {
  const { choices, error, reload } = useOpeningAllocationOptions()
  const allocations = value.allocations ?? []
  const replace = (kind: Kind, rows: OpeningAllocation[]) => onChange({ ...value, allocations: [...allocations.filter(row => row.kind !== kind), ...rows] })
  const limit = Math.abs(Math.round(amount * 100))
  const allocationError = openingAllocationError(allocations, limit)
  if (choices && !allocations.length && !choices.budget.some(o => o.active) && !choices.earmark.some(o => o.active)) {
    return <p className="helper">Zuordnungen werden verfügbar, sobald ein Budget oder eine Zweckbindung angelegt ist.</p>
  }
  return <section className="opening-assignments" aria-label="Zuordnungen">
    {error && <div role="alert">Zuordnungen konnten nicht geladen werden. <button type="button" className="btn ghost" onClick={reload}>Erneut versuchen</button></div>}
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

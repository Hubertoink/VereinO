import { useEffect, useState } from 'react'
import BookingPopupFrame from './BookingPopupFrame'
import type { BudgetModalValue } from './BudgetModal'
import { budgetForNewYear } from '../../utils/workYear'

export default function BudgetTemplatePicker({ year, onSelect, onClose }: { year: number; onSelect: (value: BudgetModalValue) => void; onClose: () => void }) {
  const [rows, setRows] = useState<Array<BudgetModalValue & { id: number }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let alive = true
    setLoading(true); setError('')
    void window.api.budgets.list({ year: year - 1, includeArchived: true }).then(result => { if (alive) setRows(result.rows) })
      .catch(() => { if (alive) setError('Budgets konnten nicht geladen werden.') }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [year, retry])
  return <BookingPopupFrame title={`Budget aus ${year - 1} übernehmen`} subtitle={`Neue Planung für ${year}`} variant="compact" onClose={onClose}>
    <p>Name, Farbe und Zuordnungen werden übernommen. Der Planbetrag startet bei 0 €. Buchungen und Restbeträge bleiben im Vorjahr. Prüfe anschließend den neuen Planbetrag und Zeitraum.</p>
    {loading ? <p role="status">Budgets werden geladen …</p> : error ? <div role="alert">{error}<button className="btn" onClick={() => setRetry(value => value + 1)}>Erneut versuchen</button></div> : <div style={{ display: 'grid', gap: 8 }}>
      {rows.length === 0 && <p>Für {year - 1} gibt es noch keine Budgets.</p>}
      {rows.map(row => <button className="btn" key={row.id} onClick={() => onSelect(budgetForNewYear(row, year))}>{row.name || row.categoryName || row.projectName || `Budget ${row.id}`}</button>)}
    </div>}
  </BookingPopupFrame>
}

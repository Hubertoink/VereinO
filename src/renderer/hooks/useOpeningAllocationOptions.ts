import { useEffect, useState } from 'react'
import type { OpeningAllocation } from '../../../shared/accountOpening'

type Option = { id: number; label: string; active: boolean; start?: string | null; end?: string | null }
type Kind = OpeningAllocation['kind']

export function useOpeningAllocationOptions(enabled = true) {
  const [choices, setChoices] = useState<Record<Kind, Option[]>>()
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!enabled) return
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
  }, [enabled, retry])
  function reload() {
    setError(false)
    setChoices(undefined)
    setRetry(previous => previous + 1)
  }
  useEffect(() => window.api.organizations?.onSwitched?.(reload), [])
  return { choices, error, reload }
}

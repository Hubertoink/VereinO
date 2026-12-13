import { useEffect, useMemo, useState } from 'react';
import { IconTags, IconX } from '@tabler/icons-react'
import AppIcon from '../common/AppIcon'
import FilterDropdown from './FilterDropdown'

export interface BatchAssignDropdownProps {
  earmarks: Array<{ id: number; code: string; name: string; color?: string | null }>
  tagDefs: Array<{ id: number; name: string; color?: string | null }>
  budgets: Array<{ id: number; label: string }>
  currentFilters: {
    paymentMethod?: 'BAR' | 'BANK'
    paymentAccountId?: number | null
    sphere?: 'IDEELL' | 'ZWECK' | 'VERMOEGEN' | 'WGB'
    primaryClassificationValueId?: number
    type?: 'IN' | 'OUT' | 'TRANSFER' | 'INTERNAL'
    from?: string
    to?: string
    q?: string
    earmarkId?: number
    budgetId?: number
    tag?: string
  }
  onApplied: (updated: number) => void
  notify: (type: 'info' | 'success' | 'error', text: string, duration?: number) => void
  tooltip?: string
}

type Mode = 'EARMARK' | 'TAGS' | 'BUDGET'

export default function BatchAssignDropdown({ tooltip, ...props }: BatchAssignDropdownProps) {
  return (
    <FilterDropdown
      trigger={<AppIcon icon={IconTags} size="action" />}
      title="Batch zuweisen"
      alignRight
      width={460}
      ariaLabel="Batch zuweisen"
      buttonTitle="Batch zuweisen"
      colorVariant="action"
      tooltip={tooltip}
    >
      <BatchAssignForm key={JSON.stringify(props.currentFilters)} {...props} />
    </FilterDropdown>
  )
}

export function BatchAssignForm({ earmarks, tagDefs, budgets, currentFilters, onApplied, notify, total }: Omit<BatchAssignDropdownProps, 'tooltip'> & { total?: number }) {
  const [mode, setMode] = useState<Mode>(earmarks.length ? 'EARMARK' : 'TAGS')
  const [earmarkId, setEarmarkId] = useState<number | ''>('')
  const [budgetId, setBudgetId] = useState<number | ''>('')
  const [onlyWithout, setOnlyWithout] = useState<boolean>(false)

  const [tagInput, setTagInput] = useState<string>('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  const [busy, setBusy] = useState(false)
  const [loadedCount, setLoadedCount] = useState<number | null>(null)
  const affectedCount = total ?? loadedCount
  const [loadingCount, setLoadingCount] = useState<boolean>(false)
  const [confirm, setConfirm] = useState<boolean>(false)

  const hasAnyFilter = Object.values(currentFilters).some(value => value != null && String(value).trim() !== '')

  const selectedEarmark = earmarks.find((e) => e.id === (typeof earmarkId === 'number' ? earmarkId : -1))

  const addTag = (t: string) => {
    const v = (t || '').trim()
    if (!v) return
    if (!selectedTags.some((x) => x.toLowerCase() === v.toLowerCase())) setSelectedTags((prev) => [...prev, v])
  }

  const removeTag = (name: string) => setSelectedTags((prev) => prev.filter((t) => t.toLowerCase() !== name.toLowerCase()))

  const tagsToApply = useMemo(() => {
    const pending = tagInput.split(',').map(tag => tag.trim()).filter(Boolean)
    return [...new Set([...selectedTags, ...pending])]
  }, [selectedTags, tagInput])

  useEffect(() => {
    if (total != null || !hasAnyFilter) return
    let alive = true
    ;(async () => {
      setLoadingCount(true)
      try {
        const res = await window.api.vouchers.list({
          limit: 1,
          offset: 0,
          ...currentFilters
        })
        if (alive) setLoadedCount(res.total)
      } catch {
        if (alive) setLoadedCount(null)
      } finally {
        if (alive) setLoadingCount(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [currentFilters, total, hasAnyFilter])

  const validate = (): string | null => {
    if (mode === 'EARMARK' && !earmarkId) return 'Bitte eine Zweckbindung wählen'
    if (mode === 'BUDGET' && !budgetId) return 'Bitte ein Budget wählen'
    if (mode === 'TAGS' && !tagsToApply.length) return 'Bitte mindestens einen Tag angeben'
    if (!hasAnyFilter) return 'Bitte mindestens einen Filter setzen (sonst würden alle Buchungen geändert)'
    return null
  }

  const batchFilters = () => ({
    paymentMethod: currentFilters.paymentMethod,
    paymentAccountId: currentFilters.paymentAccountId ?? undefined,
    sphere: currentFilters.sphere,
    primaryClassificationValueId: currentFilters.primaryClassificationValueId ?? undefined,
    type: currentFilters.type,
    from: currentFilters.from,
    to: currentFilters.to,
    q: currentFilters.q,
    tag: currentFilters.tag,
    filterEarmarkId: currentFilters.earmarkId,
    filterBudgetId: currentFilters.budgetId
  })

  const run = async () => {
    const err = validate()
    if (err) {
      notify('error', err)
      return
    }

    try {
      setBusy(true)

      const filters = batchFilters()
      const { vouchers } = window.api
      const { updated } = mode === 'EARMARK'
        ? await vouchers.batchAssignEarmark({ ...filters, earmarkId: Number(earmarkId), onlyWithout })
        : mode === 'BUDGET'
          ? await vouchers.batchAssignBudget({ ...filters, budgetId: Number(budgetId), onlyWithout })
          : await vouchers.batchAssignTags({ ...filters, tags: [tagsToApply[0], ...tagsToApply.slice(1)] })
      notify('success', `${updated} ${updated === 1 ? 'Buchung' : 'Buchungen'} aktualisiert`)
      setConfirm(false)
      onApplied(updated)
    } catch (e: any) {
      notify('error', e?.message || String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="filter-dropdown__mode">
        <button type="button" className={`btn ${mode === 'EARMARK' ? 'primary' : ''}`} onClick={() => { setMode('EARMARK'); setConfirm(false) }}>
          Zweckbindung
        </button>
        <button type="button" className={`btn ${mode === 'TAGS' ? 'primary' : ''}`} onClick={() => { setMode('TAGS'); setConfirm(false) }}>
          Tags
        </button>
        <button type="button" className={`btn ${mode === 'BUDGET' ? 'primary' : ''}`} onClick={() => { setMode('BUDGET'); setConfirm(false) }}>
          Budget
        </button>
      </div>

      {mode === 'EARMARK' && (
        <>
          <div className="filter-dropdown__field filter-dropdown__field--mt">
            <label className="filter-dropdown__label">Zweckbindung</label>
            <select className="input" aria-label="Zweckbindung" value={earmarkId} onChange={(e) => setEarmarkId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">— bitte wählen —</option>
              {earmarks.map((em) => (
                <option key={em.id} value={em.id}>
                  {em.code} – {em.name}
                </option>
              ))}
            </select>
            {selectedEarmark?.color && (
              <div className="filter-dropdown__hint">
                <span>Farbe:</span>
                <span className="filter-dropdown__color" title={selectedEarmark.color || ''} style={{ background: selectedEarmark.color || undefined }} />
              </div>
            )}
          </div>
          <label className="filter-dropdown__checkbox">
            <input type="checkbox" checked={onlyWithout} onChange={(e) => setOnlyWithout(e.target.checked)} />
            <span>Nur Buchungen ohne Zweckbindung</span>
          </label>
        </>
      )}

      {mode === 'BUDGET' && (
        <>
          <div className="filter-dropdown__field filter-dropdown__field--mt">
            <label className="filter-dropdown__label">Budget</label>
            <select className="input" aria-label="Budget" value={budgetId} onChange={(e) => setBudgetId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">— bitte wählen —</option>
              {budgets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>
          <label className="filter-dropdown__checkbox">
            <input type="checkbox" checked={onlyWithout} onChange={(e) => setOnlyWithout(e.target.checked)} />
            <span>Nur Buchungen ohne Budget</span>
          </label>
        </>
      )}

      {mode === 'TAGS' && (
        <>
          <div className="filter-dropdown__field filter-dropdown__field--mt">
            <label className="filter-dropdown__label">Tags hinzufügen</label>
            <input
              className="input"
              placeholder="Tags, kommasepariert …"
              aria-label="Tags hinzufügen"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && tagInput.trim()) {
                  e.preventDefault()
                  setSelectedTags(tagsToApply)
                  setTagInput('')
                }
              }}
            />
          </div>

          {selectedTags.length > 0 && (
            <div className="filter-dropdown__chips">
              {selectedTags.map((t) => {
                const def = tagDefs.find((td) => td.name.toLowerCase() === t.toLowerCase())
                return (
                  <span key={t} className="chip" style={{ background: def?.color || undefined, color: def?.color ? '#fff' : undefined }}>
                    {t}
                    <button className="chip-x" type="button" onClick={() => removeTag(t)} aria-label={`Tag ${t} entfernen`}>
                      <AppIcon icon={IconX} size="inline" />
                    </button>
                  </span>
                )
              })}
            </div>
          )}

          {tagDefs.length > 0 && (
            <div className="filter-dropdown__tag-pills">
              {tagDefs.map((t) => (
                <button type="button" key={t.id} className="btn" onClick={() => addTag(t.name)} style={{ background: t.color || 'var(--muted)', color: '#fff', border: 'none' }}>
                  {t.name}
                </button>
              ))}
            </div>
          )}

          <div className="filter-dropdown__hint">Tipp: Mit Enter hinzufügen.</div>
        </>
      )}

      <div className="filter-dropdown__info" role="status">
        {!hasAnyFilter ? 'Bitte zuerst mindestens einen Filter setzen.' : loadingCount ? 'Lade …' : affectedCount !== null
          ? `${affectedCount} Treffer auf allen Seiten. Stornierte Buchungen und Stornos bleiben unverändert.`
          : 'Trefferzahl konnte nicht geladen werden.'}
      </div>

      {!confirm ? (
        <div className="filter-dropdown__actions filter-dropdown__actions--end">
          <button
            className="btn primary"
            type="button"
            disabled={busy || loadingCount || !hasAnyFilter || !affectedCount}
            onClick={() => {
              const err = validate()
              if (err) {
                notify('error', err)
                return
              }
              setConfirm(true)
            }}
          >
            Übernehmen…
          </button>
        </div>
      ) : (
        <div className="filter-dropdown__confirm">
          <div className="filter-dropdown__confirm-text">
            {mode === 'TAGS' ? 'Tags hinzufügen' : mode === 'BUDGET' ? 'Budget zuweisen' : 'Zweckbindung zuweisen'}
            {mode !== 'TAGS' && !onlyWithout ? ' und bestehende Zuordnungen ersetzen' : ''}?
          </div>
          <div className="filter-dropdown__actions filter-dropdown__actions--end">
            <button className="btn" type="button" autoFocus onClick={() => setConfirm(false)} disabled={busy}>
              Abbrechen
            </button>
            <button className="btn primary" type="button" onClick={run} disabled={busy || loadingCount || !hasAnyFilter || !affectedCount}>
              Ja
            </button>
          </div>
        </div>
      )}
    </>
  )
}

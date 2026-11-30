import ResponsiveSearch from '../../components/common/ResponsiveSearch'
import ModalHeader from '../../components/ModalHeader'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconArchive, IconChevronsDown, IconChevronsUp, IconPlus } from '@tabler/icons-react'
import AppIcon from '../../components/common/AppIcon'
import { addDataChangedListener } from '../../utils/refresh'
import BudgetTiles from '../../components/tiles/BudgetTiles'
import BudgetModal from '../../components/modals/BudgetModal'
import { useWorkYear } from '../../context/WorkYearContext'
import { workYearRange } from '../../utils/workYear'
import BudgetTemplatePicker from '../../components/modals/BudgetTemplatePicker'

type Budget = {
  id: number
  year: number
  sphere: 'IDEELL' | 'ZWECK' | 'VERMOEGEN' | 'WGB'
  primaryClassificationValueId?: number | null
  primaryClassificationName?: string | null
  categoryId: number | null
  projectId: number | null
  earmarkId: number | null
  amountPlanned: number
  name?: string | null
  categoryName?: string | null
  projectName?: string | null
  startDate?: string | null
  endDate?: string | null
  color?: string | null
  isArchived?: number
  enforceTimeRange?: number
}

type BudgetEdit = {
  id?: number
  year: number
  sphere: 'IDEELL' | 'ZWECK' | 'VERMOEGEN' | 'WGB'
  primaryClassificationValueId?: number | null
  categoryId?: number | null
  projectId?: number | null
  earmarkId?: number | null
  amountPlanned: number
  name?: string | null
  categoryName?: string | null
  projectName?: string | null
  startDate?: string | null
  endDate?: string | null
  color?: string | null
  isArchived?: number
  enforceTimeRange?: number
}

export default function BudgetsView({
  onGoToBookings,
  notify
}: {
  onGoToBookings: (budgetId: number) => void
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number) => void
}) {
  const workYear = useWorkYear()
  const yearRange = workYearRange(workYear.activeYear)
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [allBudgets, setAllBudgets] = useState<Budget[]>([])
  const [editBudget, setEditBudget] = useState<BudgetEdit | null>(null)
  const [copyFromPreviousYear, setCopyFromPreviousYear] = useState(false)
  useEffect(() => { setCopyFromPreviousYear(false); setEditBudget(null) }, [workYear.year])
  const [archiveConfirm, setArchiveConfirm] = useState<Budget | null>(null)
  const [q, setQ] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const eurFmt = useMemo(() => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }), [])



  const loadRequest = useRef(0)
  const loadBudgets = useCallback(async () => {
    const request = ++loadRequest.current
    try {
      const result = await window.api.budgets.list({ includeArchived: true, year: workYear.activeYear })
      if (request !== loadRequest.current) return
      setAllBudgets(result.rows)
      setBudgets(showArchived ? result.rows : result.rows.filter(row => !row.isArchived))
    } catch { if (request === loadRequest.current) notify('error', 'Budgets konnten nicht geladen werden.') }
  }, [showArchived, workYear.activeYear, notify])

  useEffect(() => {
    setBudgets([]); setAllBudgets([])
    void loadBudgets()
    const onChanged = () => loadBudgets()
    const off = addDataChangedListener(['budgets', 'vouchers'], onChanged)
    return () => { loadRequest.current++; off() }
  }, [loadBudgets])

  const archivedCount = useMemo(() => allBudgets.filter((b) => b.isArchived).length, [allBudgets])

  const handleSaved = async () => {
    notify('success', 'Budget gespeichert')
    await loadBudgets()
    setEditBudget(null)
  }

  const visibleBudgets = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return budgets
    return budgets.filter((b) => {
      const parts = [
        String(b.year),
        b.name ?? '',
        b.categoryName ?? '',
        b.projectName ?? '',
        b.startDate ?? '',
        b.endDate ?? ''
      ]
      return parts.join(' ').toLowerCase().includes(needle)
    })
  }, [budgets, q])

  const sortedVisibleBudgets = visibleBudgets

  async function doArchive(b: Budget) {
    const nextArchived = !b.isArchived
    await (window as any).api?.budgets.upsert?.({
      id: b.id,
      year: b.year,
      sphere: b.sphere,
      primaryClassificationValueId: b.primaryClassificationValueId ?? null,
      amountPlanned: b.amountPlanned,
      name: b.name ?? null,
      categoryName: b.categoryName ?? null,
      projectName: b.projectName ?? null,
      startDate: b.startDate ?? null,
      endDate: b.endDate ?? null,
      color: b.color ?? null,
      isArchived: nextArchived,
      categoryId: b.categoryId ?? null,
      projectId: b.projectId ?? null,
      earmarkId: b.earmarkId ?? null,
      enforceTimeRange: !!b.enforceTimeRange
    })
    notify('success', nextArchived ? 'Budget archiviert' : 'Budget wiederhergestellt')
    setArchiveConfirm(null)
    await loadBudgets()
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="budget-management-surface" style={{ padding: 12 }}>
        <div className="management-page-heading">
          <h1>Budgets</h1>
        </div>

        <div className="management-search-toolbar">
          <ResponsiveSearch wide value={q} onChange={setQ} placeholder="Suche (Name, Kategorie, Projekt, Jahr, Zeitraum)" label="Budgets durchsuchen" />
          <button
            className="btn primary btn-with-icon"
            onClick={() =>
              setEditBudget({
                year: workYear.enabled ? workYear.year : new Date().getFullYear(),
      sphere: 'IDEELL',
      primaryClassificationValueId: null,
                amountPlanned: 0,
                categoryId: null,
                projectId: null,
                earmarkId: null,
                isArchived: 0,
                enforceTimeRange: 0
              })
            }
          >
            <AppIcon icon={IconPlus} size="control" />Neu
          </button>
          <div className="helper">{sortedVisibleBudgets.length} von {budgets.length}</div>
          {workYear.enabled && <button className="btn" onClick={() => setCopyFromPreviousYear(true)}>Aus Vorjahr übernehmen…</button>}
        </div>

      </div>

      {/* Budget Tiles */}
      <BudgetTiles
        from={yearRange.from || undefined}
        to={yearRange.to || undefined}
        onArchive={b => setArchiveConfirm(b as Budget)}
        budgets={sortedVisibleBudgets}
        eurFmt={eurFmt}
        compact
        sortable
        onEdit={(b) =>
          setEditBudget({
            id: b.id,
            year: b.year,
            sphere: b.sphere,
            primaryClassificationValueId: b.primaryClassificationValueId ?? null,
            categoryId: b.categoryId ?? null,
            projectId: b.projectId ?? null,
            earmarkId: b.earmarkId ?? null,
            amountPlanned: b.amountPlanned,
            name: b.name ?? null,
            categoryName: b.categoryName ?? null,
            projectName: b.projectName ?? null,
            startDate: b.startDate ?? null,
            endDate: b.endDate ?? null,
            color: b.color ?? null,
            isArchived: (b as any).isArchived ?? 0,
            enforceTimeRange: b.enforceTimeRange ?? 0
          })
        }
        onGoToBookings={onGoToBookings}
      />

      {/* Edit Modal */}
      {copyFromPreviousYear && <BudgetTemplatePicker year={workYear.year} onClose={() => setCopyFromPreviousYear(false)} onSelect={value => { setCopyFromPreviousYear(false); setEditBudget(value) }} />}
      {editBudget && (
        <BudgetModal value={editBudget as any} onClose={() => setEditBudget(null)} onSaved={handleSaved} />
      )}

      {/* Archive Confirm Modal */}
      {archiveConfirm && (
        <div className="modal-overlay" onClick={() => setArchiveConfirm(null)} role="dialog" aria-modal="true">
          <div className="modal modal-inset-header" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <ModalHeader
              title={<>{archiveConfirm.isArchived ? 'Budget wiederherstellen?' : 'Budget archivieren?'}</>}
              onClose={() => setArchiveConfirm(null)}
              closeLabel="Schließen"
              closeOnEscape={false}
            />
            <p style={{ margin: '0 0 16px' }}>
              {archiveConfirm.isArchived
                ? <>Möchtest du <strong>{archiveConfirm.name || `#${archiveConfirm.id}`}</strong> wieder aktivieren?</>
                : <>Möchtest du <strong>{archiveConfirm.name || `#${archiveConfirm.id}`}</strong> ins Archiv verschieben? Archivierte Budgets werden standardmäßig ausgeblendet.</>}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setArchiveConfirm(null)}>Abbrechen</button>
              <button className="btn primary btn-with-icon" onClick={() => doArchive(archiveConfirm)}>
                <AppIcon icon={archiveConfirm.isArchived ? IconChevronsUp : IconChevronsDown} size="inline" />
                {archiveConfirm.isArchived ? 'Wiederherstellen' : 'Archivieren'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating archive toggle */}
      {archivedCount > 0 && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: 'var(--surface)',
            borderRadius: 10,
            padding: '10px 16px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            zIndex: 100
          }}
          title={showArchived ? 'Archivierte ausblenden' : 'Archivierte anzeigen'}
        >
          <span style={{ color: 'var(--text-dim)' }}><AppIcon icon={IconArchive} size="action" /></span>
          <span style={{ fontSize: 'var(--type-small-text)', color: 'var(--text-dim)' }}>{archivedCount} archiviert</span>
          <label className="label-row" style={{ cursor: 'pointer' }}>
            <input type="checkbox" className="toggle" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          </label>
        </div>
      )}
    </div>
  )
}

import { BookingClassificationBadges, openingsInPeriod } from '../../components/booking/BookingBreakdown'
import type { BookingBreakdownRow } from '../../../../shared/bookingBreakdown'
import BookingBalanceStat from '../../components/booking/BookingBalanceStat'
import BookingAccountHeading from '../../components/booking/BookingAccountHeading'
import { useWorkYear } from '../../context/WorkYearContext'
import { workYearRange } from '../../utils/workYear'
import YearRangeSelect from '../../components/common/YearRangeSelect'
import { accountPositionAt, type CashBalance } from '../../utils/accountBalance'
import OpeningBalanceRows from '../../components/booking/OpeningBalanceRows'
import CategoryIcon from '../../components/common/CategoryIcon'
import ResponsiveSearch from '../../components/common/ResponsiveSearch'
import ModalHeader from '../../components/ModalHeader'
import '../../components/booking/bookingTable.css'
import PartyName from '../../components/common/PartyName'
import RecentBookingsDropdown from './RecentBookingsDropdown'
import DateFilterInput from '../../components/common/DateFilterInput'
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { IconCalendar, IconTag, IconCategory, IconDots, IconArrowDown, IconArrowUp, IconArrowsExchange, IconChevronLeft, IconChevronsLeft, IconCopy, IconWallet, IconTargetArrow, IconChevronRight, IconFilter, IconPaperclip, IconPencil, IconPlus, IconReceipt2, IconSearch, IconTrash, IconX } from '@tabler/icons-react'
import AttachmentsModal from '../../components/modals/AttachmentsModal'
import VoucherInfoModal from '../../components/modals/VoucherInfoModal'
import BookingDetailPopover from '../../components/booking/BookingDetailPopover'
import { BatchAssignForm } from '../../components/dropdowns/BatchAssignDropdown'
import InvoiceBatchControl from '../../components/InvoiceBatchControl'
import ReceiptThumbnail, { type ReceiptPreviewCache } from '../../components/ReceiptThumbnail'
import { addDataChangedListener, dispatchDataChanged } from '../../utils/refresh'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { IconBank, IconCash, IconPayPal } from '../../utils/icons'
import { getContrastTextColor, resolveTagDisplayColor } from '../../utils/tagColors'
import { calendarDays, isoDate, kinds, monthRange, mutationBlock, paymentLabel, signedAmount, similarQuery, spheres, type BookingPlusRow } from './bookingPlusHelpers'
import './bookingsPlus.css'

function BatchAssignAction({ children }: { children: React.ReactNode }) {
    const [expanded, setExpanded] = useState(false)
    const section = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => {
        if (expanded) section.current?.scrollIntoView({ block: 'nearest' })
    }, [expanded])
    return <div ref={section} className="bp-batch-assign">
        <button type="button" className="btn ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            <IconTag size={15} />Batch zuweisen<IconChevronRight size={14} />
        </button>
        {expanded && <div className="bp-batch-form">{children}</div>}
    </div>
}

type Props = {
    yearsAvail?: number[]
    onResetFilters: () => void
    calendarSelection: { month: string; from: string; to: string }
    onCalendarSelectionChange: (selection: { month: string; from: string; to: string }) => void
    onFilterChange?: (key: keyof Filter, value: string) => void
    externalFilters?: Partial<Filter>
    globalPeriod?: boolean
    jumpRevision?: number
    flashId?: number | null
    showBookingDraftTabs?: boolean
    bookingDraftTabs?: Array<{ id: string; label: string; title: string; type: 'IN' | 'OUT' | 'TRANSFER' | 'INTERNAL'; isActive: boolean; isDetached?: boolean }>
    onOpenBookingDraft?: (id: string) => void
    onCloseBookingDraft?: (id: string) => void
    fmtDate: (date: string) => string
    showCreationActions?: boolean
    onNewBooking: () => void
    onEditBooking: (row: BookingPlusRow) => void | Promise<void>
    bookingEntryPresentation: 'modal' | 'flyout' | 'detached'
    onNewInvoice: React.ComponentProps<typeof InvoiceBatchControl>['onNewInvoice']
    onReviewInvoice: (id: number) => void
    notify: (type: 'info' | 'success' | 'error', message: string) => void
    paymentAccounts: Array<{ openingDate?: string | null; openingCents?: number | null; id: number; name: string; kind?: BookingPlusRow['paymentAccountKind']; color?: string | null }>
    budgets: Array<{ id: number; label: string; color?: string | null }>
    earmarks: Array<{ id: number; code: string; name: string; color?: string | null }>
    tagDefs: Array<{ id: number; name: string; color?: string | null }>
    allowVoucherDeletion: boolean
    closedUntil?: string | null
    generalProfile: boolean
}
type Filter = { q: string; from: string; to: string; type: string; sphere: string; classification: string; account: string; budget: string; earmark: string; tag: string }
const emptyFilters: Filter = { q: '', from: '', to: '', type: '', sphere: '', classification: '', account: '', budget: '', earmark: '', tag: '' }
const kindFilterColors: Partial<Record<keyof typeof kinds, string>> = { IN: '#237d49', OUT: '#ad414b' }
const sphereFilterColors: Record<keyof typeof spheres, string> = { IDEELL: '#7751b8', ZWECK: '#087e8b', VERMOEGEN: '#a86612', WGB: '#a53970' }
const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const signedMoney = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' })
const prettyDate = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })
const limit = 20

export default function BookingsPlusView({ globalPeriod, yearsAvail = [], showCreationActions = true, onFilterChange, calendarSelection, onCalendarSelectionChange, externalFilters, jumpRevision, flashId, showBookingDraftTabs, bookingDraftTabs = [], onOpenBookingDraft, onCloseBookingDraft, fmtDate, onNewBooking, onEditBooking, bookingEntryPresentation, onNewInvoice, onReviewInvoice, notify, paymentAccounts, budgets, earmarks, tagDefs, allowVoucherDeletion, closedUntil, generalProfile }: Props) {
    const draftTabsRef = useRef<HTMLDivElement>(null)
    const activeDraftId = bookingDraftTabs.find(draft => draft.isActive)?.id
    useEffect(() => {
        const strip = draftTabsRef.current
        const active = strip?.querySelector<HTMLElement>('.booking-draft-tab--active')
        if (!strip || !active) return
        const container = strip.getBoundingClientRect(), tab = active.getBoundingClientRect()
        if (tab.right > container.right) strip.scrollLeft += tab.right - container.right
        else if (tab.left < container.left) strip.scrollLeft -= container.left - tab.left
    }, [activeDraftId, bookingDraftTabs.length, showBookingDraftTabs])
    const workYear = useWorkYear()
    const activeYear = globalPeriod ? undefined : workYear.activeYear
    const [localFilters, setFilters] = useState<Filter>(() => ({ ...emptyFilters, ...externalFilters, from: calendarSelection.from, to: calendarSelection.to }))
    const filters = { ...localFilters, ...workYearRange(activeYear, localFilters.from, localFilters.to) }
    const [stornoPairIds, setStornoPairIds] = useState<[number, number] | null>(null)
    const q = useDebouncedValue(filters.q.trim(), 250)
    const batchNotify = useCallback((type: 'info' | 'success' | 'error' | 'warn', message: string) => notify(type === 'warn' ? 'info' : type, message), [notify])
    const [classifications, setClassifications] = useState<Array<{ id: number; name: string; color?: string | null }>>([])
    useEffect(() => {
        let alive = true
        if (generalProfile) void window.api.classifications.primary.list().then(result => { if (alive) setClassifications(result.values) }).catch(() => { if (alive) notify('error', 'Kategorien konnten nicht geladen werden.') })
        return () => { alive = false }
    }, [generalProfile, notify])
    const [month, setMonth] = useState(() => activeYear ? `${activeYear}-${calendarSelection.month.slice(5)}` : calendarSelection.month)
    const lastJumpRevision = useRef(jumpRevision)
    useEffect(() => {
        onCalendarSelectionChange({ month, from: filters.from, to: filters.to })
    }, [month, filters.from, filters.to, onCalendarSelectionChange])
    const [receiptDays, setReceiptDays] = useState<Set<string>>(new Set())
    const [calendarState, setCalendarState] = useState<'loading' | 'ready' | 'error'>('loading')
    const [moreFiltersOpen, setMoreFiltersOpen] = useState(false)
    const [allTagsOpen, setAllTagsOpen] = useState(false)
    const [page, setPage] = useState(1)
    const [sortBy, setSortBy] = useState<'date' | 'description' | 'payment' | 'gross'>('date')
    const [sort, setSort] = useState<'DESC' | 'ASC'>('DESC')
    const [rows, setRows] = useState<BookingPlusRow[]>([])
    const [reimbursementIds, setReimbursementIds] = useState<Set<number>>(new Set())
    useEffect(() => {
        let active = true
        const load = () => { void window.api.reimbursements.linkedVoucherIds().then(ids => { if (active) setReimbursementIds(new Set(ids)) }).catch(() => { if (active) setReimbursementIds(new Set()) }) }
        load()
        const unsubscribe = addDataChangedListener(['reimbursements', 'vouchers'], load)
        return () => { active = false; unsubscribe() }
    }, [])
    const [total, setTotal] = useState(0)
    const [summary, setSummary] = useState<{ openingPurposes?: BookingBreakdownRow[]; breakdown?: BookingBreakdownRow[]; classifications?: { key: string; color?: string | null; gross: number }[]; openingFilters?: React.ComponentProps<typeof OpeningBalanceRows>['filters']; byType: Array<{ key: string; gross: number }>; accounts?: { accountId: number | null; key: string; bookingNet?: number; color?: string | null }[]; cutoff?: string; accountId?: number } | null>(null)
    const [position, setPosition] = useState<{ cutoff: string; movementsFrom?: string; balances: CashBalance } | null>(null)
    const [selected, setSelected] = useState<BookingPlusRow | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [revision, setRevision] = useState(0)
    const [detailOpen, setDetailOpen] = useState(false)
    const [metaEditing, setMetaEditing] = useState(false)
    const metaEditingRef = useRef(false)
    metaEditingRef.current = metaEditing
    const [infoOpen, setInfoOpen] = useState(false)
    const [attachments, setAttachments] = useState<BookingPlusRow | null>(null)
    const [confirm, setConfirm] = useState<BookingPlusRow | null>(null)
    const confirmRef = useRef<HTMLDivElement>(null)
    const cancelConfirmRef = useRef<HTMLButtonElement>(null)
    const [busy, setBusy] = useState(false)
    useEffect(() => {
        if (!confirm) return
        const previous = document.activeElement as HTMLElement | null
        cancelConfirmRef.current?.focus()
        return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }) }
    }, [confirm])
    const [similarTo, setSimilarTo] = useState<BookingPlusRow | null>(null)
    const [similarRows, setSimilarRows] = useState<BookingPlusRow[]>([])
    const [similarLoading, setSimilarLoading] = useState(false)
    const [similarError, setSimilarError] = useState('')
    const cache = useRef<ReceiptPreviewCache>(new Map())
    const lastRowButton = useRef<HTMLElement | null>(null)
    const inspector = useRef<HTMLElement | null>(null)
    const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1250px)').matches)
    useEffect(() => {
        const media = window.matchMedia('(max-width: 1250px)')
        const changed = () => { setNarrow(media.matches); setDetailOpen(false) }
        media.addEventListener('change', changed)
        return () => media.removeEventListener('change', changed)
    }, [])
    useEffect(() => {
        if (!externalFilters || lastJumpRevision.current === jumpRevision) return
        lastJumpRevision.current = jumpRevision
        setStornoPairIds(null)
        setFilters({ ...emptyFilters, ...externalFilters }); setPage(1)
        if (externalFilters.from) setMonth(externalFilters.from.slice(0, 7))
        setSelected(null); setMetaEditing(false); setSimilarTo(null)
    }, [externalFilters, jumpRevision])
    useEffect(() => {
        if (!flashId) return
        const target = rows.find(row => row.id === flashId)
        if (target) { setSelected(target); setDetailOpen(true) }
    }, [flashId, rows])
    const update = (key: keyof Filter, value: string) => { setStornoPairIds(null); onFilterChange?.(key, value); setFilters(current => ({ ...current, [key]: value })); setPage(1) }
    const refresh = useCallback(() => { cache.current.clear(); setRevision(value => value + 1) }, [])
    useEffect(() => addDataChangedListener(['vouchers'], refresh), [refresh])
    useEffect(() => window.api.organizations.onSwitched(() => {
        setStornoPairIds(null)
        setFilters(emptyFilters); setMonth(isoDate(new Date()).slice(0, 7)); setPage(1); setRows([]); setSummary(null); setPosition(null); setTotal(0); setSelected(null); setDetailOpen(false)
        setInfoOpen(false); setMetaEditing(false); setAttachments(null); setConfirm(null); setSimilarTo(null); refresh()
    }), [refresh])
    useEffect(() => {
        let alive = true
        setReceiptDays(new Set()); setCalendarState('loading')
        void (async () => {
            const days = new Set<string>()
            let offset = 0
            while (alive) {
                const result = await window.api.vouchers.list({ ...monthRange(month), limit: 100, offset, sort: 'ASC' })
                if (!alive) return
                result.rows.forEach(row => days.add(row.date.slice(0, 10)))
                offset += result.rows.length
                if (!result.rows.length || offset >= result.total) break
            }
            if (alive) { setReceiptDays(days); setCalendarState('ready') }
        })().catch(() => { if (alive) setCalendarState('error') })
        return () => { alive = false }
    }, [month, revision])
    const visibleMonthRange = monthRange(month)
    const monthSelected = filters.from === visibleMonthRange.from && filters.to === visibleMonthRange.to
    const yearRange = workYearRange(activeYear)
    const allDates = filters.from === yearRange.from && filters.to === yearRange.to
    const fullMonth = filters.from.endsWith('-01') && monthRange(filters.from.slice(0, 7)).to === filters.to
    const monthBadge = fullMonth ? new Date(`${filters.from}T12:00:00`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }) : ''
    const clearDates = () => {
        setStornoPairIds(null)
        setFilters(current => ({ ...current, from: '', to: '' }))
        onFilterChange?.('from', '')
        onFilterChange?.('to', '')
        setPage(1)
    }
    const selectMonth = () => { setStornoPairIds(null); if (monthSelected) clearDates(); else { setFilters(current => ({ ...current, ...visibleMonthRange })); setPage(1) } }
    const payload = useMemo(() => stornoPairIds ? { voucherIds: stornoPairIds } : ({
        q: q || undefined, from: filters.from || undefined, to: filters.to || undefined,
        type: (filters.type || undefined) as BookingPlusRow['type'] | undefined,
        sphere: !generalProfile ? (filters.sphere || undefined) as BookingPlusRow['sphere'] | undefined : undefined,
        primaryClassificationValueId: generalProfile && filters.classification ? Number(filters.classification) : undefined,
        paymentAccountId: filters.account ? Number(filters.account) : undefined,
        budgetId: filters.budget ? Number(filters.budget) : undefined,
        earmarkId: filters.earmark ? Number(filters.earmark) : undefined,
        tag: filters.tag || undefined
    }), [stornoPairIds, q, filters.from, filters.to, filters.type, filters.sphere, filters.account, filters.budget, filters.earmark, filters.tag, filters.classification, generalProfile])
    const invalidRange = !!(filters.from && filters.to && filters.from > filters.to)
    const today = isoDate(new Date())
    const balanceCutoff = !stornoPairIds && !payload.q && !payload.type && !payload.sphere && !payload.primaryClassificationValueId &&
        !payload.budgetId && !payload.earmarkId && !payload.tag && !invalidRange ? filters.to || today : undefined
    useEffect(() => {
        let alive = true
        if (balanceCutoff) {
            void window.api.reports.cashBalance({ includeEarmarks: true, to: balanceCutoff, movementsFrom: workYear.movementsFrom }).then(balances => {
                if (alive) setPosition({ cutoff: balanceCutoff, movementsFrom: workYear.movementsFrom, balances })
            }).catch((cause: unknown) => { if (alive) { setPosition(null); console.error('Kontostand konnte nicht geladen werden.', cause) } })
        }
        return () => { alive = false }
    }, [balanceCutoff, revision, workYear.movementsFrom])
    useEffect(() => {
        let alive = true
        if (invalidRange) { setLoading(false); return }
        setLoading(true); setError('')
        void Promise.all([
            window.api.vouchers.list({ ...payload, limit, offset: (page - 1) * limit, sort, sortBy }),
            window.api.reports.summary({ ...payload, breakdownBasis: 'voucher' })
        ]).then(([result, totals]) => {
            if (!alive) return
            const last = Math.max(1, Math.ceil(result.total / limit))
            if (page > last) { setPage(last); return }
            setRows(result.rows); setTotal(result.total)
            setSummary({
                openingFilters: !stornoPairIds && !payload.type && !payload.sphere && !payload.primaryClassificationValueId && !payload.tag ? payload : undefined,
                openingPurposes: totals.openingPurposes,
                breakdown: totals.breakdown,
                classifications: totals.classificationProfile === 'GENERAL' ? totals.byPrimaryClassification : totals.bySphere,
                byType: !stornoPairIds ? totals.byType : ['IN', 'OUT'].map(key => ({ key, gross: result.rows.filter(row => row.type === key).reduce((sum, row) => sum + row.grossAmount, 0) })),
                accounts: totals?.byPaymentAccount?.filter(a => !payload.paymentAccountId || a.accountId === payload.paymentAccountId || a.bookingNet),
                cutoff: balanceCutoff, accountId: payload.paymentAccountId
            })
            setSelected(current => metaEditingRef.current && current ? current : result.rows.find(row => row.id === current?.id) || result.rows[0] || null)
        }).catch((cause: unknown) => { if (alive) { console.error('Buchungen Plus: Laden fehlgeschlagen', cause); setError(String(cause).includes('sortBy') ? 'Die laufende App unterstützt diese Sortierung noch nicht. Bitte VereinO vollständig neu starten.' : 'Buchungen konnten nicht geladen werden. Bitte erneut versuchen.') } }).finally(() => { if (alive) setLoading(false) })
        return () => { alive = false }
    }, [payload, page, sort, sortBy, revision, invalidRange, stornoPairIds, balanceCutoff])
    useEffect(() => {
        if (!similarTo) return
        let alive = true
        setSimilarLoading(true); setSimilarError(''); setSimilarRows([])
        void window.api.vouchers.list({ q: similarQuery(similarTo), type: similarTo.type, limit: 12, sort: 'DESC' }).then(result => {
            if (alive) setSimilarRows(result.rows.filter(row => row.id !== similarTo.id).slice(0, 5))
        }).catch(() => { if (alive) setSimilarError('Ähnliche Buchungen konnten nicht geladen werden.') }).finally(() => { if (alive) setSimilarLoading(false) })
        return () => { alive = false }
    }, [similarTo, revision])
    const closeDetails = useCallback(() => { setDetailOpen(false); setMetaEditing(false); lastRowButton.current?.focus({ preventScroll: true }) }, [])
    useLayoutEffect(() => {
        const panel = inspector.current
        if (!narrow || !detailOpen || !panel) return
        // Keep the compact panel beside the selected row, including after scrolling,
        // resizing or switching to the metadata editor.
        const anchor = panel.parentElement?.querySelector<HTMLElement>(`.bp-row[data-voucher-id="${selected?.id}"]`) || lastRowButton.current
        const position = () => {
            const margin = window.innerWidth <= 1100 ? 8 : 16
            const height = panel.getBoundingClientRect().height
            const row = anchor?.isConnected ? anchor.getBoundingClientRect() : null
            const preferredTop = row
                ? (row.top + row.bottom) / 2 > window.innerHeight / 2 ? row.bottom - height : row.top
                : margin
            const top = Math.max(margin, Math.min(preferredTop, window.innerHeight - height - margin))
            panel.style.top = `${Math.round(top)}px`
        }
        position()
        const observer = new ResizeObserver(position)
        observer.observe(panel)
        if (anchor) observer.observe(anchor)
        window.addEventListener('resize', position)
        window.addEventListener('scroll', position, true)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', position)
            window.removeEventListener('scroll', position, true)
            panel.style.removeProperty('top')
        }
    }, [narrow, detailOpen, selected?.id, metaEditing])
    useEffect(() => {
        if (!narrow || !detailOpen || attachments || infoOpen || confirm) return
        if (!inspector.current?.contains(document.activeElement)) inspector.current?.focus({ preventScroll: true })
        const handle = (event: KeyboardEvent) => {
            if (event.key === 'Escape') { event.preventDefault(); closeDetails() }
            if (event.key === 'Tab') {
                const buttons = inspector.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, select, textarea')
                if (!buttons?.length) return
                const first = buttons[0], last = buttons[buttons.length - 1]
                if (event.shiftKey && (document.activeElement === first || document.activeElement === inspector.current)) { event.preventDefault(); last.focus() }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
            }
        }
        window.addEventListener('keydown', handle)
        return () => window.removeEventListener('keydown', handle)
    }, [narrow, detailOpen, attachments, infoOpen, confirm, closeDetails])
    const selectRow = (row: BookingPlusRow, button?: HTMLElement, openInfo = false) => { if (metaEditing) { notify('info', 'Bitte die Bearbeitung zuerst speichern oder abbrechen.'); return }; setSelected(row); setDetailOpen(true); if (openInfo) setInfoOpen(true); setSimilarTo(null); lastRowButton.current = button || null }
    const changeMonth = (offset: number) => {
        const date = new Date(`${month}-01T12:00:00`); date.setMonth(date.getMonth() + offset)
        if (activeYear && date.getFullYear() !== activeYear) return
        setMonth(isoDate(date).slice(0, 7))
    }
    const pendingDetailScroll = useRef<number | null>(null)
    const switchDetailMode = (editing: boolean) => {
        if (editing === metaEditing) return
        pendingDetailScroll.current = inspector.current?.querySelector('.bp-inspector-scroll')?.scrollTop ?? null
        setMetaEditing(editing)
    }
    useLayoutEffect(() => {
        const offset = pendingDetailScroll.current
        pendingDetailScroll.current = null
        const body = inspector.current?.querySelector('.bp-inspector-scroll')
        if (body && offset !== null) body.scrollTop = offset
    }, [metaEditing])

    const edit = async () => {
        if (!selected || busy) return
        if (!allowVoucherDeletion) {
            if (!selected.originalId && !selected.reversedById) switchDetailMode(true)
            return
        }
        const reason = mutationBlock(selected, closedUntil)
        if (reason) { notify('info', reason); return }
        if (bookingEntryPresentation !== 'detached') {
            await onEditBooking(selected)
            return
        }
        setBusy(true)
        try {
            const result = await window.api.quickAdd.openDetached({ mode: 'edit', draftId: `edit-${selected.id}`, voucherId: selected.id, qa: selected, files: [] })
            if (!result.ok) throw new Error(result.error || 'Bearbeitungsfenster konnte nicht geöffnet werden.')
        } catch (error) { notify('error', error instanceof Error ? error.message : String(error)) } finally { setBusy(false) }
    }
    const saveMeta: NonNullable<React.ComponentProps<typeof VoucherInfoModal>['onSaveMeta']> = async payload => {
        if (!selected || selected.originalId || selected.reversedById) throw new Error('Diese Buchung kann nicht geändert werden.')
        const id = selected.id
        await window.api.vouchers.updateMeta({ id, ...payload })
        const result = await window.api.vouchers.list({ limit: 1, voucherIds: [id] })
        if (result.rows[0]) setSelected(result.rows[0])
        switchDetailMode(false)
        refresh(); dispatchDataChanged(['vouchers'])
    }
    const remove = async () => {
        if (!confirm || busy) return
        setBusy(true)
        try {
            if (allowVoucherDeletion) await window.api.vouchers.delete({ id: confirm.id })
            else await window.api.vouchers.reverse({ originalId: confirm.id, reason: 'Storno über Buchungen Plus' })
            setConfirm(null); setSimilarTo(null); refresh(); dispatchDataChanged(['vouchers']); notify('success', allowVoucherDeletion ? 'Buchung gelöscht' : 'Buchung storniert')
        } catch (error) { notify('error', error instanceof Error ? error.message : String(error)) } finally { setBusy(false) }
    }
    const income = summary?.byType.find(item => item.key === 'IN')?.gross || 0
    const expense = summary?.byType.find(item => item.key === 'OUT')?.gross || 0
    const accountPosition = summary?.cutoff && position?.cutoff === summary.cutoff && position.movementsFrom === workYear.movementsFrom
        ? accountPositionAt(position.balances, paymentAccounts, { to: summary.cutoff, movementsFrom: workYear.movementsFrom, paymentAccountId: summary.accountId })
        : undefined
    const activeFilterKeys = (Object.keys(filters) as Array<keyof Filter>).filter(key => filters[key]
        && !(monthBadge && (key === 'from' || key === 'to'))
        && !(key === 'from' && filters.from === yearRange.from)
        && !(key === 'to' && filters.to === yearRange.to)
        && !(generalProfile && key === 'sphere') && !(!generalProfile && key === 'classification'))
    const hasActiveFilters = !!stornoPairIds || !!monthBadge || activeFilterKeys.length > 0
    const classificationLabel = (row: BookingPlusRow) => generalProfile ? row.primaryClassificationName || '—' : spheres[row.sphere]
    const paymentBadge = (row: BookingPlusRow) => {
        const badge = (label: string, kind: BookingPlusRow['paymentAccountKind'], method: BookingPlusRow['paymentMethod'], color?: string | null) => <span className="bp-payment-badge" style={{ borderColor: color || undefined }}><span className="bp-payment-icon">{kind === 'PAYPAL' ? <IconPayPal size={14} color={color || undefined} /> : kind === 'CASH' || method === 'BAR' ? <IconCash size={14} color={color || undefined} /> : <IconBank size={14} color={color || undefined} />}</span><span>{label}</span></span>
        if (row.type === 'INTERNAL') return <span className="bp-payment-badge"><IconArrowsExchange size={14} />Intern</span>
        if (row.type === 'TRANSFER') return <span className="bp-payment-transfer">{badge(row.transferFromAccountName || (row.transferFrom === 'BAR' ? 'Bar' : 'Bank'), row.transferFromAccountKind, row.transferFrom, row.transferFromAccountColor)}<span aria-label="nach">→</span>{badge(row.transferToAccountName || (row.transferTo === 'BAR' ? 'Bar' : 'Bank'), row.transferToAccountKind, row.transferTo, row.transferToAccountColor)}</span>
        return badge(paymentLabel(row), row.paymentAccountKind, row.paymentMethod, row.paymentAccountColor)
    }
    const sortColumn = (key: typeof sortBy, label: string) => <button type="button" className={sortBy === key ? 'is-active' : ''} aria-label={`Nach ${label} sortieren${sortBy === key ? (sort === 'ASC' ? ', aufsteigend' : ', absteigend') : ''}`} onClick={() => { setSort(sortBy === key ? (sort === 'ASC' ? 'DESC' : 'ASC') : key === 'date' || key === 'gross' ? 'DESC' : 'ASC'); setSortBy(key); setPage(1) }}>{label}{sortBy === key && (sort === 'ASC' ? <IconArrowUp size={13} /> : <IconArrowDown size={13} />)}</button>
    const editBlocked = selected ? (allowVoucherDeletion ? mutationBlock(selected, closedUntil) : selected.originalId || selected.reversedById ? 'Diese Buchung ist Teil einer Storno-Kette.' : '') : ''
    const blocked = selected ? mutationBlock(selected, closedUntil) : ''
    const activateBadgeFilter = (key: 'tag' | 'budget', value: string) => {
        update(key, value)
        setSimilarTo(null)
        if (key === 'budget') setMoreFiltersOpen(true)
        if (narrow) closeDetails()
    }
    const reversalStatus = (row: BookingPlusRow) => {
        const pair: [number, number] | null = row.originalId ? [row.originalId, row.id] : row.reversedById ? [row.id, row.reversedById] : null
        if (!pair) return null
        return <button type="button" className={`bp-reversal-status ${row.originalId ? 'badge-storno' : 'badge-storniert'}`} title="Original und Storno zusammen anzeigen" disabled={loading}
            onDoubleClick={event => event.stopPropagation()} onClick={event => {
                event.stopPropagation()
                if (metaEditing) { notify('info', 'Bitte die Bearbeitung zuerst speichern oder abbrechen.'); return }
                setFilters({ ...emptyFilters }); setStornoPairIds(pair); setPage(1); setSimilarTo(null)
                if (narrow) closeDetails()
            }}>{row.originalId ? `Storno zu #${row.originalVoucherNo || row.originalId}` : `storniert durch #${row.reversedByVoucherNo || row.reversedById}`}</button>
    }
    const paymentMeta = (row: BookingPlusRow) => <>{paymentBadge(row)}{reimbursementIds.has(row.id) && <span className="bp-reimbursement-indicator" role="img" aria-label="Kostenerstattung verknüpft" title="Kostenerstattung verknüpft – Details in der Buchungsansicht"><IconArrowsExchange size={16} /></span>}{(row.fileCount || 0) > 0 && <small><IconPaperclip size={13} />{row.fileCount}</small>}</>

    const tags = (names: string[]) => names.map(name => {
        const color = resolveTagDisplayColor(name, tagDefs)
        return <button type="button" key={name} className="bp-tag bp-badge-filter" style={color ? { background: color, color: getContrastTextColor(color) } : undefined} title={`Nach Tag „${name}“ filtern`} aria-label={`Nach Tag „${name}“ filtern`} aria-pressed={filters.tag === name} onClick={event => { event.stopPropagation(); activateBadgeFilter('tag', name) }} onDoubleClick={event => event.stopPropagation()}>{name}</button>
    })
    const selectFilter = (key: keyof Filter, label: string, options: Array<{ value: string; label: string }>) => <label className="bp-field">{label}<select className="input" value={filters[key]} onChange={event => update(key, event.target.value)}><option value="">Alle</option>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    const chipFilter = (key: keyof Filter, label: string, options: Array<{ value: string; label: string; color?: string | null; icon?: React.ReactNode }>) => <fieldset className="bp-chip-filter"><legend>{label}</legend><div className="bp-filter-chips"><button type="button" className={`bp-filter-chip${!filters[key] ? ' is-active' : ''}`} aria-pressed={!filters[key]} onClick={() => update(key, '')}>Alle</button>{options.map(option => <button type="button" key={option.value} className={`bp-filter-chip${filters[key] === option.value ? ' is-active' : ''}`} aria-pressed={filters[key] === option.value} style={option.color ? { '--bp-chip-color': option.color, ...(filters[key] === option.value ? { background: option.color, color: getContrastTextColor(option.color) } : {}) } as React.CSSProperties : undefined} onClick={() => update(key, filters[key] === option.value ? '' : option.value)}>{option.icon}{option.label}</button>)}</div></fieldset>
    const paymentFilterIcon = (account: Props['paymentAccounts'][number], active: boolean) => {
        const color = active ? 'currentColor' : account.color || undefined
        return <span className="bp-payment-icon" aria-hidden="true">{account.kind === 'PAYPAL' ? <IconPayPal size={14} color={color} /> : account.kind === 'CASH' ? <IconCash size={14} color={color} /> : <IconBank size={14} color={color} />}</span>
    }
    const assignmentBadges = (row: BookingPlusRow, budgetsOnly = false) => {
        const assignedBudgets = row.budgets?.length ? row.budgets : row.budgetId ? [{ budgetId: row.budgetId, label: row.budgetLabel, color: row.budgetColor, amount: row.budgetAmount }] : []
        const assignedEarmarks = budgetsOnly ? [] : row.earmarksAssigned?.length ? row.earmarksAssigned : row.earmarkId ? [{ earmarkId: row.earmarkId, code: row.earmarkCode, amount: row.earmarkAmount }] : []
        if (!assignedBudgets.length && !assignedEarmarks.length) return null
        return <span className="bp-row-assignments">{assignedBudgets.map(item => {
            const definition = budgets.find(budget => budget.id === item.budgetId)
            const label = item.label || definition?.label || `#${item.budgetId}`
            const color = item.color || definition?.color
            return <button type="button" key={`budget-${item.budgetId}`} className="bp-assignment-badge bp-badge-filter" aria-label={`Nach Budget „${label}“ filtern`} aria-pressed={filters.budget === String(item.budgetId)} onClick={event => { event.stopPropagation(); activateBadgeFilter('budget', String(item.budgetId)) }} onDoubleClick={event => event.stopPropagation()} style={color ? { background: color, color: getContrastTextColor(color) } : undefined} title={`Nach Budget „${label}“ filtern${item.amount != null ? ` · ${money.format(item.amount)}` : ''}`}><IconWallet size={13} /><span>{label}</span></button>
        })}{assignedEarmarks.map(item => {
            const definition = earmarks.find(earmark => earmark.id === item.earmarkId)
            const label = item.code || definition?.code || `#${item.earmarkId}`
            const color = ('color' in item ? item.color : null) || definition?.color
            return <span key={`earmark-${item.earmarkId}`} className="bp-assignment-badge" style={color ? { background: color, color: getContrastTextColor(color) } : undefined} title={`Zweckbindung: ${label}${definition?.name ? ` · ${definition.name}` : ''}${item.amount != null ? ` · ${money.format(item.amount)}` : ''}`}><IconTargetArrow size={13} /><span>{label}</span></span>
        })}</span>
    }
    const attachmentPreview = selected && (selected.fileCount || 0) > 0 && <button className="bp-preview-button" onClick={() => setAttachments(selected)} aria-label="Belege anzeigen"><ReceiptThumbnail key={selected.id} voucherId={selected.id} cache={cache.current} revision={revision} /></button>
    const detailSummary = selected && <>
        <div className="bp-detail-summary">
            <span className={`bp-detail-direction bp-kind-icon--${selected.type.toLowerCase()}`} aria-hidden="true">{selected.type === 'IN' ? <IconArrowDown size={23} /> : selected.type === 'OUT' ? <IconArrowUp size={23} /> : <IconArrowsExchange size={23} />}</span>
            <div><strong className={`bp-detail-amount ${signedAmount(selected) < 0 ? 'bp-negative' : selected.type === 'IN' ? 'bp-positive' : ''}`}>{signedMoney.format(signedAmount(selected))}</strong><h2>{selected.description || 'Ohne Beschreibung'}</h2>{selected.counterparty && <p className="bp-dim"><PartyName name={selected.counterparty} /></p>}</div>
        </div>
        <dl className="bp-detail-facts">
            {(selected.originalId || selected.reversedById) && <div><dt>Status</dt><dd>{reversalStatus(selected)}</dd></div>}
            <div><dt><IconCalendar size={15} />Datum</dt><dd>{prettyDate(selected.date)}</dd></div>
            <div><dt><IconReceipt2 size={15} />Belegnummer</dt><dd className="bp-detail-voucher"><span>{selected.voucherNo}</span><button type="button" className="btn ghost" aria-label="Belegnummer kopieren" title="Belegnummer kopieren" onClick={() => { navigator.clipboard.writeText(selected.voucherNo).then(() => notify('success', 'Belegnummer kopiert')).catch(() => notify('error', 'Kopieren fehlgeschlagen')) }}><IconCopy size={14} /></button></dd></div>
            <div><dt><IconTag size={15} />Art</dt><dd><span className={`bp-type-badge bp-kind-icon--${selected.type.toLowerCase()}`}>{kinds[selected.type]}</span></dd></div>
            <div><dt><IconWallet size={15} />Konto</dt><dd>{paymentLabel(selected)}</dd></div>
            <div><dt><IconCategory size={15} />{generalProfile ? 'Kategorie' : 'Sphäre'}</dt><dd>{generalProfile && <CategoryIcon value={selected.primaryClassificationIcon} />}{classificationLabel(selected)}</dd></div>
        </dl>
    </>
    const activePaymentAccount = paymentAccounts.find(account => String(account.id) === filters.account)
    const activeClassification = classifications.find(item => String(item.id) === filters.classification)
    const activeBudget = budgets.find(item => String(item.id) === filters.budget)
    const activeEarmark = earmarks.find(item => String(item.id) === filters.earmark)
    const activeFilterColors: Partial<Record<keyof Filter, string | null | undefined>> = {
        type: kindFilterColors[filters.type as keyof typeof kinds],
        sphere: sphereFilterColors[filters.sphere as keyof typeof spheres],
        classification: activeClassification?.color,
        account: activePaymentAccount?.color,
        budget: activeBudget?.color,
        earmark: activeEarmark?.color,
        tag: resolveTagDisplayColor(filters.tag, tagDefs)
    }
    const activeFilterLabels: Partial<Record<keyof Filter, string>> = {
        q: filters.q ? `Suche: ${filters.q}` : '',
        from: filters.from ? `Ab ${fmtDate(filters.from)}` : '', to: filters.to ? `Bis ${fmtDate(filters.to)}` : '',
        type: kinds[filters.type as keyof typeof kinds], sphere: spheres[filters.sphere as keyof typeof spheres],
        classification: activeClassification?.name,
        account: activePaymentAccount?.name,
        budget: activeBudget?.label,
        earmark: activeEarmark?.name, tag: filters.tag
    }
    const calendarLabel = allDates ? (activeYear ? 'Ganzes Arbeitsjahr' : 'Gesamter Verlauf')
        : monthBadge || (filters.from === filters.to ? fmtDate(filters.from) : 'Zeitraum')
    const activeFilterCount = [filters.type, generalProfile ? filters.classification : filters.sphere, filters.account, filters.tag, filters.budget, filters.earmark, !allDates].filter(Boolean).length
    const navigateMonth = (offset: number) => {
        setStornoPairIds(null)
        const date = new Date(`${month}-01T12:00:00`)
        date.setMonth(date.getMonth() + offset)
        if (activeYear && date.getFullYear() !== activeYear) return
        const next = isoDate(date).slice(0, 7)
        setMonth(next)
        setFilters(current => ({ ...current, ...monthRange(next) }))
        setPage(1)
    }
    const calendarContent = (
                <section className="bp-calendar" aria-label="Kalender">
                    <div className="bp-calendar-heading"><button className="btn ghost" aria-label="Vorheriger Monat" disabled={!!activeYear && month <= `${activeYear}-01`} onClick={() => changeMonth(-1)}><IconChevronLeft size={16} /></button><button className={`bp-month-select${monthSelected ? ' is-active' : ''}`} aria-pressed={monthSelected} title="Monat filtern / Monatsfilter aufheben" onClick={selectMonth}>{new Date(`${month}-01T12:00:00`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</button><button className="btn ghost" aria-label="Nächster Monat" disabled={!!activeYear && month >= `${activeYear}-12`} onClick={() => changeMonth(1)}><IconChevronRight size={16} /></button></div>
                    <div className="bp-days">{['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(day => <span className="bp-weekday" key={day}>{day}</span>)}{calendarDays(month).map((day, index) => day ? <button key={day} className={`${filters.from === day && filters.to === day ? 'is-selected' : ''} ${day === isoDate(new Date()) ? 'is-today' : ''}`} aria-label={`${prettyDate(day)}${receiptDays.has(day) ? ' · Buchungen vorhanden' : ''}`} title={receiptDays.has(day) ? 'An diesem Tag gibt es Buchungen' : undefined} aria-pressed={filters.from === day && filters.to === day} onClick={() => { if (filters.from === day && filters.to === day) clearDates(); else { setStornoPairIds(null); setFilters(current => ({ ...current, from: day, to: day })); setPage(1) } }}>{Number(day.slice(-2))}{receiptDays.has(day) && <span className="bp-receipt-dot" aria-hidden="true" />}</button> : <span key={`empty-${index}`} />)}</div>
                    <button className={`btn ghost bp-all-dates${allDates ? ' is-active' : ''}`} aria-pressed={allDates} onClick={clearDates}>{activeYear ? 'Ganzes Arbeitsjahr' : 'Gesamter Verlauf'}</button>
                    <div className="bp-calendar-legend">{calendarState === 'loading' ? 'Buchungstage werden geladen …' : calendarState === 'error' ? <button className="btn ghost" onClick={refresh}>Buchungstage erneut laden</button> : <><span className="bp-receipt-dot" />Tag mit Buchungen · unabhängig von Filtern</>}</div>
                </section>
    )
    const filterContent = (close: () => void) => (
                <section className="bp-filters"><div className="bp-section-heading"><h2>Filter</h2></div>
                    {chipFilter('type', 'Art', Object.entries(kinds).map(([value, label]) => ({ value, label, color: kindFilterColors[value as keyof typeof kinds] })))}
                    {generalProfile ? chipFilter('classification', 'Kategorie', classifications.map(item => ({ value: String(item.id), label: item.name, color: item.color }))) : chipFilter('sphere', 'Sphäre', Object.entries(spheres).map(([value, label]) => ({ value, label, color: sphereFilterColors[value as keyof typeof spheres] })))}
                    {chipFilter('account', 'Zahlweg / Konto', paymentAccounts.map(item => ({ value: String(item.id), label: item.name, color: item.color, icon: paymentFilterIcon(item, filters.account === String(item.id)) })))}
                    {tagDefs.length > 0 && <div>{chipFilter('tag', 'Tags', tagDefs.filter((tag, index) => allTagsOpen || index < 6 || tag.name === filters.tag).map(item => ({ value: item.name, label: item.name, color: resolveTagDisplayColor(item.name, tagDefs) })))}{tagDefs.length > 6 && <button className="btn ghost bp-more-tags" onClick={() => setAllTagsOpen(value => !value)} aria-expanded={allTagsOpen}>{allTagsOpen ? 'Weniger Tags' : `Alle ${tagDefs.length} Tags`}</button>}</div>}
                    <details className="bp-more-filters" open={moreFiltersOpen} onToggle={event => setMoreFiltersOpen(event.currentTarget.open)}><summary>Weitere Filter{(filters.from || filters.to || filters.budget || filters.earmark) && <span className="bp-active-filter-count">{[filters.from || filters.to, filters.budget, filters.earmark].filter(Boolean).length} aktiv</span>}</summary>
                        <div className="bp-date-range"><label className="bp-field">Von<DateFilterInput label="Von" value={filters.from} onChange={value => update('from', value)} /></label><label className="bp-field">Bis<DateFilterInput label="Bis" value={filters.to} onChange={value => update('to', value)} /></label></div>
                        <YearRangeSelect years={yearsAvail} from={filters.from} to={filters.to} onChange={range => {
                            setStornoPairIds(null)
                            setFilters(current => ({ ...current, ...range }))
                            onFilterChange?.('from', range.from)
                            onFilterChange?.('to', range.to)
                            setPage(1)
                            if (range.from) setMonth(range.from.slice(0, 7))
                        }} />
                        {selectFilter('budget', 'Budget', budgets.map(item => ({ value: String(item.id), label: item.label })))}
                        {selectFilter('earmark', 'Zweckbindung', earmarks.map(item => ({ value: String(item.id), label: `${item.code} · ${item.name}` })))}
                    </details>
                    <BatchAssignAction>
                        {stornoPairIds ? <span>Original und Storno können nicht gemeinsam zugewiesen werden.</span>
                            : invalidRange ? <span>Bitte einen gültigen Zeitraum wählen.</span>
                            : error ? <span>{error}</span>
                            : loading || q !== filters.q.trim() ? <span>Buchungen werden geladen …</span>
                            : <BatchAssignForm key={JSON.stringify(payload)} currentFilters={payload} total={total}
                                earmarks={earmarks} budgets={budgets} tagDefs={tagDefs} notify={notify}
                                onApplied={updated => {
                                    if (updated > 0) dispatchDataChanged(['vouchers', 'tags'])
                                    close()
                                }} />}
                    </BatchAssignAction>
                </section>
    )
    return <div className="bookings-plus bookings-plus--dense" data-tutorial="plus">
        <section className="bp-workspace">
            <header className="bp-heading">
                <BookingAccountHeading accounts={paymentAccounts} accountId={payload.paymentAccountId ?? null}
                    onChange={id => update('account', String(id ?? ''))} />
                <div className="bp-heading-workspace"><ResponsiveSearch type="search" value={filters.q} onChange={value => update('q', value)} placeholder="Suche: #ID, Text, Datum …" title="Suche wie im Journal: #ID, Beschreibung, Partner oder Datum, z. B. Juni 2026" label="Buchungen suchen" />{showBookingDraftTabs && bookingDraftTabs.length > 0 && <div ref={draftTabsRef} className="booking-draft-tabs bp-draft-tabs" aria-label="Offene Buchungstabs">{bookingDraftTabs.map(draft => <div key={draft.id} className={`booking-draft-tab booking-draft-tab--type-${draft.type.toLowerCase()}${draft.isActive ? ' booking-draft-tab--active' : ''}${draft.isDetached ? ' booking-draft-tab--detached' : ''}`}><button type="button" className="booking-draft-tab__open" title={draft.title} onClick={() => onOpenBookingDraft?.(draft.id)}><span className="booking-draft-tab__label">{draft.label}</span>{draft.isDetached && <span className="booking-draft-tab__badge">abgedockt</span>}</button><button type="button" className="booking-draft-tab__close" aria-label={`${draft.label} schließen`} onClick={() => onCloseBookingDraft?.(draft.id)}><IconX size={14} /></button></div>)}</div>}</div>
                <div className="bp-totals" aria-busy={loading} aria-label="Buchungssummen und Saldo"><RecentBookingsDropdown kind="IN" openingPurposes={openingsInPeriod(summary?.openingPurposes, paymentAccounts, filters.from, filters.to)} amount={!summary || error || invalidRange ? '—' : money.format(income)} breakdown={!loading && !error && !invalidRange ? summary?.breakdown : undefined} payload={payload} revision={revision} invalidRange={invalidRange} fmtDate={fmtDate} onOpenVoucher={row => selectRow(row)} /><RecentBookingsDropdown kind="OUT" amount={!summary || error || invalidRange ? '—' : money.format(expense)} breakdown={!loading && !error && !invalidRange ? summary?.breakdown : undefined} payload={payload} revision={revision} invalidRange={invalidRange} fmtDate={fmtDate} onOpenVoucher={row => selectRow(row)} /><BookingBalanceStat layout="plus" kind="period" income={income} expense={expense} accounts={summary?.accounts} breakdown={summary?.breakdown} filtered={!summary?.cutoff} pending={!summary || !!error || invalidRange} />
                {summary?.cutoff && <BookingBalanceStat layout="plus" kind="position" label={summary.accountId ? 'Kontostand' : 'Gesamtbestand'} date={fmtDate(summary.cutoff)} position={error || invalidRange ? undefined : accountPosition} />}</div></header>
            <div className="bp-toolbar">
                <div className="bp-browse-tools">
                    <div className="bp-month-navigation" role="group" aria-label="Monatsnavigation">
                        <button type="button" className="btn ghost" aria-label="Vorheriger Monat" disabled={!!activeYear && month <= `${activeYear}-01`} onClick={() => navigateMonth(-1)}><IconChevronLeft size={16} /></button>
                        <BookingDetailPopover label="Kalender öffnen" trigger={<><IconCalendar size={16} /><span>{calendarLabel}</span></>} triggerClassName="bp-month-trigger" panelClassName="bp-calendar-popover">{calendarContent}</BookingDetailPopover>
                        <button type="button" className="btn ghost" aria-label="Nächster Monat" disabled={!!activeYear && month >= `${activeYear}-12`} onClick={() => navigateMonth(1)}><IconChevronRight size={16} /></button>
                    </div>
                    <BookingDetailPopover label="Buchungsfilter" trigger={<><IconFilter size={16} /><span>Filter</span>{activeFilterCount > 0 && <span className="bp-filter-count">{activeFilterCount}</span>}</>} triggerClassName="bp-filter-trigger" panelClassName="bp-filters-popover">{filterContent}</BookingDetailPopover>
            {!invalidRange && !error && summary?.openingFilters &&
                        <OpeningBalanceRows accounts={paymentAccounts} filters={summary.openingFilters} assignmentName={row => row.kind === 'budget' ? budgets.find(b => b.id === row.id)?.label : earmarks.find(e => e.id === row.id)?.name} />}
                </div>
                {showCreationActions && <div className="bp-invoice-tools"><button className="btn primary bp-new" onClick={onNewBooking}><IconPlus size={19} />Neue Buchung</button><InvoiceBatchControl variant="inline" onNewInvoice={onNewInvoice} onReview={onReviewInvoice} notify={batchNotify} paymentAccounts={paymentAccounts} /></div>}
            </div>
            {!loading && !error && !invalidRange && summary?.classifications && <BookingClassificationBadges totals={summary.classifications} general={generalProfile} rows={summary.breakdown ?? []} />}
            <div className="booking-filter-summary" aria-label="Aktive Buchungsfilter">{hasActiveFilters && <span>Aktive Filter:</span>}{stornoPairIds && <button type="button" aria-label="Original + Storno: Filter entfernen" onClick={() => { setStornoPairIds(null); setPage(1) }}>Original + Storno <span aria-hidden="true">×</span></button>}{monthBadge && <button type="button" aria-label={`${monthBadge}: Filter entfernen`} onClick={clearDates}>{monthBadge} <span aria-hidden="true">×</span></button>}{activeFilterKeys.map(key => {
                const color = activeFilterColors[key]
                return <button type="button" key={key} style={color ? { background: color, borderColor: color, color: getContrastTextColor(color) } : undefined} aria-label={`${activeFilterLabels[key] || filters[key]}: Filter entfernen`} onClick={() => update(key, '')}>{key === 'account' && activePaymentAccount && paymentFilterIcon(activePaymentAccount, true)}{activeFilterLabels[key] || filters[key]} <span aria-hidden="true">×</span></button>
            })}</div>
            <div className="bp-main-columns">
                <section className="bp-panel bp-list" aria-label="Buchungsliste" aria-busy={loading}>
                    {similarTo && <section className="bp-similar"><div className="bp-section-heading"><h3>Ähnliche Buchungen</h3><button className="btn ghost" aria-label="Ähnliche Buchungen schließen" onClick={() => setSimilarTo(null)}><IconX size={16} /></button></div><p className="bp-dim">Bis zu 5 Treffer · gleiche Art · Suche nach „{similarQuery(similarTo)}“ · alle Zeiträume</p>{similarLoading ? <p role="status">Suche läuft …</p> : similarError ? <p role="alert">{similarError}</p> : !similarRows.length ? <p>Keine ähnlichen Buchungen gefunden.</p> : similarRows.map(row => <button className="btn" key={row.id} onClick={() => selectRow(row)}><span>{row.description || row.voucherNo}<small>{prettyDate(row.date)}</small></span><strong>{signedMoney.format(signedAmount(row))}</strong></button>)}</section>}
                    <div className="bp-list-scroll">
                    <header className="bp-list-header">
                        <div className="bp-list-toolbar"><strong>{total} Buchungen</strong>{loading && <span className="bp-load-status" role="status">Wird aktualisiert …</span>}</div>
                        <div className="bp-column-labels">{sortColumn('date', 'Datum')}{sortColumn('description', 'Buchung')}{sortColumn('payment', 'Zahlweg')}{sortColumn('gross', 'Betrag')}</div>
                    </header>
                    <div className="bp-results">{invalidRange ? <p role="alert" className="bp-empty">„Von“ darf nicht nach „Bis“ liegen.</p> : error ? <div role="alert" className="bp-empty">{error}<button className="btn" onClick={refresh}>Erneut versuchen</button></div> : loading && !summary ? <p className="bp-empty" role="status">Buchungen werden geladen …</p> : rows.length === 0 ? <div className="bp-empty"><IconReceipt2 size={36} /><h2>Keine Buchungen gefunden</h2><p>Wähle einen anderen Zeitraum oder setze die Filter zurück.</p></div> : <div className="bp-rows">{rows.map(row => <div key={row.id} data-voucher-id={row.id} role="button" tabIndex={loading ? -1 : 0} className={`bp-row${row.originalId ? ' bp-row--storno' : row.reversedById ? ' bp-row--storniert' : ''}${selected?.id === row.id ? ' is-selected' : ''}`} aria-pressed={selected?.id === row.id} aria-disabled={loading} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); if (!loading) selectRow(row, event.currentTarget) } }} onClick={event => { if (!loading) selectRow(row, event.currentTarget) }} onDoubleClick={event => { if (!loading) selectRow(row, event.currentTarget, true) }} title="Doppelklick für vollständige Buchungsdetails">
                        <time className="bp-date" dateTime={row.date}><strong>{Number(row.date.slice(8, 10))}</strong><span>{new Date(`${row.date}T12:00:00`).toLocaleDateString('de-DE', { month: 'short' })}</span><small>{row.date.slice(0, 4)}</small></time>
                        <span className="bp-row-main"><span className={`bp-kind-icon bp-kind-icon--${row.type.toLowerCase()}`}>{row.type === 'IN' ? <IconArrowDown size={21} /> : row.type === 'OUT' ? <IconArrowUp size={21} /> : <IconArrowsExchange size={21} />}</span><span className="bp-row-text"><strong>{row.description || 'Ohne Beschreibung'}</strong><small>{row.counterparty || row.voucherNo}</small><span className="bp-row-tags"><span className="bp-tag">{generalProfile && <CategoryIcon value={row.primaryClassificationIcon} />}{classificationLabel(row)}</span><span className="bp-row-payment bp-row-payment--compact">{paymentMeta(row)}</span>{tags((row.tags || []).slice(0, 2))}{(row.tags?.length || 0) > 2 && <span className="bp-tag">+{row.tags!.length - 2}</span>}</span>{reversalStatus(row)}{assignmentBadges(row)}</span></span>
                        <span className="bp-row-payment">{paymentMeta(row)}</span><strong className={`bp-row-amount ${signedAmount(row) < 0 ? 'bp-negative' : row.type === 'IN' ? 'bp-positive' : ''}`}>{signedMoney.format(signedAmount(row))}</strong>
                    </div>)}</div>}
                    </div>
                    <nav className="bp-pagination" aria-label="Buchungsseiten"><span>Seite {page} / {Math.max(1, Math.ceil(total / limit))} · {total} Einträge</span><div><button className="btn" disabled={loading || page === 1} onClick={() => setPage(1)} aria-label="Erste Seite" title="Zur ersten Seite"><IconChevronsLeft size={17} /></button><button className="btn" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)} aria-label="Vorherige Seite"><IconChevronLeft size={17} /></button><button className="btn" disabled={loading || page * limit >= total} onClick={() => setPage(value => value + 1)} aria-label="Nächste Seite"><IconChevronRight size={17} /></button></div></nav>
                    </div>
                </section>
                {narrow && detailOpen && <div className="bp-detail-backdrop" onClick={closeDetails} />}
                <aside ref={inspector} tabIndex={-1} className={`bp-panel bp-inspector${detailOpen ? ' bp-inspector--open' : ''}${metaEditing ? ' bp-inspector--editing' : ''}`} role={narrow && detailOpen ? 'dialog' : undefined} aria-modal={narrow && detailOpen ? true : undefined} aria-label="Ausgewählte Buchung">
                    <ModalHeader
                      className="bp-section-heading"
                      title="Buchungsdetails"
                      onClose={closeDetails}
                      closeLabel="Details schließen"
                      closeOnEscape={false}
                    />
                    {selected && metaEditing ? <VoucherInfoModal key={selected.id} embedded initialEditing embeddedSummary={detailSummary} embeddedAttachmentPreview={attachmentPreview} voucher={selected} onClose={() => switchDetailMode(false)} suspended={!!attachments} eurFmt={money} fmtDate={fmtDate} notify={notify} budgets={budgets} earmarks={earmarks} tagDefs={tagDefs} allowVoucherDeletion={allowVoucherDeletion} onSaveMeta={saveMeta} onOpenAttachments={() => setAttachments(selected)} /> : selected ? <>
                        <div className="bp-inspector-scroll">
                            {detailSummary}
                            <div className="bp-detail-tag-row"><span><IconTag size={15} />Tags</span><div className="bp-row-tags">{selected.tags?.length ? selected.tags.map(name => {
                                const color = resolveTagDisplayColor(name, tagDefs)
                                return <span key={name} className="bp-tag" style={color ? { background: color, color: getContrastTextColor(color) } : undefined}>{name}</span>
                            }) : <span className="bp-dim">Keine Tags</span>}</div></div>
                            <h3>Zuordnungen</h3><div className="bp-assignment-row"><span>Budget</span><div className="bp-assignment-values">{selected.budgets?.length ? selected.budgets.map(item => <span key={item.budgetId}>{item.label || budgets.find(budget => budget.id === item.budgetId)?.label || `#${item.budgetId}`} <small>{money.format(item.amount)}</small></span>) : selected.budgetLabel || budgets.find(item => item.id === selected.budgetId)?.label || (selected.budgetId ? `#${selected.budgetId}` : '—')}</div></div>
                            <div className="bp-assignment-row"><span>Zweckbindung</span><div className="bp-assignment-values">{selected.earmarksAssigned?.length ? selected.earmarksAssigned.map(item => <span key={item.earmarkId}>{item.code || item.name || earmarks.find(earmark => earmark.id === item.earmarkId)?.code || `#${item.earmarkId}`} <small>{money.format(item.amount)}</small></span>) : selected.earmarkCode || earmarks.find(item => item.id === selected.earmarkId)?.code || (selected.earmarkId ? `#${selected.earmarkId}` : '—')}</div></div>
                            <h3>Notiz</h3><div className={`bp-note${selected.note ? '' : ' bp-dim'}`}>{selected.note || 'Keine Notiz hinterlegt.'}</div>
                            <h3>Beleg</h3>
                            {attachmentPreview}
                            <button className="btn bp-attachment" onClick={() => setAttachments(selected)}><IconPaperclip size={20} /><span>{selected.fileCount ? `${selected.fileCount} Beleg${selected.fileCount === 1 ? '' : 'e'} anzeigen / ergänzen` : 'Beleg hinzufügen'}</span></button>
                            {blocked && <p className="bp-dim">{blocked}</p>}

                        </div>
                        <footer className="bp-detail-actions"><div><button className="btn bp-edit-booking" disabled={!!editBlocked || busy} onClick={() => { void edit() }}><IconPencil size={16} />Bearbeiten</button><BookingDetailPopover key={selected.id} label="Weitere Aktionen" trigger={<IconDots size={18} />}>
                            {close => <div className="bp-more-actions"><button className="btn ghost" onClick={() => { close(); setInfoOpen(true) }}><IconReceipt2 size={16} />Vollständige Buchungsinfo</button><button className="btn ghost" disabled={!similarQuery(selected)} onClick={() => { close(); setSimilarTo(current => current?.id === selected.id ? null : selected); if (narrow) closeDetails() }} aria-expanded={!!similarTo}><IconSearch size={16} />Ähnliche Buchungen</button></div>}
                        </BookingDetailPopover><button className="btn danger" disabled={!!blocked || busy} onClick={() => setConfirm(selected)} title={allowVoucherDeletion ? 'Löschen' : 'Stornieren'} aria-label={allowVoucherDeletion ? 'Löschen' : 'Stornieren'}><IconTrash size={17} /></button></div></footer>
                    </> : <p className="bp-empty">Wähle eine Buchung aus der Liste.</p>}
                </aside>
            </div>
        </section>
        {infoOpen && selected && <VoucherInfoModal voucher={selected} onClose={() => setInfoOpen(false)} suspended={!!attachments} eurFmt={money} fmtDate={fmtDate} notify={notify} budgets={budgets} earmarks={earmarks} tagDefs={tagDefs} allowVoucherDeletion={allowVoucherDeletion} onSaveMeta={saveMeta} onReverse={!blocked ? () => setConfirm(selected) : undefined} onOpenAttachments={() => setAttachments(selected)} />}
        {attachments && <AttachmentsModal voucher={{ voucherId: attachments.id, voucherNo: attachments.voucherNo, date: attachments.date, description: attachments.description || '' }} onClose={() => { setAttachments(null); refresh() }} onChanged={refresh} />}
        {confirm && <div className="modal-overlay bp-confirm" role="dialog" aria-modal="true" aria-labelledby="bp-confirm-title" aria-describedby="bp-confirm-impact"
            onClick={event => { if (event.target === event.currentTarget && !busy) setConfirm(null) }}>
            <div ref={confirmRef} className="modal compact-booking-flyout compact-booking-popup bp-confirm-modal" onKeyDown={event => {
                if (event.key !== 'Tab') return
                const buttons = confirmRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
                if (!buttons?.length) { event.preventDefault(); return }
                const first = buttons[0], last = buttons[buttons.length - 1]
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
            }}>
                <ModalHeader title={`Buchung ${allowVoucherDeletion ? 'löschen' : 'stornieren'}?`} titleId="bp-confirm-title" onClose={() => setConfirm(null)} closeDisabled={busy} />
                <div className="bp-confirm-body">
                    <div className="bp-confirm-booking">
                        <span className="bp-dim">{confirm.voucherNo}</span>
                        <strong>{confirm.description || 'Ohne Beschreibung'}</strong>
                        <span className="bp-confirm-meta"><span>{fmtDate(confirm.date)}</span><strong>{signedMoney.format(signedAmount(confirm))}</strong></span>
                    </div>
                    <p id="bp-confirm-impact">{allowVoucherDeletion ? 'Die Buchung wird endgültig gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.' : 'Die Originalbuchung bleibt erhalten und wird als storniert markiert. Eine verknüpfte Gegenbuchung gleicht den Betrag aus.'}</p>
                </div>
                <footer className="bp-confirm-actions">
                    <button ref={cancelConfirmRef} type="button" className="btn" disabled={busy} onClick={() => setConfirm(null)}>Abbrechen</button>
                    <button type="button" className="btn danger" disabled={busy} onClick={() => { void remove() }}>{busy ? 'Wird gespeichert …' : allowVoucherDeletion ? 'Löschen' : 'Stornieren'}</button>
                </footer>
            </div>
        </div>}
    </div>
}

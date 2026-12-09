import React, { useState, useEffect, useMemo } from 'react'
import { accountPositionAt, type BalanceAccount } from '../../../utils/accountBalance'
import { BookingBreakdown, BookingClassificationBadges, openingsInPeriod } from '../../../components/booking/BookingBreakdown'
import type { BookingBreakdownRow } from '../../../../../shared/bookingBreakdown'
import BookingBalanceStat from '../../../components/booking/BookingBalanceStat'
import { localIsoDate } from '../../../../../shared/recurrence'
import HoverTooltip from '../../../components/common/HoverTooltip'
import { buildFilterTotalsPayload } from '../utils/filterTotalsPayload'
import { useWorkYear } from '../../../context/WorkYearContext'

interface FilterTotalsProps {
    paymentAccounts: BalanceAccount[]
    primaryClassificationValueId?: number
    stornoPairIds?: [number, number] | null
    refreshKey?: number
    from?: string
    to?: string
    paymentMethod?: 'BAR' | 'BANK'
    paymentAccountId?: number | null
    sphere?: 'IDEELL' | 'ZWECK' | 'VERMOEGEN' | 'WGB'
    type?: 'IN' | 'OUT' | 'TRANSFER' | 'INTERNAL'
    earmarkId?: number
    budgetId?: number | null
    q?: string
    tag?: string
    onOpenVoucher?: (voucher: any) => void
}

interface SummaryData {
    inGross: number
    outGross: number
    diff: number
    planned?: number
    remaining?: number
    bySphere?: Array<{ key: string; color?: string | null; gross: number }>
    byPrimaryClassification?: Array<{ key: string; color?: string | null; gross: number }>
    openingPurposes?: BookingBreakdownRow[]
    breakdown?: BookingBreakdownRow[]
    transferGross?: number
    classificationProfile?: 'NONPROFIT' | 'GENERAL'
    position?: ReturnType<typeof accountPositionAt>
    cutoff?: string
    positionLabel?: string
    bookingAccounts?: { accountId: number | null; key: string; bookingNet?: number; color?: string | null }[]
}

function TooltipList({
    title,
    rows,
    hint
}: {
    title: string
    rows: Array<{ key: string; value: string; dotColor?: string }>
    hint?: string
}) {
    return (
        <div>
            <div className="tooltip-modal__title">{title}</div>
            {rows.length > 0 && (
                <div className="tooltip-modal__list">
                    {rows.map((r) => (
                        <div key={r.key} className="tooltip-modal__row">
                            <span className="tooltip-modal__key" style={{ '--tooltip-dot': r.dotColor || 'var(--border)' } as React.CSSProperties}>
                                <span className="tooltip-modal__dot" />
                                {r.key}
                            </span>
                            <span className="tooltip-modal__val">{r.value}</span>
                        </div>
                    ))}
                </div>
            )}
            {hint && <div className="tooltip-modal__hint">{hint}</div>}
        </div>
    )
}

export default function FilterTotals({ paymentAccounts, primaryClassificationValueId, stornoPairIds, refreshKey, from, to, paymentMethod, paymentAccountId, sphere, type, earmarkId, budgetId, q, tag, onOpenVoucher }: FilterTotalsProps) {
    const { movementsFrom } = useWorkYear()
    const [values, setValues] = useState<SummaryData | null>(null)
    const [recentKind, setRecentKind] = useState<'IN' | 'OUT' | null>(null)
    const [recentRows, setRecentRows] = useState<any[]>([])
    const [recentLoading, setRecentLoading] = useState(false)
    const recentPopoverRef = React.useRef<HTMLDivElement | null>(null)
    const incomeStatRef = React.useRef<HTMLButtonElement | null>(null)
    const expenseStatRef = React.useRef<HTMLButtonElement | null>(null)
    
    const showPosition = !(from && to && from > to) && !stornoPairIds && !type && !sphere && !primaryClassificationValueId && !earmarkId && !budgetId && !q?.trim() && !tag

    const cutoff = showPosition ? to || localIsoDate() : undefined
    useEffect(() => {
        let alive = true
        async function run() {
            try {
                const basePayload = buildFilterTotalsPayload({ from, to, paymentMethod, paymentAccountId, sphere, primaryClassificationValueId, type, earmarkId, q, tag })
                const basis = !stornoPairIds && budgetId != null ? 'budget' : !stornoPairIds && earmarkId != null ? 'earmark' : 'voucher'
                const [res, balances, usage] = await Promise.all([
                    window.api.reports.summary({ ...basePayload, budgetId: budgetId ?? undefined, voucherIds: stornoPairIds ?? undefined, breakdownBasis: basis }),
                    cutoff ? window.api.reports.cashBalance({ to: cutoff, movementsFrom, includeEarmarks: true }) : undefined,
                    basis === 'budget' ? window.api.budgets.usage({ budgetId: budgetId!, from, to }) :
                        basis === 'earmark' ? window.api.bindings.usage({ earmarkId: earmarkId!, from, to, sphere }) : undefined
                ])
                const position = balances && cutoff ? accountPositionAt(balances, paymentAccounts, { to: cutoff, movementsFrom, paymentAccountId, paymentMethod }) : undefined
                if (!alive) return
                const breakdown = res.breakdown
                if (usage && breakdown) {
                    const sum = (kind: string) => breakdown.reduce((total, row) => total + (row.type === kind ? row.cents : 0), 0) / 100
                    const inGross = sum('IN'), outGross = sum('OUT')
                    const planned = ('budget' in usage ? usage.budget : usage.planned) ?? 0
                    setValues({ inGross, outGross, diff: inGross - outGross, planned, remaining: usage.remaining, openingPurposes: res.openingPurposes, breakdown })
                } else {
                    const t = res.byType || []
                    const inGross = t.find((x) => x.key === 'IN')?.gross || 0
                    const outGross = t.find(x => x.key === 'OUT')?.gross || 0
                    const transferGrossRaw = t.find((x) => x.key === 'TRANSFER')?.gross || 0
                    const transferGross = Math.abs(transferGrossRaw)
                    const diff = Math.round((inGross - outGross) * 100) / 100
                    setValues({
                        inGross,
                        outGross,
                        diff,
                        bySphere: res.bySphere,
                        byPrimaryClassification: res.byPrimaryClassification,
                        classificationProfile: res.classificationProfile,
                        transferGross,
                        openingPurposes: res.openingPurposes,
                        breakdown: res.breakdown,
                        position, cutoff,
                        positionLabel: paymentAccountId || paymentMethod ? 'Kontostand' : 'Gesamtbestand',
                        bookingAccounts: res.byPaymentAccount?.filter(a => paymentAccountId == null || a.accountId === paymentAccountId || a.bookingNet),
                    })
                }
            } catch (error) {
                if (alive) {
                    setValues(null)
                    console.error('Buchungssummen konnten nicht geladen werden.', error)
                }
            }
        }
        run()
        return () => { alive = false }
    }, [from, to, paymentMethod, paymentAccountId, sphere, type, earmarkId, budgetId, q, tag, refreshKey, primaryClassificationValueId, cutoff, paymentAccounts, stornoPairIds, movementsFrom])
    
    const fmt = useMemo(() => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }), [])

    useEffect(() => {
        if (!recentKind) return
        const closeOnOutsideClick = (event: MouseEvent) => {
            if (recentPopoverRef.current && !recentPopoverRef.current.contains(event.target as Node)) setRecentKind(null)
        }
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setRecentKind(null)
        }
        document.addEventListener('mousedown', closeOnOutsideClick)
        document.addEventListener('keydown', closeOnEscape)
        return () => {
            document.removeEventListener('mousedown', closeOnOutsideClick)
            document.removeEventListener('keydown', closeOnEscape)
        }
    }, [recentKind])
    
    if (!values) return null
    
    const inVal = values?.inGross ?? 0
    const outVal = values?.outGross ?? 0
    const diffVal = values?.diff ?? 0
    const plannedVal = values?.planned ?? 0
    const hasPlannedBudget = plannedVal > 0
    const remainingVal = values?.remaining ?? (plannedVal + diffVal)
    const summaryVal = hasPlannedBudget ? remainingVal : diffVal
    const summaryLabel = hasPlannedBudget ? 'Rest' : diffVal >= 0 ? 'Überschuss' : 'Defizit'
    const isGeneralProfile = values?.classificationProfile === 'GENERAL'
    const totalClassificationSource = (isGeneralProfile ? values.byPrimaryClassification : values.bySphere) ?? []
    const transferHint = values.transferGross ? `Umbuchungen: ${fmt.format(values.transferGross)}` : undefined
    const recentPopoverLeft = recentKind === 'IN' ? incomeStatRef.current?.offsetLeft : expenseStatRef.current?.offsetLeft

    const toggleRecentBookings = async (kind: 'IN' | 'OUT') => {
        if (recentKind === kind) {
            setRecentKind(null)
            return
        }

        setRecentKind(kind)
        setRecentLoading(true)
        try {
            const payload = buildFilterTotalsPayload({ from, to, paymentMethod, paymentAccountId, sphere, primaryClassificationValueId, earmarkId, q, tag })
            const result = await window.api?.vouchers.list?.({ ...payload, budgetId, voucherIds: stornoPairIds ?? undefined, type: kind, limit: 10, offset: 0, sort: 'DESC' } as any)
            setRecentRows((result as any)?.rows || [])
        } catch {
            setRecentRows([])
        } finally {
            setRecentLoading(false)
        }
    }

    return (
        <div className="filter-totals-card" ref={recentPopoverRef}>
            <div className="filter-totals-compact-row">
                {/* Stats Grid */}
                <div className="filter-totals-stats">
                {hasPlannedBudget && (
                    <HoverTooltip
                        className="tooltip-modal"
                        content={<TooltipList title="Budget" rows={[{ key: 'Festgelegt', value: fmt.format(plannedVal), dotColor: 'var(--accent)' }]} />}
                    >
                        {({ ref, props }) => (
                            <div ref={ref} {...props} tabIndex={0} className="filter-totals-stat filter-totals-stat--diff">
                                <div className="filter-totals-stat__icon">€</div>
                                <div className="filter-totals-stat__content">
                                    <span className="filter-totals-stat__label">Budget</span>
                                    <span className="filter-totals-stat__value">{fmt.format(plannedVal)}</span>
                                </div>
                            </div>
                        )}
                    </HoverTooltip>
                )}
                {/* IN Card */}
                <HoverTooltip
                    scrollable className="tooltip-modal"
                    content={recentKind === 'IN' ? undefined : <BookingBreakdown title="Einnahmen nach Konto" scope="IN" openingPurposes={openingsInPeriod(values.openingPurposes, paymentAccounts, from, to)} rows={values.breakdown ?? []} />}
                >
                    {({ ref, props }) => (
                        <button ref={(node) => { ref(node); incomeStatRef.current = node }} {...props} type="button" onClick={() => void toggleRecentBookings('IN')} className="filter-totals-stat filter-totals-stat--in" aria-expanded={recentKind === 'IN'} aria-controls="recent-income-bookings">
                            <div className="filter-totals-stat__icon">↓</div>
                            <div className="filter-totals-stat__content">
                                <span className="filter-totals-stat__label">Einnahmen</span>
                                <span className="filter-totals-stat__value">{fmt.format(inVal)}</span>
                            </div>
                        </button>
                    )}
                </HoverTooltip>
                
                {/* OUT Card */}
                <HoverTooltip
                    scrollable className="tooltip-modal"
                    content={recentKind === 'OUT' ? undefined : <><BookingBreakdown title="Ausgaben nach Konto" scope="OUT" rows={values.breakdown ?? []} />
                        {transferHint && <div className="tooltip-modal__hint">{transferHint}</div>}</>}
                >
                    {({ ref, props }) => (
                        <button ref={(node) => { ref(node); expenseStatRef.current = node }} {...props} type="button" onClick={() => void toggleRecentBookings('OUT')} className="filter-totals-stat filter-totals-stat--out" aria-expanded={recentKind === 'OUT'} aria-controls="recent-expense-bookings">
                            <div className="filter-totals-stat__icon">↑</div>
                            <div className="filter-totals-stat__content">
                                <span className="filter-totals-stat__label">Ausgaben</span>
                                <span className="filter-totals-stat__value">{fmt.format(outVal)}</span>
                            </div>
                        </button>
                    )}
                </HoverTooltip>
                
                {/* Divider */}
                <div className="filter-totals-divider">
                    <span>=</span>
                </div>
                
                {/* Diff Card */}
                {values.planned !== undefined ? (
                    <HoverTooltip scrollable
                        className="tooltip-modal"
                        content={
                            (() => {
                                const diffRows: Array<{ key: string; value: string; dotColor?: string }> = hasPlannedBudget
                                    ? [
                                        { key: 'Budget', value: fmt.format(plannedVal), dotColor: 'var(--accent)' },
                                        { key: 'Einnahmen', value: fmt.format(inVal), dotColor: 'var(--success)' },
                                        { key: 'Ausgaben', value: fmt.format(outVal), dotColor: 'var(--danger)' },
                                        { key: 'Rest', value: fmt.format(remainingVal), dotColor: remainingVal >= 0 ? 'var(--success)' : 'var(--danger)' }
                                    ]
                                    : [{
                                        key: diffVal >= 0 ? 'Mehr eingenommen als ausgegeben' : 'Mehr ausgegeben als eingenommen',
                                        value: fmt.format(Math.abs(diffVal)),
                                        dotColor: diffVal >= 0 ? 'var(--success)' : 'var(--danger)'
                                    }]
                                return (
                                    <><TooltipList
                                        title={hasPlannedBudget ? 'Restbudget' : diffVal >= 0 ? 'Überschuss' : 'Defizit'}
                                        rows={diffRows}
                                    /><BookingBreakdown title="Buchungssaldo nach Konto" scope="saldo" rows={values.breakdown ?? []} /></>
                                )
                            })()
                        }
                    >
                        {({ ref, props }) => (
                            <div
                                ref={ref}
                                {...props}
                                tabIndex={0}
                                className={`filter-totals-stat filter-totals-stat--diff ${summaryVal >= 0 ? 'positive' : 'negative'}`}
                            >
                                <div className="filter-totals-stat__icon">{hasPlannedBudget ? '€' : summaryVal >= 0 ? '✓' : '!'}</div>
                                <div className="filter-totals-stat__content">
                                    <span className="filter-totals-stat__label">{summaryLabel}</span>
                                    <span className="filter-totals-stat__value">{fmt.format(Math.abs(summaryVal))}</span>
                                </div>
                            </div>
                        )}
                    </HoverTooltip>
                ) : <BookingBalanceStat layout="classic" kind="period" income={inVal} expense={outVal} accounts={values.bookingAccounts} breakdown={values.breakdown} />}
                {values.cutoff && <BookingBalanceStat layout="classic" kind="position" label={values.positionLabel ?? 'Gesamtbestand'}
                    date={new Intl.DateTimeFormat('de-DE').format(new Date(values.cutoff + 'T12:00:00'))} position={values.position?.movementsFrom === movementsFrom ? values.position : undefined} />}
                </div>

                {/* Classification breakdown mini badges */}
                <BookingClassificationBadges totals={totalClassificationSource} general={isGeneralProfile} rows={values.breakdown ?? []} />
            </div>
            {recentKind && (
                <div id={recentKind === 'IN' ? 'recent-income-bookings' : 'recent-expense-bookings'} className={`filter-totals-recent-popover filter-totals-recent-popover--${recentKind.toLowerCase()}`} style={{ left: recentPopoverLeft }} role="dialog" aria-label={`Letzte ${recentKind === 'IN' ? 'Einnahmen' : 'Ausgaben'}`}>
                    <div className="filter-totals-recent-popover__header">
                        <strong>Letzte 10 {recentKind === 'IN' ? 'Einnahmen' : 'Ausgaben'}</strong>
                        <span>Doppelklick für Details</span>
                    </div>
                    {recentLoading ? <div className="filter-totals-recent-popover__empty">Lade Buchungen …</div> : recentRows.length === 0 ? (
                        <div className="filter-totals-recent-popover__empty">Keine passenden Buchungen.</div>
                    ) : (
                        <div className="filter-totals-recent-popover__list">
                            {recentRows.map((row) => (
                                <button key={row.id} type="button" className="filter-totals-recent-row" title="Doppelklick öffnet die Details" onDoubleClick={() => { setRecentKind(null); onOpenVoucher?.(row) }}>
                                    <span className="filter-totals-recent-row__date">{row.date}</span>
                                    <span className="filter-totals-recent-row__description">{row.description || 'Ohne Beschreibung'}</span>
                                    <strong>{fmt.format(Math.abs(Number(row.grossAmount || 0)))}</strong>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

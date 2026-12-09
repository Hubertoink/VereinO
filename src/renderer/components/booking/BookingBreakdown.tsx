import React from 'react'
import { IconBookmark } from '@tabler/icons-react'
import type { BookingBreakdownRow } from '../../../../shared/bookingBreakdown'
import HoverTooltip from '../common/HoverTooltip'

const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
type Scope = 'IN' | 'OUT' | 'saldo' | 'volume' | 'position'

export function openingsInPeriod(rows: BookingBreakdownRow[] | undefined, accounts: { id: number; openingDate?: string | null }[], from?: string, to?: string) {
  if (!from && !to) return rows
  const eligible = new Set(accounts.filter(({ openingDate }) => openingDate && (!from || openingDate >= from) && (!to || openingDate <= to)).map(account => account.id))
  return rows?.filter(row => row.accountId != null && eligible.has(row.accountId))
}
type Group = { id: number | null; name: string; color?: string | null; cents: number; purposes: Map<number | null, { name: string; cents: number }> }

export function BookingBreakdown({ rows, scope, title, emptyAccounts = [], openingPurposes }: {
  openingPurposes?: BookingBreakdownRow[]
  rows: BookingBreakdownRow[]
  scope: Scope
  title: string
  emptyAccounts?: { id: number; name: string; color?: string | null }[]
}) {
  const accounts = new Map<number | null, Group>()
  for (const account of emptyAccounts) accounts.set(account.id, { ...account, cents: 0, purposes: new Map() })
  const includeOpenings = scope === 'IN' && !!openingPurposes?.length
  const amounts = includeOpenings ? [...rows.filter(row => row.type === 'IN'), ...openingPurposes] : rows
  for (const row of amounts) {
    if (!includeOpenings && (scope === 'IN' || scope === 'OUT') && scope !== row.type) continue
    if (scope === 'saldo' && row.type !== 'IN' && row.type !== 'OUT') continue
    const cents = scope === 'saldo' && row.type === 'OUT' ? -row.cents : row.cents
    const group = accounts.get(row.accountId) ?? { id: row.accountId, name: row.accountName, color: row.accountColor, cents: 0, purposes: new Map() } as Group
    group.cents += cents
    const portion = group.purposes.get(row.earmarkId) ?? { name: row.earmarkName ?? 'Nicht zweckgebunden', cents: 0 }
    portion.cents += cents
    group.purposes.set(row.earmarkId, portion)
    accounts.set(row.accountId, group)
  }
  const ordered = [...accounts.values()]
  const free = ordered.reduce((sum, group) => sum + (group.purposes.get(null)?.cents ?? 0), 0)
  const bound = ordered.reduce((sum, group) => sum + group.cents, 0) - free
  return <section aria-label="Konten" className="booking-breakdown">
    <div className="tooltip-modal__title">{title}{includeOpenings && ' inkl. zweckgebundener Anfangsbestände'}</div>
    {!ordered.length && <div className="tooltip-modal__hint">Keine Beträge im gewählten Zeitraum.</div>}
    {ordered.length > 1 && !ordered.some(group => group.purposes.has(-1)) && <div className="booking-breakdown__group">
      <div className="tooltip-modal__row"><span>Zweckgebunden gesamt</span><strong>{money.format(bound / 100)}</strong></div>
      <div className="tooltip-modal__row"><span>Nicht zweckgebunden gesamt</span><strong>{money.format(free / 100)}</strong></div>
    </div>}
    {ordered.map(group => <div className="booking-breakdown__group" key={group.id ?? 'none'}>
      <div className="tooltip-modal__row"><strong className="tooltip-modal__key" style={{ '--tooltip-dot': group.color || 'var(--border)' } as React.CSSProperties}><span className="tooltip-modal__dot" />{group.name}</strong><strong>{money.format(group.cents / 100)}</strong></div>
      {[...group.purposes.entries()].filter(([, p]) => p.cents !== 0).sort(([a, x], [b, y]) =>
        Number(a == null) - Number(b == null) || x.name.localeCompare(y.name, 'de')).map(([id, p]) =>
        <div key={id ?? 'free'} className="tooltip-modal__row booking-breakdown__portion"><span>{id != null && id > 0 && <IconBookmark className="booking-breakdown__bookmark" size={13} aria-hidden="true" />}{p.name}</span><span>{money.format(p.cents / 100)}</span></div>)}
    </div>)}
  </section>
}

const spheres: Record<string, [string, string]> = {
  IDEELL: ['Ideeller Bereich', '#7C4DFF'], ZWECK: ['Zweckbetrieb', '#00BCD4'],
  VERMOEGEN: ['Vermögensverwaltung', '#FF9800'], WGB: ['Wirtschaftlicher Geschäftsbetrieb', '#E91E63']
}
export function BookingClassificationBadges({ totals, general, rows }: {
  totals: { key: string; color?: string | null; gross: number }[]
  general: boolean
  rows: BookingBreakdownRow[]
}) {
  const populated = totals.filter(item => item.gross !== 0)
  if (!populated.length) return null
  return <div className="filter-totals-spheres">{populated.map(item => {
    const [label, color] = general ? [item.key, item.color] : spheres[item.key] ?? [item.key, item.color]
    return <HoverTooltip key={item.key} scrollable className="tooltip-modal" content={
      <BookingBreakdown title={label + ' · Buchungsvolumen'} scope="volume" rows={rows.filter(row => (general ? row.classification : row.sphere) === item.key)} />
    }>{({ ref, props }) => <span ref={ref} {...props} tabIndex={0} className="filter-totals-sphere-badge" style={{ '--sphere-color': color || '#888' } as React.CSSProperties}>
      <span className="filter-totals-sphere-badge__dot" /><span className="filter-totals-sphere-badge__label">{item.key}</span>
      <span className="filter-totals-sphere-badge__value">{money.format(item.gross)}</span>
    </span>}</HoverTooltip>
  })}</div>
}

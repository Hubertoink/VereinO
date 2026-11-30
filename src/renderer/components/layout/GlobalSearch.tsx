import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconChevronDown, IconChevronRight, IconSearch, IconFileInvoice, IconSettings, IconX } from '@tabler/icons-react'
import { useUIPreferences } from '../../context/useUIPreferences'
import { COLOR_THEME_OPTIONS, BACKGROUND_IMAGE_OPTIONS } from '../../utils/appearanceOptions'
import { getNavIcon } from '../../utils/navIcons'
import type { NavItem, NavKey } from '../../utils/navItems'
import { visibleSettingsGroups } from '../../views/Settings/SettingsNav'
import type { TileKey } from '../../views/Settings/types'
import type { OrganizationProfile } from '../../../../shared/classification'
import { paymentLabel, signedAmount, type BookingPlusRow } from '../../views/BookingsPlus/bookingPlusHelpers'
import './globalSearch.css'

type Props = {
  collapsed: boolean
  items: NavItem[]
  profile: OrganizationProfile
  fmtDate: (date: string) => string
  onNavigate: (page: NavKey) => void
  onSettings: (tile: TileKey, anchor?: string) => void
  onVoucher: (voucher: BookingPlusRow) => void
  onMember: (id: number) => void
  onInvoice: (id: number) => void
  onAllBookings: (query: string) => void
}

const sections = [
  { label: 'Farben & Hintergrund', anchor: 'settings-appearance', keywords: 'Design Theme Farbtheme Hintergrundbild Dunkel Hell' },
  { label: 'Schriftgröße & Abstände', anchor: 'settings-density', keywords: 'Textgröße Dichte Darstellung' },
  { label: 'Navigation', anchor: 'settings-navigation', keywords: 'Menü Seitenleiste Sidebar' }
]
const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' })
const normalize = (value: string) => value.toLocaleLowerCase('de').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('ß', 'ss')

type Filter = 'Alle' | 'Buchungen' | 'Mitglieder' | 'Rechnungen'
const filters: Filter[] = ['Alle', 'Buchungen', 'Mitglieder', 'Rechnungen']
const currency = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const memberStatus = { ACTIVE: 'Aktiv', NEW: 'Neu', PAUSED: 'Pausiert', LEFT: 'Ausgetreten' }
type Query = { q: string; limit: number; offset: number }
const findBookings = (query: Query) => window.api.vouchers.list({ ...query, sort: 'DESC' })
const findMembers = (query: Query) => window.api.members.list({ ...query, sortBy: 'name' })
const findInvoices = (query: Query) => window.api.invoices.list({ ...query, unpaidOnly: true, sortBy: 'due' })

function useSearchPage<T>(load: (query: Query) => Promise<{ rows: T[]; total: number }>, term: string, limit: number, offset: number) {
  const [result, setResult] = useState<{ term: string; limit: number; offset: number; rows: T[]; total: number; error?: boolean } | null>(null)
  useEffect(() => {
    if (!term) { setResult(null); return }
    let current = true
    const timer = setTimeout(async () => {
      try {
        const page = await load({ q: term, limit, offset })
        if (current) setResult({ ...page, term, limit, offset })
      } catch {
        if (current) setResult({ term, limit, offset, rows: [], total: 0, error: true })
      }
    }, 160)
    return () => { current = false; clearTimeout(timer) }
  }, [load, term, limit, offset])
  return term && result?.term === term && result.offset === offset && result.limit === limit ? result : null
}

function AppearanceControls() {
  const preferences = useUIPreferences()
  return <div className="global-search-preferences">
    <label><span>Farb-Theme</span><span className="theme-card__swatch" data-theme={preferences.colorTheme} aria-hidden="true" />
      <select className="input" value={preferences.colorTheme} onChange={event => {
        const option = COLOR_THEME_OPTIONS.find(item => item.id === event.target.value)
        if (option) preferences.setColorTheme(option.id)
      }}>{COLOR_THEME_OPTIONS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
    </label>
    <label><span>Hintergrundbild</span><span aria-hidden="true" className={`bg-card__preview bg-card__preview--${preferences.backgroundImage}`} style={preferences.backgroundImage === 'custom' ? { backgroundImage: `url("${preferences.customBackgroundImage}")` } : undefined} />
      <select className="input" value={preferences.backgroundImage} onChange={event => {
        const option = BACKGROUND_IMAGE_OPTIONS.find(item => item.id === event.target.value)
        if (option) preferences.setBackgroundImage(option.id)
      }}>{BACKGROUND_IMAGE_OPTIONS.filter(item => item.id !== 'custom' || preferences.customBackgroundImage).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
    </label>
  </div>
}

export default function GlobalSearch(props: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [position, setPosition] = useState({ left: 8, top: 8 })
  const [filter, setFilter] = useState<Filter>('Alle')
  const [page, setPage] = useState(0)
  const term = query.trim()
  const membersEnabled = props.items.some(item => item.key === 'Mitglieder')
  const invoicesEnabled = props.items.some(item => item.key === 'Verbindlichkeiten')
  const showMembers = membersEnabled && (filter === 'Alle' || filter === 'Mitglieder')
  const showInvoices = invoicesEnabled && (filter === 'Alle' || filter === 'Rechnungen')
  const showBookings = filter === 'Alle' || filter === 'Buchungen'
  const limit = filter === 'Alle' ? 3 : 10
  const found = useSearchPage(findBookings, open && showBookings ? term : '', limit, page * limit)
  const members = useSearchPage(findMembers, open && showMembers ? term : '', limit, page * limit)
  const invoices = useSearchPage(findInvoices, open && showInvoices ? term : '', limit, page * limit)
  const loading = (showBookings && !found) || (showMembers && !members) || (showInvoices && !invoices)
  function selectFilter(next: Filter) {
    setFilter(next)
    setPage(0)
    input.current?.focus()
  }

  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!open) { setQuery(''); setExpanded(false); setFilter('Alle'); setPage(0) }
  }, [open])
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return
      if (document.querySelector('dialog[open], .modal-overlay, [aria-modal="true"]:not(.app-sidebar)')) return
      event.preventDefault()
      setOpen(true)
      input.current?.focus()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  useLayoutEffect(() => {
    if (!open || !trigger.current) return
    const place = () => {
      const rect = trigger.current!.getBoundingClientRect()
      setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 448)), top: Math.min(rect.bottom + 5, window.innerHeight - 100) })
    }
    place()
    input.current?.focus()
    const observer = new ResizeObserver(place)
    observer.observe(trigger.current)
    window.addEventListener('resize', place)
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => { observer.disconnect(); window.removeEventListener('resize', place); document.removeEventListener('pointerdown', outside) }
  }, [open])
  const destinations = [
    ...props.items.map(item => ({ label: item.label, path: 'Navigation', keywords: '', anchor: '', icon: getNavIcon(item.key), action: () => props.onNavigate(item.key) })),
    ...visibleSettingsGroups(props.profile).flatMap(group => group.items.map(item => ({ label: item.label, path: `Einstellungen › ${group.label}`, keywords: item.shortLabel, anchor: '', icon: <IconSettings size={18} />, action: () => props.onSettings(item.key) }))),
    ...sections.map(section => ({ ...section, path: 'Einstellungen › Darstellung', icon: <IconSettings size={18} />, action: () => props.onSettings('general', section.anchor) }))
  ]
  const words = normalize(term).split(/\s+/)
  const matches = destinations.filter(item => words.every(word => normalize([item.label, item.keywords, item.path].join(' ')).includes(word)))
    .sort((a, b) => Number(normalize(b.label).startsWith(normalize(term))) - Number(normalize(a.label).startsWith(normalize(term))))
  const hasDestinations = filter === 'Alle' && matches.length > 0
  const total = (found?.total || 0) + (members?.total || 0) + (invoices?.total || 0)
  const failed = [found?.error && 'Buchungen', members?.error && 'Mitglieder', invoices?.error && 'Rechnungen'].filter(Boolean)
  const bookings = found && found.rows.length > 0 && <section><h3>Buchungen</h3>{found.rows.map(row =>
    <button type="button" key={row.id} className="global-search-booking" onClick={() => { close(); props.onVoucher(row) }}>
      <strong>{row.description || row.voucherNo}</strong><b data-kind={row.type}>{money.format(signedAmount(row))}</b>
      <small>{props.fmtDate(row.date)} · {paymentLabel(row)} · {row.voucherNo}</small>
    </button>)}
    <button className="global-search-more" onClick={() => { close(); props.onAllBookings(term) }}>{found.total === 1 ? 'In Buchungsliste anzeigen' : `Alle ${found.total} Buchungstreffer anzeigen`} <IconChevronRight size={15} /></button>
  </section>
  return <>
    <button ref={trigger} type="button" className={`global-search-trigger${props.collapsed ? ' is-compact' : ''}`} aria-label="Globale Suche" aria-haspopup="dialog" aria-expanded={open} title="Globale Suche (Strg+K)" onClick={() => setOpen(!open)}>
      <IconSearch size={17} />{!props.collapsed && <><span>Global suchen …</span><kbd>Strg K</kbd></>}
    </button>
    {open && createPortal(<div ref={panel} role="dialog" aria-label="Globale Suche" className="global-search-panel" style={{ ...position, maxHeight: `min(480px, calc(100dvh - ${position.top + 8}px))` }}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node) && event.relatedTarget !== trigger.current) setOpen(false) }}
      onKeyDown={event => {
        if (event.key === 'Tab') event.stopPropagation()
        if (event.key === 'Escape') {
          event.stopPropagation(); event.preventDefault()
          if (expanded) { setExpanded(false); input.current?.focus() } else close()
          return
        }
        if (event.target instanceof HTMLSelectElement) return
        const buttons = Array.from(panel.current!.querySelectorAll<HTMLButtonElement>('.global-search-results button'))
        if (event.key === 'Enter' && event.target === input.current) { event.preventDefault(); buttons[0]?.click() }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
          const next = event.key === 'ArrowDown' ? index + 1 : index < 0 ? buttons.length - 1 : index - 1
          const target = buttons[next] || input.current
          target?.focus()
        }
      }}>
      <div className="global-search-input"><IconSearch size={18} /><input ref={input} aria-label="Suchbegriff" placeholder="Global suchen …" value={query} onChange={event => { setQuery(event.target.value); setPage(0); if (!event.target.value.trim()) setFilter('Alle'); setExpanded(false) }} /><button type="button" aria-label="Suche schließen" onClick={close}><IconX size={16} /></button></div>
      {term && <div className="global-search-filters" role="group" aria-label="Treffer filtern">
        {filters.filter(kind => (kind !== 'Mitglieder' || membersEnabled) && (kind !== 'Rechnungen' || invoicesEnabled)).map(kind =>
          <button key={kind} type="button" aria-pressed={filter === kind} onClick={() => selectFilter(kind)}>{kind}</button>)}
      </div>}
      <div className="global-search-results">
        {term.startsWith('#') && bookings}
        {hasDestinations && <section><h3>{term ? 'Navigation & Einstellungen' : 'Navigation'}</h3>{(term ? matches : matches.slice(0, props.items.length)).map(item =>
          <div key={item.path + item.label}>
            <div className="global-search-destination"><button type="button" onClick={() => { close(); item.action() }}>{item.icon}<span><strong>{item.label}</strong><small>{item.path}</small></span><IconChevronRight size={15} /></button>
            {item.anchor === 'settings-appearance' && <button type="button" aria-label="Erscheinungsbild direkt ändern" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><IconChevronDown size={17} /></button>}</div>
            {item.anchor === 'settings-appearance' && expanded && <AppearanceControls />}
          </div>)}</section>}
        {!term.startsWith('#') && bookings}
        {!!members?.rows.length && <section><h3>Mitglieder</h3>{members.rows.map(member => {
          const names = member.name.trim().split(/\s+/)
          const initials = (names[0].slice(0, 1) + (names.length > 1 ? names[names.length - 1].slice(0, 1) : '')).toLocaleUpperCase('de')
          return <button type="button" className="global-search-member" key={member.id} onClick={() => { close(); props.onMember(member.id) }}>
            <span className="global-search-avatar" aria-hidden="true">{initials}</span>
            <span><strong>{member.name}</strong><small>{[member.memberNo && `Nr. ${member.memberNo}`, member.email].filter(Boolean).join(' · ')}</small></span>
            <small>{memberStatus[member.status]}</small>
          </button>
        })}{filter === 'Alle' && members.total > limit && <button className="global-search-more" onClick={() => selectFilter('Mitglieder')}>Alle {members.total} Mitglieder anzeigen <IconChevronRight size={15} /></button>}</section>}
        {!!invoices?.rows.length && <section><h3>Offene Rechnungen</h3>{invoices.rows.map(invoice =>
          <button type="button" className="global-search-invoice" key={invoice.id} onClick={() => { close(); props.onInvoice(invoice.id) }}>
            <IconFileInvoice size={21} aria-hidden="true" />
            <span><small>{invoice.voucherType === 'IN' ? 'Forderung' : 'Verbindlichkeit'} · {invoice.invoiceNo || `#${invoice.id}`}</small><strong>{invoice.party}</strong>
              <small>{invoice.dueDate ? `Fällig am ${props.fmtDate(invoice.dueDate)}` : 'Ohne Fälligkeitsdatum'}</small></span>
            <span className="global-search-remaining"><small>Restbetrag</small><b>{currency.format(invoice.grossAmount - invoice.paidSum)}</b></span>
          </button>)}{filter === 'Alle' && invoices.total > limit && <button className="global-search-more" onClick={() => selectFilter('Rechnungen')}>Alle {invoices.total} Rechnungen anzeigen <IconChevronRight size={15} /></button>}</section>}
        {term && loading && <small role="status">Treffer werden gesucht …</small>}
        {!!failed.length && <small role="alert">{failed.join(', ')} konnten nicht geladen werden.</small>}
        {term && !loading && !failed.length && !total && !hasDestinations && <small role="status">Keine Treffer für „{term}“.</small>}
        {filter !== 'Alle' && total > limit && <div className="global-search-paging">
          <button disabled={!page} onClick={() => setPage(page - 1)}>Zurück</button><small>Seite {page + 1} von {Math.ceil(total / limit)}</small>
          <button disabled={(page + 1) * limit >= total} onClick={() => setPage(page + 1)}>Weiter</button>
        </div>}
      </div>
    </div>, document.body)}
  </>
}

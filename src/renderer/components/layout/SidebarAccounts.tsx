import { useEffect, useState } from 'react';
import { addDataChangedListener } from '../../utils/refresh'
import { useWorkYear } from '../../context/WorkYearContext'

type Account = { id: number; name: string; balance: number; isActive: number; color?: string | null }
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const localToday = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function SidebarAccounts({ selectedId, onSelect }: { selectedId?: number | null; onSelect: (id: number) => void }) {
  const { activeYear, movementsFrom } = useWorkYear()
  const [showAll, setShowAll] = useState(false)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let disposed = false
    let request = 0
    const load = async () => {
      const current = ++request
      setStatus('loading')
      try {
        const today = localToday()
        const to = activeYear && activeYear !== Number(today.slice(0, 4)) ? `${activeYear}-12-31` : today
        const result = await window.api.reports.cashBalance({ to, movementsFrom })
        if (disposed || current !== request) return
        setAccounts((result.accounts || []).filter(account => account.id > 0))
        setStatus('ready')
      } catch {
        if (!disposed && current === request) { setAccounts([]); setStatus('error') }
      }
    }
    const switchOrganization = () => { setAccounts([]); setShowAll(false); void load() }
    const offSwitch = window.api.organizations.onSwitched(switchOrganization)
    const offChange = addDataChangedListener(['vouchers', 'settings', 'organizations'], () => { void load() })
    window.addEventListener('focus', load)
    let midnightTimer: ReturnType<typeof setTimeout>
    const scheduleMidnight = () => {
      const now = new Date()
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      midnightTimer = setTimeout(() => { void load(); scheduleMidnight() }, tomorrow.getTime() - now.getTime() + 100)
    }
    scheduleMidnight()
    void load()
    return () => { disposed = true; offSwitch?.(); offChange(); window.removeEventListener('focus', load); clearTimeout(midnightTimer) }
  }, [retry, activeYear, movementsFrom])
  const visible = showAll ? accounts : accounts.slice(0, 3)
  const total = accounts.reduce((cents, account) => cents + Math.round(account.balance * 100), 0) / 100
  return <div className="sidebar-accounts">
    <p className="sidebar-section-caption">Zahlkonten</p>
    <div className="sidebar-accounts-content">
      <p className="sidebar-accounts-caption">
        <span>{movementsFrom ? `Bestand ${activeYear}` : 'Kontostand'}</span>
        {status === 'ready' && <span className={`sidebar-account-balance${total < 0 ? ' is-negative' : ''}`}>{euro.format(total)}</span>}
      </p>
      {status === 'loading' && <p className="sidebar-accounts-message" role="status">Bestände werden geladen …</p>}
      {status === 'error' && <div className="sidebar-accounts-message" role="status">Bestände nicht verfügbar.<button type="button" className="sidebar-accounts-more" onClick={() => setRetry(value => value + 1)}>Erneut laden</button></div>}
      {status === 'ready' && !accounts.length && <p className="sidebar-accounts-message">Noch keine Zahlkonten angelegt.</p>}
      {status === 'ready' && visible.map(account => <button key={account.id} type="button" className={`sidebar-account${selectedId === account.id ? ' is-selected' : ''}`} aria-pressed={selectedId === account.id} onClick={() => onSelect(account.id)} title={`${account.name}${account.isActive === 0 ? ' (inaktiv)' : ''}: ${euro.format(account.balance)} – Buchungen anzeigen`}>
        <span className="sidebar-account-name"><span className="sidebar-account-dot" style={{ backgroundColor: account.color || 'var(--text-dim)' }} />{account.name}{account.isActive === 0 && <small> (inaktiv)</small>}</span>
        <span className={`sidebar-account-balance${account.balance < 0 ? ' is-negative' : ''}`}>{euro.format(account.balance)}</span>
      </button>)}
      {status === 'ready' && accounts.length > 3 && <button type="button" className="sidebar-accounts-more" aria-expanded={showAll} onClick={() => setShowAll(value => !value)}>{showAll ? 'Weniger anzeigen' : `Alle Zahlkonten (${accounts.length}) …`}</button>}
    </div>
  </div>
}

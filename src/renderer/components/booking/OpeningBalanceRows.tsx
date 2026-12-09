import { useEffect, useState, type ComponentProps } from 'react'
import { IconBrandPaypal, IconBuildingBank, IconCash, IconChevronDown, IconCreditCard, IconPencil, IconStack2, IconWallet } from '@tabler/icons-react'
import { cleanIpcErrorMessage } from '../../../../shared/ipcError'
import { sameOpening, type OpeningAllocation } from '../../../../shared/accountOpening'
import { openingAllocationLabel, openingDraft, openingLabel, parseOpening, type OpeningDraft } from '../../utils/accountOpening'
import { OpeningAllocations } from '../common/AccountOpeningFields'
import CompactPopover from '../CompactPopover'
import MasterDataDialog from '../common/MasterDataDialog'

type Account = { id: number; name: string; kind?: string | null; color?: string | null; openingDate?: string | null; openingCents?: number | null; openingAllocations?: OpeningAllocation[] }
type AccountWithOpening = Account & { openingDate: string; openingCents: number }
const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const accountIcons = { BANK: IconBuildingBank, CASH: IconCash, CARD: IconCreditCard, PAYPAL: IconBrandPaypal }

function AccountIcon({ account }: { account: Account }) {
  const Icon = accountIcons[account.kind as keyof typeof accountIcons] ?? IconWallet
  return <Icon size={20} color={account.color || 'currentColor'} aria-hidden="true" />
}

function localDate(iso: string) {
  return iso.split('-').reverse().join('.')
}
type Filters = { from?: string; to?: string; paymentAccountId?: number | null; paymentMethod?: string | null; budgetId?: number | null; earmarkId?: number | null; q?: string | null }

export default function OpeningBalanceRows({ accounts, filters, assignmentName }: {
  accounts: Account[]; filters: Filters; assignmentName: (row: OpeningAllocation) => string | undefined
}) {
  const [anchor, setAnchor] = useState<ComponentProps<typeof CompactPopover>['anchor'] | null>(null)
  const [edit, setEdit] = useState<{ account: AccountWithOpening; draft: OpeningDraft } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => window.api.organizations?.onSwitched?.(() => { setEdit(null); setAnchor(null) }), [])
  const query = filters.q?.trim().toLocaleLowerCase('de')
  const visible = accounts.filter((account): account is AccountWithOpening => {
    const date = account.openingDate
    if (!date || !account.openingCents || (filters.to && date > filters.to)) return false
    if (filters.paymentAccountId && account.id !== filters.paymentAccountId) return false
    if (filters.paymentMethod && (account.kind === 'CASH' ? 'BAR' : 'BANK') !== filters.paymentMethod) return false
    if (filters.budgetId && !account.openingAllocations?.some(row => row.kind === 'budget' && row.id === filters.budgetId)) return false
    if (filters.earmarkId && !account.openingAllocations?.some(row => row.kind === 'earmark' && row.id === filters.earmarkId)) return false
    return !query || (account.name + ' ' + openingLabel(account)).toLocaleLowerCase('de').includes(query)
  })
  const total = visible.reduce((sum, account) => sum + account.openingCents, 0)
  async function save() {
    if (!edit || busy) return
    setError('')
    try {
      const previous = parseOpening(openingDraft(edit.account))
      const opening = parseOpening(edit.draft)
      if (!sameOpening(previous, opening)) {
        setBusy(true)
        await window.api.paymentAccounts.setOpenings([{ accountId: edit.account.id, previous, opening }])
      }
      setEdit(null)
    } catch (reason) { setError(cleanIpcErrorMessage(reason instanceof Error ? reason.message : String(reason))) }
    finally { setBusy(false) }
  }
  return <>
    {visible.length > 0 && <>
      <button type="button" className="btn journal-openings" aria-haspopup="dialog" aria-expanded={!!anchor}
        aria-label={`Anfangsbestände (${visible.length}), gesamt ${eur.format(total / 100)}`}
        title={`Anfangsbestände anzeigen · ${eur.format(total / 100)}`}
        onClick={event => {
          const trigger = event.currentTarget
          const rect = trigger.getBoundingClientRect()
          setAnchor(anchor ? null : { trigger, x: rect.right, y: rect.bottom, placement: 'bottom-end' })
        }}>
        <IconStack2 size={16} aria-hidden="true" /><span className="journal-opening-label">Anfangsbestände</span>
        <strong>{eur.format(total / 100)}</strong><IconChevronDown size={14} aria-hidden="true" />
      </button>
      {anchor && <CompactPopover label={`Anfangsbestände (${visible.length})`} anchor={anchor} onClose={() => setAnchor(null)} className="journal-opening-popover">
      <ul className="journal-opening-rows">{visible.map(account => <li key={account.id} className="journal-opening-row">
        <AccountIcon account={account} />
        <div className="journal-opening-account"><strong>{account.name}</strong>
          <small>Stichtag <time dateTime={account.openingDate}>{localDate(account.openingDate)}</time></small>
          {account.openingAllocations?.map(row => <small key={row.kind + row.id} className="journal-opening-allocation">
            {openingAllocationLabel(row, account.openingCents, assignmentName(row))}
          </small>)}
        </div>
        <strong className={account.openingCents < 0 ? 'negative' : 'positive'}>{eur.format(account.openingCents / 100)}</strong>
        <button type="button" className="btn ghost journal-opening-edit" title="Zuordnungen bearbeiten" aria-label={`Zuordnungen für ${account.name} bearbeiten`} onClick={() => {
          anchor.trigger.focus({ preventScroll: true })
          setAnchor(null)
          setError('')
          setEdit({ account, draft: openingDraft(account) })
        }}><IconPencil size={16} aria-hidden="true" /></button>
      </li>)}</ul>
      </CompactPopover>}
    </>}
    {edit && <MasterDataDialog compact opaque title="Anfangsbestand zuordnen" subtitle={edit.account.name} icon={<AccountIcon account={edit.account} />}
      busy={busy} onClose={() => setEdit(null)} onSave={save} footerHint="Die Zuordnungen wirken sich auf die verfügbaren Mittel aus.">
      <dl className="opening-assignment-facts">
        <div><dt>Anfangsbestand</dt><dd>{eur.format(edit.account.openingCents / 100)}</dd></div>
        <div><dt>Stichtag</dt><dd><time dateTime={edit.draft.date}>{localDate(edit.draft.date)}</time></dd></div>
      </dl>
      <OpeningAllocations value={edit.draft} amount={edit.account.openingCents / 100} onChange={draft => setEdit({ ...edit, draft })} />
      {error && <p role="alert">{error}</p>}
    </MasterDataDialog>}
  </>
}

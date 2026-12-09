import { listPaymentAccounts } from '../repositories/paymentAccounts'
import { listBindings } from '../repositories/bindings'
import { listBudgets } from '../repositories/budgets'

export function journalOpeningBalances(filters: {
  to?: string; paymentAccountId?: number; paymentMethod?: string; budgetId?: number; earmarkId?: number
  type?: string; sphere?: string; primaryClassificationValueId?: number; tag?: string; q?: string
}) {
  if (filters.type || filters.sphere || filters.primaryClassificationValueId || filters.tag) return []
  const query = filters.q?.trim().toLocaleLowerCase('de')
  const accounts = listPaymentAccounts().filter(a => a.openingDate && a.openingCents &&
    (!filters.to || a.openingDate <= filters.to) &&
    (!filters.paymentAccountId || a.id === filters.paymentAccountId) &&
    (!filters.paymentMethod || (a.kind === 'CASH' ? 'BAR' : 'BANK') === filters.paymentMethod) &&
    (!filters.budgetId || a.openingAllocations?.some(r => r.kind === 'budget' && r.id === filters.budgetId)) &&
    (!filters.earmarkId || a.openingAllocations?.some(r => r.kind === 'earmark' && r.id === filters.earmarkId)) &&
    (!query || a.name.toLocaleLowerCase('de').includes(query)))
  if (!accounts.length) return []
  const bindings = new Map(listBindings().map(b => [b.id, [b.code, b.name].filter(Boolean).join(' · ')]))
  const budgets = new Map(listBudgets({ includeArchived: true }).map(b =>
    [b.id, `${b.year} · ${b.name || b.categoryName || b.projectName || b.primaryClassificationName || b.sphere}`]))
  return accounts.map(a => ({
    name: a.name, date: a.openingDate!, cents: a.openingCents!,
    allocations: (a.openingAllocations ?? []).map(r => ({
      kind: r.kind === 'budget' ? 'Budget' : 'Zweckbindung',
      name: (r.kind === 'budget' ? budgets : bindings).get(r.id) ?? `#${r.id}`,
      cents: Math.sign(a.openingCents!) * r.amountCents
    }))
  }))
}

import { openingAllocationError, type AccountOpening, type OpeningAllocation } from '../../../shared/accountOpening'

type OpeningFields = { openingCents?: number | null; openingDate?: string | null; openingAllocations?: OpeningAllocation[] }
const currency = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const germanDate = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' })

export function openingLabel(account?: OpeningFields) {
  if (!account?.openingDate || !account.openingCents) return ''
  return `Anfangsbestand am ${germanDate.format(new Date(account.openingDate + 'T12:00:00'))} · ${currency.format(account.openingCents / 100)}`
}

export function openingAllocationLabel(row: OpeningAllocation, openingCents: number, name?: string) {
  const kind = row.kind === 'budget' ? 'Budget' : 'Zweckbindung'
  return `${kind} ${name || '#' + row.id} · ${currency.format(Math.sign(openingCents) * row.amountCents / 100)}`
}

export type OpeningDraft = { amount: string; date: string; allocations?: OpeningAllocation[] }
export const openingHint = 'Trage den Kontostand vor der ersten Buchung am Stichtag ein. Ohne Angabe gilt 0 €. Ist der Startbetrag bereits als Buchung erfasst, lass das Feld leer, damit er nur einmal zählt.'

export function openingDraft(account: OpeningFields): OpeningDraft {
  return { amount: account.openingCents ? (account.openingCents / 100).toFixed(2).replace('.', ',') : '', date: account.openingDate ?? '', ...(account.openingAllocations?.length ? { allocations: account.openingAllocations } : {}) }
}

export function parseOpening({ amount, date, allocations = [] }: OpeningDraft): AccountOpening | null {
  const value = amount.trim()
  if (!value && !allocations.length) return null
  if (!/^[+-]?\d+(?:[,.]\d{1,2})?$/.test(value)) throw new Error('Bitte gib einen Betrag mit höchstens zwei Nachkommastellen ein.')
  const amountCents = Math.round(Number(value.replace(',', '.')) * 100)
  if (!Number.isSafeInteger(amountCents)) throw new Error('Der Betrag ist zu groß.')
  const error = openingAllocationError(allocations, amountCents)
  if (error) throw new Error(error)
  if (!amountCents) return null
  if (!date) throw new Error('Bitte wähle einen Stichtag für den Anfangsbestand.')
  return { date, amountCents, ...(allocations.length && { allocations }) }
}

export type OpeningAllocation = { kind: 'budget' | 'earmark'; id: number; amountCents: number }
export type AccountOpening = { date: string; amountCents: number; allocations?: OpeningAllocation[] }

export function openingAllocationError(allocations: OpeningAllocation[], amountCents: number) {
  for (const kind of ['budget', 'earmark'] as const) {
    const rows = allocations.filter(row => row.kind === kind)
    const label = kind === 'budget' ? 'Budget' : 'Zweckbindung'
    if (rows.some(row => !Number.isSafeInteger(row.id) || row.id <= 0 || !Number.isSafeInteger(row.amountCents) || row.amountCents <= 0)) {
      return `Bitte für jede Zuordnung (${label}) ein Ziel und einen positiven Teilbetrag wählen.`
    }
    if (new Set(rows.map(row => row.id)).size !== rows.length) return `Doppelte Zuordnung (${label}).`
    if (rows.reduce((sum, row) => sum + row.amountCents, 0) > Math.abs(amountCents)) {
      return `Die Teilbeträge (${label}) übersteigen den Anfangsbestand.`
    }
  }
  return ''
}

export function sameOpening(a?: AccountOpening | null, b?: AccountOpening | null) {
  const left = a?.allocations ?? [], right = b?.allocations ?? []
  return a?.date === b?.date && a?.amountCents === b?.amountCents && left.length === right.length &&
    left.every(row => right.some(other => row.kind === other.kind && row.id === other.id && row.amountCents === other.amountCents))
}

export function sumOpeningCents(openings: AccountOpening[]) {
  return openings.reduce((total, opening) => total + opening.amountCents, 0)
}

export function openingCentsByPeriod(openings: AccountOpening[], daily: boolean) {
  const result = new Map<string, number>()
  for (const opening of openings) {
    const key = daily ? opening.date : opening.date.slice(0, 7)
    result.set(key, (result.get(key) ?? 0) + opening.amountCents)
  }
  return result
}

export function openingsByPeriod(openings: AccountOpening[], daily = false) {
    const periods = new Map<string, AccountOpening[]>()
    for (const opening of openings) {
        const key = daily ? opening.date : opening.date.slice(0, 7)
        const entries = periods.get(key)
        if (entries) entries.push(opening)
        else periods.set(key, [opening])
    }
    return periods
}

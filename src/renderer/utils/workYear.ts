export type WorkYearSettings = { enabled: boolean; year: number; showAll: boolean; includePreviousMovements: boolean }
export const workYearSettingsKey = 'ui.workYearSettings'

export function readWorkYearSettings(value: unknown, currentYear = new Date().getFullYear()): WorkYearSettings {
  const saved = value as Partial<WorkYearSettings> | null
  const year = saved?.year
  return {
    enabled: saved?.enabled === true,
    year: typeof year === 'number' && Number.isInteger(year) && year >= 1900 && year <= 9998 ? year : currentYear,
    showAll: saved?.showAll === true,
    includePreviousMovements: saved?.includePreviousMovements === true
  }
}

/** Intersect local filters with the working year. An inverted range deliberately matches no dates. */
export function workYearRange(year: number | undefined, from = '', to = '') {
  if (year === undefined) return { from, to }
  const start = `${year}-01-01`, end = `${year}-12-31`
  return { from: from && from > start ? from : start, to: to && to < end ? to : end }
}

export function workYearOptions(current: number, selected: number, years: number[]) {
  return [...new Set([current - 1, current, current + 1, selected - 1, selected, selected + 1, ...years])]
    .filter(year => Number.isInteger(year) && year >= 1900 && year <= 9998).sort((a, b) => b - a)
}

/** A new plan is independent: retain its structure, never its identity, bookings or remaining amount. */
export function budgetForNewYear<T extends { id?: number; year: number; amountPlanned: number; isArchived?: number; startDate?: string | null; endDate?: string | null }>(budget: T, year: number): T {
  return { ...budget, id: undefined, year, amountPlanned: 0, isArchived: 0, startDate: `${year}-01-01`, endDate: `${year}-12-31` }
}

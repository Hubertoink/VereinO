import { budgetForNewYear, readWorkYearSettings, workYearOptions, workYearRange } from '../renderer/utils/workYear'

test('existing organizations stay disabled and malformed preferences use safe defaults', () => {
  expect(readWorkYearSettings(undefined, 2026)).toEqual({ enabled: false, year: 2026, showAll: false, includePreviousMovements: false })
  expect(readWorkYearSettings({ enabled: 'true', year: 10000, showAll: 'false' }, 2026)).toEqual({ enabled: false, year: 2026, showAll: false, includePreviousMovements: false })
  expect(readWorkYearSettings({ enabled: true, year: 2024, showAll: true })).toEqual({ enabled: true, year: 2024, showAll: true, includePreviousMovements: false })
})

test('local filters can narrow the year but cannot escape it or select a different year by clearing dates', () => {
  expect(workYearRange(2026)).toEqual({ from: '2026-01-01', to: '2026-12-31' })
  expect(workYearRange(2026, '2025-01-01', '2027-12-31')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
  expect(workYearRange(2026, '2026-04-01', '2026-04-30')).toEqual({ from: '2026-04-01', to: '2026-04-30' })
  expect(workYearRange(2026, '2025-01-01', '2025-12-31')).toEqual({ from: '2026-01-01', to: '2025-12-31' })
  expect(workYearRange(undefined)).toEqual({ from: '', to: '' })
  expect(workYearRange(undefined, '2024-01-01', '2026-12-31')).toEqual({ from: '2024-01-01', to: '2026-12-31' })
})

test('years include existing budgets, old bookings and the next year without duplicates', () => {
  expect(workYearOptions(2026, 2024, [2020, 2024, 2026, NaN, 10000])).toEqual([2027, 2026, 2025, 2024, 2023, 2020])
})

test('a budget template creates a separate annual plan without a balance transfer', () => {
  const original = { id: 3, year: 2025, amountPlanned: 5000, isArchived: 1, startDate: '2025-03-01', endDate: '2025-06-30', name: 'Jugendarbeit', color: '#123456', primaryClassificationValueId: 4 }
  expect(budgetForNewYear(original, 2026)).toEqual({ ...original, id: undefined, year: 2026, amountPlanned: 0, isArchived: 0, startDate: '2026-01-01', endDate: '2026-12-31' })
  expect(original.id).toBe(3)
  expect(original.amountPlanned).toBe(5000)
})

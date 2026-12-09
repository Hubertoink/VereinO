jest.mock('../../electron/main/db/database', () => ({ getDb: jest.fn() }))
import { applyMigrations } from '../../electron/main/db/migrations'
import { ReportsCashBalanceOutput } from '../../electron/main/ipc/schemas/reports'
import { getDb } from '../../electron/main/db/database'
import { listAccountOpenings, previewOpeningVoucher } from '../../electron/main/repositories/accountOpenings'
import { buildDashboardMonths } from '../renderer/views/DashboardPlus/dashboardPlusModel'
import { accountPositionAt, totalAccountBalance } from '../renderer/utils/accountBalance'
import { cashBalance, listVoucherYears, monthlyVouchers, summarizeVouchers } from '../../electron/main/repositories/vouchers'
import { configureSetupAccounts, listPaymentAccounts, upsertPaymentAccount } from '../../electron/main/repositories/paymentAccounts'
import { bindingUsage } from '../../electron/main/repositories/bindings'
import { budgetUsage } from '../../electron/main/repositories/budgets'
import { setSetting } from '../../electron/main/services/settings'

const Sqlite = require('node:sqlite').DatabaseSync
let db: any
let bankId: number
const date = '2025-12-31'
const opening = { date, amountCents: -12345 }
const saveBank = (changes: Partial<Parameters<typeof upsertPaymentAccount>[0]>) =>
  upsertPaymentAccount({ id: bankId, name: 'Bank', kind: 'BANK', sortOrder: 2, ...changes })

beforeEach(() => {
  db = new Sqlite(':memory:')
  db.transaction = (fn: () => unknown) => () => {
    db.exec('BEGIN')
    try { const result = fn(); db.exec('COMMIT'); return result }
    catch (error) { db.exec('ROLLBACK'); throw error }
  }
  jest.mocked(getDb).mockReturnValue(db)
  applyMigrations(db)
  bankId = listPaymentAccounts().find(account => account.kind === 'BANK')!.id
  db.prepare(`INSERT INTO vouchers(year, seq_no, voucher_no, date, type, sphere, gross_amount, payment_method, payment_account_id)
    VALUES (2025, 1, 'START-1', ?, 'OUT', 'IDEELL', 123.45, 'BANK', ?)`).run(date, bankId)
})
afterEach(() => db.close())

test('journal breakdown reconciles splits, legacy amounts, reversals, transfers and opening funds in cents', () => {
  db.exec(`DELETE FROM vouchers;
    INSERT INTO budgets(id,year,sphere,amount_planned) VALUES (10,2026,'IDEELL',40);
    INSERT INTO earmarks(id,code,name) VALUES (10,'J','Jugend'), (11,'S','Sport');`)
  saveBank({ opening: { date, amountCents: 1000000, allocations: [{ kind: 'earmark', id: 10, amountCents: 600000 }] } })
  const cashId = listPaymentAccounts().find(a => a.kind === 'CASH')!.id
  const insert = db.prepare(`INSERT INTO vouchers(id,year,seq_no,voucher_no,date,type,sphere,gross_amount,payment_method,payment_account_id,earmark_id,earmark_amount)
    VALUES (?,2026,?,?, '2026-02-01',?,'IDEELL',?,'BANK',?,?,?)`)
  insert.run(1, 1, 'IN', 'IN', 200, null, 10, 90)
  insert.run(2, 2, 'OUT', 'OUT', 100, bankId, 10, 80)
  insert.run(3, 3, 'STORNO', 'OUT', -20, bankId, 10, 15)
  db.exec(`INSERT INTO voucher_earmarks(voucher_id,earmark_id,amount) VALUES (1,10,90),(1,11,30);
    UPDATE vouchers SET budget_id=10, budget_amount=45 WHERE id=1;`)
  db.prepare(`INSERT INTO vouchers(year,seq_no,voucher_no,date,type,sphere,gross_amount,transfer_from,transfer_to,transfer_from_account_id,transfer_to_account_id)
    VALUES (2026,4,'TRANSFER','2026-02-02','TRANSFER','IDEELL',50,'BANK','BAR',?,?)`).run(bankId, cashId)
  expect(summarizeVouchers({ breakdownBasis: 'voucher', from: '2026-01-01' }).openingPurposes).toEqual([])
  const period = summarizeVouchers({ breakdownBasis: 'voucher', from: '2026-01-01' }).breakdown!
  expect(summarizeVouchers({ breakdownBasis: 'voucher', from: date, to: date, earmarkId: 10 }).openingPurposes)
    .toMatchObject([{ accountId: bankId, earmarkId: 10, cents: 600000 }])
  expect(summarizeVouchers({ breakdownBasis: 'voucher', to: '2025-12-30' }).openingPurposes).toEqual([])
  expect(period.filter(r => r.type === 'IN').map(r => [r.earmarkId, r.cents])).toEqual([[null, 8000], [10, 9000], [11, 3000]])
  expect(period.filter(r => r.type === 'OUT').map(r => [r.earmarkId, r.cents])).toEqual([[null, 1500], [10, 6500]])
  expect(period.every(r => r.accountId === bankId)).toBe(true)
  expect(summarizeVouchers({ breakdownBasis: 'voucher', paymentAccountId: cashId }).breakdown)
    .toMatchObject([{ accountId: cashId, type: 'IN', cents: 5000 }])
  expect(summarizeVouchers({ breakdownBasis: 'earmark', earmarkId: 10 }).breakdown?.map(r => [r.type, r.cents]))
    .toEqual([['IN', 9000], ['OUT', 6500]])
  expect(summarizeVouchers({ breakdownBasis: 'budget', budgetId: 10 }).breakdown)
    .toMatchObject([{ earmarkName: 'Zweckanteil nicht bestimmbar', cents: 4500 }])
  const position = ReportsCashBalanceOutput.parse(cashBalance({ to: '2026-02-02', movementsFrom: '2026-01-01', includeEarmarks: true }))
  const bank = accountPositionAt(position, listPaymentAccounts(), { to: '2026-02-02', paymentAccountId: bankId })!
  const cents = (id: number | null) => bank.breakdown!.reduce((sum, r) => sum + (r.earmarkId === id ? r.cents : 0), 0)
  expect([cents(10), cents(11), cents(null)]).toEqual([602500, 3000, 401500])
  expect(cents(10) + cents(11) + cents(null)).toBe(bank.saldo * 100)
  for (const [cutoff, expected] of [['2025-12-30', 0], [date, 10000], ['2026-01-01', 10000]] as const) {
    const balances = ReportsCashBalanceOutput.parse(cashBalance({ to: cutoff, includeEarmarks: true }))
    const position = accountPositionAt(balances, listPaymentAccounts(), { to: cutoff, paymentAccountId: bankId })
    expect(position).toMatchObject({ saldo: expected, opening: expected })
    expect(position?.breakdown?.reduce((sum, row) => sum + row.cents, 0)).toBe(expected * 100)
  }
})

test('working-year balances exclude earlier movements and transfers while retaining configured openings', () => {
  db.exec('DELETE FROM vouchers')
  saveBank({ opening: { date: '2025-01-01', amountCents: 97470 } })
  const cashId = listPaymentAccounts().find(account => account.kind === 'CASH')!.id
  const insert = db.prepare(`INSERT INTO vouchers(year, seq_no, voucher_no, date, type, sphere, gross_amount, payment_method, payment_account_id)
    VALUES (?, ?, ?, ?, ?, 'IDEELL', ?, 'BANK', ?)`)
  insert.run(2025, 1, 'OLD', '2025-06-15', 'IN', 1000, bankId)
  const to = '2026-12-31', movementsFrom = '2026-01-01'
  expect(cashBalance({ to }).BANK).toBe(1974.70)
  expect(cashBalance({ to, movementsFrom }).BANK).toBe(974.70)
  insert.run(2026, 1, 'NEW', '2026-01-01', 'IN', 200, bankId)
  insert.run(2026, 2, 'EXPENSE', '2026-12-31', 'OUT', 50, bankId)
  insert.run(2027, 1, 'FUTURE', '2027-01-01', 'IN', 300, bankId)
  const transfer = db.prepare(`INSERT INTO vouchers(year,seq_no,voucher_no,date,type,sphere,gross_amount,transfer_from,transfer_to,transfer_from_account_id,transfer_to_account_id)
    VALUES (?,3,?,?,'TRANSFER','IDEELL',?,'BANK','BAR',?,?)`)
  transfer.run(2025, 'OLD-TRANSFER', '2025-12-31', 100, bankId, cashId)
  transfer.run(2026, 'NEW-TRANSFER', '2026-12-31', 25, bankId, cashId)
  expect(cashBalance({ to, movementsFrom })).toMatchObject({ BANK: 1099.70, BAR: 25 })
  expect(cashBalance({ to })).toMatchObject({ BANK: 1999.70, BAR: 125 })
  expect(cashBalance({ to, movementsFrom, paymentAccountId: bankId })).toMatchObject({ BANK: 1099.70, BAR: 0 })
  expect(cashBalance({ from: movementsFrom, to })).toMatchObject({ BANK: 125, BAR: 25 })
  expect(cashBalance({ to: '2024-12-31', movementsFrom: '2024-01-01' }).BANK).toBe(0)
})

test('upgrading preserves historical vouchers and their balances until the user explicitly converts one', () => {
  db.exec('DROP TABLE payment_account_openings; DELETE FROM migrations WHERE version=47')
  applyMigrations(db)
  expect(cashBalance({ to: date }).BANK).toBe(-123.45)
  expect(listPaymentAccounts().find(account => account.id === bankId)?.openingCents).toBeNull()
  expect(previewOpeningVoucher(bankId, 'START-1')).toMatchObject(opening)
  expect(db.prepare('SELECT COUNT(*) AS n FROM vouchers').get().n).toBe(1)
  saveBank({ opening, openingVoucherNo: 'START-1' })
  expect(listVoucherYears()).toEqual([2025])
  expect(cashBalance({ to: '2025-12-30' }).BANK).toBe(0)
  expect(cashBalance({ to: date }).BANK).toBe(-123.45)
  expect(cashBalance({ to: '2027-12-31' }).accounts.find(a => a.id === bankId)?.balance).toBe(-123.45)
  expect(cashBalance({ from: '2026-01-01', to: '2026-12-31' }).BANK).toBe(0)
  expect(cashBalance({ to: date, sphere: 'IDEELL' }).BANK).toBe(0)
  expect(db.prepare('SELECT COUNT(*) AS n FROM vouchers').get().n).toBe(0)
  expect(db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action IN ('OPENING_BALANCE','CONVERT_TO_OPENING')").get().n).toBe(2)
})

test('bank, cash and Dashboard Plus reconcile after converting a positive opening, including transfers', () => {
  db.exec('DELETE FROM vouchers')
  const cashId = listPaymentAccounts().find(account => account.kind === 'CASH')!.id
  const insert = db.prepare(`INSERT INTO vouchers(year, seq_no, voucher_no, date, type, sphere, gross_amount, payment_method, payment_account_id)
    VALUES (2026, ?, ?, ?, ?, 'IDEELL', ?, ?, ?)`)
  insert.run(1, 'START', '2026-01-01', 'IN', 1000, 'BANK', bankId)
  insert.run(2, 'IN', '2026-11-02', 'IN', 1250, 'BANK', bankId)
  insert.run(3, 'OUT', '2026-11-12', 'OUT', 973.87, 'BANK', bankId)
  insert.run(4, 'CASH-IN', '2026-11-13', 'IN', 118.58, 'BAR', cashId)
  insert.run(5, 'CASH-OUT', '2026-11-13', 'OUT', 1518.58, 'BAR', cashId)
  const to = '2026-11-18'
  const before = cashBalance({ to })
  saveBank({ opening: { date: '2026-01-01', amountCents: 100000 }, openingVoucherNo: 'START' })
  const after = cashBalance({ to })
  expect(after).toEqual(before)
  expect(after).toMatchObject({ BANK: 1276.13, BAR: -1400 })
  const months = buildDashboardMonths(['2026-01', '2026-11'], monthlyVouchers({ to, type: 'IN' }), monthlyVouchers({ to, type: 'OUT' }), 0, listAccountOpenings(to))
  expect(months[0].balance).toBe(1000)
  expect(months[1]).toMatchObject({ income: 1368.58, expense: 2492.45, balance: -123.87 })
  expect(totalAccountBalance(after)).toBe(months[1].balance)
  db.prepare(`INSERT INTO vouchers(year,seq_no,voucher_no,date,type,sphere,gross_amount,transfer_from,transfer_to,transfer_from_account_id,transfer_to_account_id)
    VALUES (2026,6,'TRANSFER',?,'TRANSFER','IDEELL',80,'BANK','BAR',?,?)`).run(to, bankId, cashId)
  const transferred = cashBalance({ to })
  expect(transferred.accounts.find(account => account.id === bankId)?.balance).toBe(1196.13)
  const november = { from: '2026-11-01', to }
  const bankTotals = summarizeVouchers({ ...november, paymentAccountId: bankId })
  expect(bankTotals.byPaymentAccount.find(a => a.accountId === bankId)?.bookingNet).toBe(196.13)
  const organization = summarizeVouchers(november).byPaymentAccount
  expect(organization.find(a => a.accountId === bankId)?.bookingNet).toBe(276.13)
  expect(organization.find(a => a.accountId === cashId)?.bookingNet).toBe(-1400)
  expect(accountPositionAt(ReportsCashBalanceOutput.parse(transferred), listPaymentAccounts(), { to, paymentAccountId: bankId }))
    .toMatchObject({ opening: 1000, saldo: 1196.13 })
  expect(totalAccountBalance(transferred)).toBe(-123.87)
})

test('failed conversions roll back account edits and preserve files, vouchers and balances', () => {
  expect(() => saveBank({ name: 'Fehler', opening, openingVoucherNo: 'FALSCH' })).toThrow('Belegnummer')
  db.exec("INSERT INTO voucher_files(voucher_id,file_name,file_path) VALUES(1,'original.pdf','original.pdf')")
  expect(() => saveBank({ name: 'Fehler', opening, openingVoucherNo: 'START-1' })).toThrow('verknüpft')
  expect(listPaymentAccounts().find(a => a.id === bankId)).toMatchObject({ name: 'Bank', openingDate: null, bookingCount: 1 })
  expect(db.prepare('SELECT COUNT(*) AS n FROM voucher_files').get().n).toBe(1)
})

test('keeps signed openings distinct per account, preserves omitted values and enforces period locks', () => {
  saveBank({ opening: { date, amountCents: 25000 } })
  saveBank({ color: '#112233' })
  const cash = listPaymentAccounts().find(a => a.kind === 'CASH')!
  upsertPaymentAccount({ ...cash, isActive: true, opening })
  expect(cashBalance({ to: date })).toMatchObject({ BANK: 126.55, BAR: -123.45 })
  expect(cashBalance({ to: date, paymentAccountId: cash.id })).toMatchObject({ BANK: 0, BAR: -123.45 })
  expect(() => saveBank({ opening: { date: '2026-02-30', amountCents: 100 } })).toThrow('Stichtag')
  expect(() => saveBank({ opening: null, previousOpening: opening })).toThrow('zwischenzeitlich')
  setSetting('period_lock', { closedUntil: date }, db)
  expect(() => saveBank({ opening: null })).toThrow('abgeschlossen')
  expect(() => saveBank({ opening: { date: '2026-01-01', amountCents: 25000 } })).toThrow('abgeschlossen')
  expect(cashBalance({ to: date }).BANK).toBe(126.55)
})

test('setup applies account choices and openings together without creating vouchers', () => {
  const cashId = listPaymentAccounts().find(account => account.kind === 'CASH')!.id
  const create = [{ name: 'Festkasse', kind: 'CASH' as const, opening }]
  expect(() => configureSetupAccounts({ create, activation: [{ accountId: bankId, active: false }], openings: [] })).toThrow('Buchungen')
  expect(listPaymentAccounts().some(account => account.name === 'Festkasse')).toBe(false)
  const rows = configureSetupAccounts({ create, activation: [{ accountId: cashId, active: false }], openings: [] })
  expect(rows.find(account => account.id === cashId)?.isActive).toBe(0)
  expect(rows.find(account => account.name === 'Festkasse')).toMatchObject({ isActive: 1, openingCents: opening.amountCents, openingDate: date })
  expect(db.prepare('SELECT COUNT(*) AS n FROM vouchers').get().n).toBe(1)
})

test('opening allocations can be reclassified after period close without changing cash, turnover or assignment movements', () => {
  db.exec(`DELETE FROM vouchers;
    INSERT INTO budgets(id,year,sphere,amount_planned) VALUES (10,2025,'IDEELL',40);
    INSERT INTO earmarks(id,code,name) VALUES (10,'J','Jugend'), (11,'S','Sport');`)
  const start = { date, amountCents: 120000, allocations: [
    { kind: 'budget' as const, id: 10, amountCents: 120000 },
    { kind: 'earmark' as const, id: 10, amountCents: 90000 }, { kind: 'earmark' as const, id: 11, amountCents: 30000 }
  ] }
  saveBank({ opening: start })
  expect(listPaymentAccounts().find(a => a.id === bankId)?.openingAllocations).toEqual(start.allocations)
  expect(bindingUsage(10, { to: '2025-12-30' }).remaining).toBe(0)
  expect(bindingUsage(10, { from: date, to: date })).toMatchObject({ opening: 900, remaining: 900, allocated: 0, released: 0, monthly: [] })
  expect(budgetUsage({ budgetId: 10 })).toMatchObject({ opening: 1200, remaining: 1240, inflow: 0, spent: 0, count: 0 })
  expect(() => saveBank({ opening: { ...start, allocations: [...start.allocations, start.allocations[1]] } })).toThrow('Doppelte')
  expect(() => saveBank({ opening: { ...start, amountCents: 10000 } })).toThrow('übersteigen')
  setSetting('period_lock', { closedUntil: date }, db)
  const updated = { ...start, allocations: [start.allocations[0], { ...start.allocations[2], amountCents: 120000 }] }
  saveBank({ previousOpening: start, opening: updated })
  expect(() => saveBank({ previousOpening: start, opening: start })).toThrow('zwischenzeitlich')
  expect(() => saveBank({ previousOpening: updated, opening: { ...updated, amountCents: 150000 } })).toThrow('abgeschlossen')
  expect(cashBalance({ to: date, budgetId: 10 }).BANK).toBe(1200)
  expect(bindingUsage(10).remaining).toBe(0)
  expect(bindingUsage(11).remaining).toBe(1200)
  expect(cashBalance({ to: date }).BANK).toBe(1200)
  expect(db.prepare('SELECT COUNT(*) AS n FROM vouchers').get().n).toBe(0)
})

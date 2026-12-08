import { openingAllocationError, sameOpening, type OpeningAllocation, type AccountOpening } from '../../../shared/accountOpening'
import type Database from 'better-sqlite3'
import { getDb } from '../db/database'
import { ensurePeriodOpen } from '../services/settings'
import { writeAudit } from '../services/audit'

type DB = InstanceType<typeof Database>

export function listAccountOpenings(to = '9999-12-31', from?: string, budgetId?: number) {
  const budgetFilter = budgetId != null
  return getDb().prepare(`
    SELECT o.account_id AS accountId, o.effective_date AS date,
      ${budgetFilter ? 'CASE WHEN o.amount_cents < 0 THEN -a.amount_cents ELSE a.amount_cents END' : 'o.amount_cents'} AS amountCents
    FROM payment_account_openings o
    ${budgetFilter ? 'JOIN opening_allocations a ON a.account_id = o.account_id AND a.budget_id = ?' : ''}
    WHERE o.effective_date <= ? AND o.effective_date >= ? ORDER BY o.effective_date, o.account_id
  `).all(...(budgetFilter ? [budgetId] : []), to, from ?? '') as (AccountOpening & { accountId: number })[]
}

export function readOpeningAllocations(db: DB, accountId?: number) {
  return db.prepare(`SELECT account_id AS accountId, CASE WHEN budget_id IS NULL THEN 'earmark' ELSE 'budget' END AS kind,
    COALESCE(budget_id, earmark_id) AS id, amount_cents AS amountCents
    FROM opening_allocations ${accountId === undefined ? '' : 'WHERE account_id = ?'} ORDER BY rowid`)
    .all(...(accountId === undefined ? [] : [accountId])) as (OpeningAllocation & { accountId: number })[]
}

export function assignedOpening(kind: OpeningAllocation['kind'], id: number, to?: string) {
  const row = getDb().prepare(`SELECT COALESCE(SUM(CASE WHEN o.amount_cents < 0 THEN -a.amount_cents ELSE a.amount_cents END), 0) AS cents
    FROM opening_allocations a JOIN payment_account_openings o ON o.account_id = a.account_id
    WHERE a.${kind}_id = ? AND o.effective_date <= ?`).get(id, to || '9999-12-31') as { cents: number }
  return row.cents / 100
}

function checkAllocationTargets(db: DB, opening: AccountOpening, before?: AccountOpening) {
  const allocations = opening.allocations ?? []
  const error = openingAllocationError(allocations, opening.amountCents)
  if (error) throw new Error(error)
  for (const { kind, id, amountCents } of allocations) {
    if (opening.date === before?.date && before.allocations?.some(row => row.kind === kind && row.id === id && row.amountCents === amountCents)) continue
    const budget = kind === 'budget'
    const target = db.prepare(`SELECT ${budget ? 'NOT is_archived' : 'is_active'} AS active, enforce_time_range AS enforceRange,
      ${budget ? "COALESCE(start_date, year || '-01-01')" : 'start_date'} AS start,
      ${budget ? "COALESCE(end_date, year || '-12-31')" : 'end_date'} AS end
      FROM ${budget ? 'budgets' : 'earmarks'} WHERE id = ?`).get(id) as { active: number; enforceRange: number; start: string | null; end: string | null } | undefined
    if (!target?.active) throw new Error('Das gewählte Budget oder die Zweckbindung ist nicht verfügbar.')
    if (target.enforceRange && ((target.start && opening.date < target.start) || (target.end && opening.date > target.end))) {
      throw new Error('Der Stichtag liegt außerhalb des gültigen Zuordnungszeitraums.')
    }
  }
}

function readOpeningVoucher(db: DB, accountId: number, voucherNo: string) {
  const voucher = db.prepare('SELECT * FROM vouchers WHERE voucher_no = ? AND payment_account_id = ?')
    .get(voucherNo.trim(), accountId) as Record<string, unknown> | undefined
  if (!voucher) throw new Error('Keine Buchung mit dieser Belegnummer auf diesem Konto gefunden.')
  if (voucher.type !== 'IN' && voucher.type !== 'OUT') throw new Error('Nur eine Einnahme oder Ausgabe kann als Anfangsbestand übernommen werden.')
  const amountCents = Math.round(Number(voucher.gross_amount) * 100) * (voucher.type === 'OUT' ? -1 : 1)
  if (!Number.isSafeInteger(amountCents) || !amountCents) throw new Error('Die Buchung hat keinen gültigen Anfangsbetrag.')
  const date = String(voucher.date)
  ensurePeriodOpen(date, db)
  if (voucher.locked_at || voucher.original_id || voucher.reversed_by_id || voucher.budget_id || voucher.earmark_id ||
      voucher.project_id || voucher.vat_rate || voucher.vat_amount) throw new Error('Diese Buchung enthält Zuordnungen, Steuern oder eine Sperre und kann nicht übernommen werden.')
  // Even cascading and SET NULL links must survive a conversion. Discover incoming
  // references from SQLite so new voucher-backed modules are protected as well.
  const references = db.prepare(`SELECT m.name AS tbl, fk."from" AS col FROM sqlite_schema m,
    pragma_foreign_key_list(m.name) fk WHERE m.type='table' AND fk."table"='vouchers'`).all() as { tbl: string; col: string }[]
  const quote = (name: string) => '"' + name.replace(/"/g, '""') + '"'
  // Older invoice tables can have this link without a declared foreign key.
  if (db.prepare('SELECT 1 FROM invoices WHERE posted_voucher_id = ? LIMIT 1').get(voucher.id)) {
    throw new Error('Diese Buchung gehört zu einer Rechnung und kann nicht übernommen werden.')
  }
  for (const ref of references) {
    if (db.prepare(`SELECT 1 FROM ${quote(ref.tbl)} WHERE ${quote(ref.col)} = ? LIMIT 1`).get(voucher.id)) {
      throw new Error('Diese Buchung ist mit anderen Daten verknüpft und kann nicht übernommen werden.')
    }
  }
  return { voucher, amountCents, date }
}

export function previewOpeningVoucher(accountId: number, voucherNo: string) {
  const { voucher, amountCents, date } = readOpeningVoucher(getDb(), accountId, voucherNo)
  return { amountCents, date, description: String(voucher.description ?? '') }
}

// The caller commits the account, its opening and any explicit conversion together.
export function storeAccountOpening(db: DB, accountId: number, opening: AccountOpening | null, voucherNo?: string, expected?: AccountOpening | null) {
  const before = db.prepare('SELECT effective_date AS date, amount_cents AS amountCents FROM payment_account_openings WHERE account_id = ?')
    .get(accountId) as AccountOpening | undefined
  if (before) before.allocations = readOpeningAllocations(db, accountId).map(({ kind, id, amountCents }) => ({ kind, id, amountCents }))
  if (expected !== undefined && !sameOpening(before, expected)) {
    throw new Error('Der Anfangsbestand wurde zwischenzeitlich geändert. Bitte öffne das Konto erneut.')
  }
  if (!voucherNo && sameOpening(before, opening)) return
  // Classification can be corrected after closing a period. Financial changes still require it to be open.
  const financialChange = before?.date !== opening?.date || before?.amountCents !== opening?.amountCents
  if (financialChange && before) ensurePeriodOpen(before.date, db)
  if (opening) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(opening.date) || !Number.isFinite(Date.parse(opening.date)) ||
        new Date(opening.date).toISOString().slice(0, 10) !== opening.date) throw new Error('Bitte einen gültigen Stichtag eingeben.')
    if (!Number.isSafeInteger(opening.amountCents) || opening.amountCents === 0) throw new Error('Ungültiger Anfangsbestand.')
    if (financialChange) ensurePeriodOpen(opening.date, db)
    checkAllocationTargets(db, opening, before)
  }
  if (voucherNo) {
    if (before) throw new Error('Für dieses Konto ist bereits ein Anfangsbestand hinterlegt.')
    const { voucher, amountCents, date } = readOpeningVoucher(db, accountId, voucherNo)
    if (!opening || opening.amountCents !== amountCents || opening.date !== date) {
      throw new Error('Bitte prüfe den aktuellen Betrag und Stichtag der Buchung erneut.')
    }
    db.prepare('DELETE FROM vouchers WHERE id = ?').run(voucher.id)
    writeAudit(db, null, 'vouchers', Number(voucher.id), 'CONVERT_TO_OPENING', { accountId, voucher })
  }
  if (opening) {
    db.prepare(`INSERT INTO payment_account_openings(account_id, effective_date, amount_cents) VALUES (?, ?, ?)
      ON CONFLICT(account_id) DO UPDATE SET effective_date=excluded.effective_date, amount_cents=excluded.amount_cents`)
      .run(accountId, opening.date, opening.amountCents)
    db.prepare('DELETE FROM opening_allocations WHERE account_id = ?').run(accountId)
    const insert = db.prepare('INSERT INTO opening_allocations(account_id, budget_id, earmark_id, amount_cents) VALUES (?, ?, ?, ?)')
    for (const row of opening.allocations ?? []) {
      insert.run(accountId, row.kind === 'budget' ? row.id : null, row.kind === 'earmark' ? row.id : null, row.amountCents)
    }
  } else {
    db.prepare('DELETE FROM payment_account_openings WHERE account_id = ?').run(accountId)
  }
  writeAudit(db, null, 'payment_accounts', accountId, 'OPENING_BALANCE', { before: before ?? null, after: opening, voucherNo })
}

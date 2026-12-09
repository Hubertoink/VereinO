import { getDb } from '../db/database'
import type { BookingBreakdownRow } from '../../../shared/bookingBreakdown'
import { signedAllocationAmountSql } from './assignmentMonthly'

export type BreakdownBasis = 'voucher' | 'earmark' | 'budget'
type Selection = { joinSql: string; whereSql: string; pmAdjustedType: string; paramsBase: unknown[] }

// Use the same fallback for older vouchers as the dated cash balance.
export function cashAccountSql(id: string, method: string) {
  return `COALESCE(v.${id}, (SELECT id FROM payment_accounts WHERE kind =
    CASE v.${method} WHEN 'BAR' THEN 'CASH' WHEN 'BANK' THEN 'BANK' END ORDER BY sort_order, id LIMIT 1))`
}

export function bookingBreakdown(selection: Selection, basis: BreakdownBasis | 'position', targetId?: number) {
  const position = basis === 'position'
  const usage = basis === 'earmark' || basis === 'budget'
  const budgetAmount = signedAllocationAmountSql(`COALESCE(
    (SELECT SUM(amount) FROM voucher_budgets WHERE voucher_id = v.id AND budget_id = (SELECT id FROM targetBudget)),
    NULLIF(v.budget_amount, 0), ABS(v.gross_amount))`)
  // Budget and earmark splits are independent. If both only cover parts of a
  // voucher, their intersection is unknown. Never infer a proportional split.
  const portions = basis === 'earmark'
    ? 'SELECT id, earmarkId, cents FROM assigned WHERE earmarkId = ?'
    : basis === 'budget'
      ? `SELECT p.id, p.earmarkId,
            CASE WHEN ABS(v.budgetCents) = ABS(v.grossCents) THEN p.cents ELSE v.budgetCents END AS cents
          FROM selected v JOIN parts p ON p.id = v.id
          WHERE v.type <> 'INTERNAL' AND (ABS(v.budgetCents) = ABS(v.grossCents) OR ABS(p.cents) = ABS(v.grossCents))
          UNION ALL SELECT v.id, -1, v.budgetCents FROM selected v
          WHERE v.type = 'INTERNAL' OR (ABS(v.budgetCents) <> ABS(v.grossCents) AND NOT EXISTS
            (SELECT 1 FROM parts p WHERE p.id = v.id AND ABS(p.cents) = ABS(v.grossCents)))`
      : 'SELECT id, earmarkId, cents FROM parts'
  const account = "CASE WHEN v.type <> 'TRANSFER' THEN v.accountId WHEN v.effectiveType = 'IN' THEN v.toId ELSE v.fromId END"
  const effectiveType = usage ? "CASE WHEN v.type = 'INTERNAL' THEN CASE WHEN p.cents < 0 THEN 'OUT' ELSE 'IN' END ELSE v.type END" : 'v.effectiveType'
  const postings = position
    ? `SELECT CASE WHEN v.type = 'TRANSFER' THEN v.fromId ELSE v.accountId END accountId,
          CASE WHEN v.type IN ('OUT','TRANSFER') THEN -p.cents ELSE p.cents END cents, p.earmarkId
        FROM portions p JOIN selected v ON v.id = p.id
        WHERE v.type = 'INTERNAL' OR (CASE WHEN v.type = 'TRANSFER' THEN v.fromId ELSE v.accountId END) IS NOT NULL
        UNION ALL SELECT v.toId, p.cents, p.earmarkId FROM portions p JOIN selected v ON v.id = p.id WHERE v.type = 'TRANSFER' AND v.toId IS NOT NULL`
    : `SELECT ${account} accountId, ${effectiveType} AS type, v.sphere, v.classification, p.earmarkId,
          ${usage ? "CASE WHEN v.type = 'INTERNAL' THEN ABS(p.cents) ELSE p.cents END" : 'p.cents'} AS cents
        FROM portions p JOIN selected v ON v.id = p.id ${usage ? "WHERE v.type <> 'TRANSFER'" : ''}`

  return getDb().prepare(`WITH ${basis === 'budget' ? 'targetBudget AS (SELECT ? AS id),' : ''} selected AS (
      SELECT v.id, v.type, ${selection.pmAdjustedType} effectiveType, v.sphere, COALESCE(cv.name, v.sphere) classification,
        ${cashAccountSql('payment_account_id', 'payment_method')} accountId,
        ${cashAccountSql('transfer_from_account_id', 'transfer_from')} fromId,
        ${cashAccountSql('transfer_to_account_id', 'transfer_to')} toId,
        CAST(ROUND(v.gross_amount * 100) AS INTEGER) grossCents, v.gross_amount, v.earmark_id, v.earmark_amount
        ${basis === 'budget' ? `, CAST(ROUND(100 * (${budgetAmount})) AS INTEGER) budgetCents` : ''}
      FROM vouchers v ${selection.joinSql} LEFT JOIN classification_values cv ON cv.id = v.primary_classification_value_id
      ${selection.whereSql}
    ), assigned AS (
      SELECT v.id, a.earmark_id earmarkId, CAST(ROUND(100 * (${signedAllocationAmountSql('a.amount')})) AS INTEGER) cents
      FROM selected v JOIN voucher_earmarks a ON a.voucher_id = v.id
      UNION ALL SELECT v.id, v.earmark_id,
        CAST(ROUND(100 * (${signedAllocationAmountSql('COALESCE(NULLIF(v.earmark_amount, 0), ABS(v.gross_amount))')})) AS INTEGER)
      FROM selected v WHERE v.earmark_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM voucher_earmarks a WHERE a.voucher_id = v.id)
    ), displayed AS (
      SELECT a.* FROM assigned a JOIN selected v ON v.id = a.id
      ${basis === 'voucher' ? "WHERE v.type <> 'INTERNAL' OR a.cents > 0" : ''}
    ), parts AS (
      SELECT * FROM displayed UNION ALL SELECT v.id, NULL,
        ${position ? "CASE WHEN v.type = 'INTERNAL' THEN 0 ELSE v.grossCents END" : 'v.grossCents'} - COALESCE(SUM(a.cents), 0)
      FROM selected v LEFT JOIN displayed a ON a.id = v.id GROUP BY v.id
    ), portions AS (${portions}), postings AS (${postings})
    SELECT p.accountId, COALESCE(pa.name, 'Ohne Kontozuordnung') accountName, pa.color accountColor,
      p.earmarkId, CASE WHEN p.earmarkId = -1 THEN 'Zweckanteil nicht bestimmbar' ELSE e.name END earmarkName,
      ${position ? "'position' type, '' sphere, '' classification" : 'p.type, p.sphere, p.classification'}, SUM(p.cents) cents
    FROM postings p LEFT JOIN payment_accounts pa ON pa.id = p.accountId LEFT JOIN earmarks e ON e.id = p.earmarkId
    GROUP BY p.accountId, p.earmarkId ${position ? '' : ', p.type, p.sphere, p.classification'}
    HAVING SUM(p.cents) <> 0 ORDER BY pa.sort_order, pa.name, e.name`)
    .all(...(basis === 'budget' ? [targetId] : []), ...selection.paramsBase, ...(basis === 'earmark' ? [targetId] : [])) as BookingBreakdownRow[]
}

export function openingBreakdown(to: string, from?: string, method?: 'BAR' | 'BANK') {
  return getDb().prepare(`WITH openings AS (
    SELECT account_id, amount_cents
    FROM payment_account_openings WHERE effective_date BETWEEN @start AND @end
  ), bound AS (
    SELECT o.account_id, a.earmark_id, CASE WHEN o.amount_cents < 0 THEN -a.amount_cents ELSE a.amount_cents END cents
    FROM openings o JOIN opening_allocations a USING(account_id) WHERE a.earmark_id IS NOT NULL
  ), parts AS (
    SELECT * FROM bound UNION ALL SELECT o.account_id, NULL, o.amount_cents - COALESCE(SUM(b.cents), 0)
    FROM openings o LEFT JOIN bound b USING(account_id) GROUP BY o.account_id
  )
  SELECT pa.id accountId, pa.name accountName, pa.color accountColor, p.earmark_id earmarkId, e.name earmarkName,
    'position' type, '' sphere, '' classification, p.cents
  FROM parts p JOIN payment_accounts pa ON pa.id = p.account_id LEFT JOIN earmarks e ON e.id = p.earmark_id
  WHERE p.cents <> 0 ${method === 'BAR' ? "AND pa.kind = 'CASH'" : method === 'BANK' ? "AND pa.kind <> 'CASH'" : ''}`).all({ start: from ?? '', end: to }) as BookingBreakdownRow[]
}

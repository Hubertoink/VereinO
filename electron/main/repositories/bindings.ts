import { assignedOpening } from './accountOpenings'
import { assignmentMonthly } from './assignmentMonthly'
import Database from 'better-sqlite3'
import { getDb, withTransaction } from '../db/database'

type DB = InstanceType<typeof Database>

export type Binding = {
    id: number
    code: string
    name: string
    description?: string | null
    startDate?: string | null
    endDate?: string | null
    isActive: number
    color?: string | null
    budget?: number | null
    enforceTimeRange?: number
}

export function listBindings(params?: { activeOnly?: boolean }) {
    const d = getDb()
    const wh: string[] = []
    const vals: any[] = []
    if (params?.activeOnly) { wh.push('is_active = 1') }
    const whereSql = wh.length ? ' WHERE ' + wh.join(' AND ') : ''
    const rows = d.prepare(`SELECT id, code, name, description, start_date as startDate, end_date as endDate, is_active as isActive, color, budget, enforce_time_range as enforceTimeRange FROM earmarks${whereSql} ORDER BY code`).all(...vals) as any[]
    return rows
}

export function upsertBinding(input: { id?: number; code: string; name: string; description?: string | null; startDate?: string | null; endDate?: string | null; isActive?: boolean; color?: string | null; budget?: number | null; enforceTimeRange?: boolean }) {
    return withTransaction((d: DB) => {
        if (input.id) {
            d.prepare(`UPDATE earmarks SET code=?, name=?, description=?, start_date=?, end_date=?, is_active=?, color=?, budget=?, enforce_time_range=? WHERE id=?`).run(
                input.code, input.name, input.description ?? null, input.startDate ?? null, input.endDate ?? null, (input.isActive ?? true) ? 1 : 0, input.color ?? null, input.budget ?? null, (input.enforceTimeRange ?? false) ? 1 : 0, input.id
            )
            return { id: input.id, updated: true }
        }
        const info = d.prepare(`INSERT INTO earmarks(code, name, description, start_date, end_date, is_active, color, budget, enforce_time_range) VALUES (?,?,?,?,?,?,?,?,?)`).run(
            input.code, input.name, input.description ?? null, input.startDate ?? null, input.endDate ?? null, (input.isActive ?? true) ? 1 : 0, input.color ?? null, input.budget ?? null, (input.enforceTimeRange ?? false) ? 1 : 0
        )
        return { id: Number(info.lastInsertRowid), created: true }
    })
}

export function deleteBinding(id: number) {
    const d = getDb()
    d.transaction(() => {
        const referenced = d.prepare(`SELECT 1 FROM vouchers WHERE earmark_id = ?
            UNION ALL SELECT 1 FROM voucher_earmarks WHERE earmark_id = ?
            UNION ALL SELECT 1 FROM opening_allocations WHERE earmark_id = ? LIMIT 1`).get(id, id, id)
        if (referenced) throw new Error('Zweckbindung wird in Buchungen oder Anfangsbeständen verwendet. Bitte archivieren.')
        d.prepare('DELETE FROM earmarks WHERE id=?').run(id)
    })()
    return { id }
}

export function bindingUsage(earmarkId: number, params?: { from?: string; to?: string; sphere?: 'IDEELL' | 'ZWECK' | 'VERMOEGEN' | 'WGB' }) {
    const d = getDb()
    const monthly = assignmentMonthly('earmark', earmarkId, params)
    const allocated = monthly.reduce((sum, row) => sum + row.inflow, 0)
    const released = monthly.reduce((sum, row) => sum + row.spent, 0)
    const metaRow = d.prepare(`SELECT budget, start_date as startDate, end_date as endDate FROM earmarks WHERE id=?`).get(earmarkId) as any
    const budget = Number(metaRow?.budget ?? 0) || 0
    const opening = params?.sphere ? 0 : assignedOpening('earmark', earmarkId, params?.to)
    const balance = Math.round((allocated - released) * 100) / 100
    const remaining = Math.round(((budget + opening + allocated - released) * 100)) / 100
    // Counts: total, inside, and outside relative to earmark's own date range
    const startDate = metaRow?.startDate || null
    const endDate = metaRow?.endDate || null
    const assignmentCte = `
        WITH earmark_assignments AS (
            SELECT ve.voucher_id as voucherId, ve.earmark_id as earmarkId, v.date
            FROM voucher_earmarks ve
            JOIN vouchers v ON v.id = ve.voucher_id
            WHERE ve.earmark_id = ?
            UNION ALL
            SELECT v.id as voucherId, v.earmark_id as earmarkId, v.date
            FROM vouchers v
            WHERE v.earmark_id = ?
              AND NOT EXISTS (SELECT 1 FROM voucher_earmarks ve WHERE ve.voucher_id = v.id)
        )
    `
    const totalAssignmentRow = d.prepare(`${assignmentCte} SELECT COUNT(1) as c FROM earmark_assignments`).get(earmarkId, earmarkId) as any
    const legacyAwareTotalCount = Number(totalAssignmentRow?.c || 0)
    let insideCount = legacyAwareTotalCount
    let outsideCount = 0
    if (startDate || endDate) {
        const wh2: string[] = ['1 = 1']
        const vals2: any[] = [earmarkId, earmarkId]
        if (startDate) { wh2.push('date >= ?'); vals2.push(startDate) }
        if (endDate) { wh2.push('date <= ?'); vals2.push(endDate) }
        const insideRow = d.prepare(`${assignmentCte} SELECT COUNT(1) as c FROM earmark_assignments WHERE ${wh2.join(' AND ')}`).get(...vals2) as any
        insideCount = Number(insideRow?.c || 0)
        outsideCount = Math.max(0, legacyAwareTotalCount - insideCount)
    }
    const openingAtStart = params?.from && !params.sphere ? assignedOpening('earmark', earmarkId, params.from) : 0
    return { opening, openingAtStart, monthly, allocated: Math.round(allocated * 100) / 100, released: Math.round(released * 100) / 100, balance, budget, remaining, totalCount: legacyAwareTotalCount, insideCount, outsideCount, startDate, endDate }
}

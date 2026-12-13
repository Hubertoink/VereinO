import { expect, test } from '@playwright/test'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

let script: string
let styles: string

test.beforeAll(async () => {
  const result = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `
      import React, { useState } from 'react'
      import { createRoot } from 'react-dom/client'
      import BookingsPlusView from './src/renderer/views/BookingsPlus/BookingsPlusView'
      const budgets = [{ id: 1, label: 'Sommerfest' }, { id: 2, label: 'Jugendarbeit' }]
      const earmarks = [{ id: 3, code: 'SP', name: 'Spenden' }]
      let row = { id: 1, date: '2026-10-03', voucherNo: '2026-10-03_00090', type: 'OUT', sphere: 'IDEELL', grossAmount: 500, description: 'Material für das Sommerfest', paymentMethod: 'BAR', paymentAccountName: 'Testkasse', tags: ['Miete', 'Event'] }
      window.saved = []
      window.api = {
        ai: { invoiceBatch: { list: async () => ({ rows: [], counts: {} }), onChanged: () => () => {} } },
        reimbursements: { linkedVoucherIds: async () => [], list: async () => [] },
        classifications: { primary: { list: async () => ({ profile: 'VEREIN', values: [] }) } },
        organizations: { onSwitched: () => () => {} },
        vouchers: {
          list: async () => ({ rows: window.fixtureRows || [row], total: window.fixtureRows?.length || 1 }),
          updateMeta: async payload => {
            window.saved.push(payload)
            row = { ...row, ...payload, budgets: payload.budgets.map(item => ({ ...item, label: budgets.find(b => b.id === item.budgetId).label })), earmarksAssigned: payload.earmarks.map(item => ({ ...item, code: 'SP' })) }
          }
        },
        reports: { cashBalance: async ({ to }) => ({ BAR: -1400, BANK: 1276.13, accounts: [
          { id: 1, name: 'Bank', balance: to < '2026-01-01' ? 0 : 1276.13 }, { id: 2, name: 'Bar', balance: -1400 }
        ] }), summary: async () => ({ byType: [{ key: 'OUT', gross: 500 }] }) }
      }
      function Harness() {
        const [calendar, setCalendar] = useState({ month: '2026-10', from: '', to: '' })
        return <BookingsPlusView onResetFilters={() => {}} calendarSelection={calendar} onCalendarSelectionChange={setCalendar} fmtDate={date => date} onNewBooking={() => {}} onEditBooking={() => {}} bookingEntryPresentation="flyout" onNewInvoice={() => {}} onReviewInvoice={() => {}} notify={() => {}} paymentAccounts={[]} budgets={budgets} earmarks={earmarks} tagDefs={[{ id: 1, name: 'Miete', color: '#3264ff' }, { id: 2, name: 'Event', color: '#008b96' }, { id: 3, name: 'Spende', color: '#a030ac' }]} allowVoucherDeletion={false} generalProfile={false} />
      }
      createRoot(document.getElementById('root')).render(<Harness />)
    `
    },
    bundle: true,
    jsx: 'automatic',
    write: false,
    platform: 'browser',
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'unrelated-widgets',
        setup(build) {
          build.onResolve(
            {
              filter:
                /\/(AttachmentsModal|ReceiptThumbnail|ReimbursementsDialog)$/
            },
            (args) => ({ path: args.path, namespace: 'widget-stub' })
          )
          build.onLoad({ filter: /.*/, namespace: 'widget-stub' }, () => ({
            contents: 'export default function Widget() { return null }',
            loader: 'js'
          }))
        }
      }
    ]
  })
  script = result.outputFiles[0].text
  styles = (
    await Promise.all(
      [
        'src/renderer/styles.css',
        'src/renderer/components/modals/voucherInfoActions.css',
        'src/renderer/components/booking/bookingTable.css',
        'src/renderer/views/BookingsPlus/bookingsPlus.css'
      ].map((file) => readFile(file, 'utf8'))
    )
  ).join('\n')
})

for (const theme of ['light', 'dark']) {
  test(`${theme}: compact details, assignment drafts and save`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.setContent(`<html data-theme="${theme}"><body><div id="root"></div></body></html>`)
    await page.addStyleTag({ content: styles })
    await page.addScriptTag({ content: script })
    const inspector = page.getByRole('complementary', { name: 'Ausgewählte Buchung' })
    await expect(inspector).toContainText('Material für das Sommerfest')
    await expect(inspector.locator('select, input, textarea')).toHaveCount(0)
    await inspector.screenshot({ path: info.outputPath(`details-${theme}.png`) })
    await page.screenshot({ path: info.outputPath(`workspace-${theme}.png`), fullPage: true })
    const rowPositions = () => inspector.locator('.bp-detail-tag-row > span, .bp-assignment-row > span, .bp-assignment-values, .bp-note, .bp-attachment')
      .evaluateAll(elements => elements.map(element => element.getBoundingClientRect().y))
    const beforeEdit = await rowPositions()
    await inspector.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    await expect(inspector.getByRole('button', { name: 'Budget zuordnen' })).toBeVisible()
    expect(await rowPositions()).toEqual(beforeEdit)
    await expect(page.getByRole('dialog', { name: 'Budget zuordnen' })).toHaveCount(0)
    await inspector.getByRole('button', { name: 'Budget zuordnen' }).click()
    const budget = page.getByRole('dialog', { name: 'Budget zuordnen' })
    await budget.getByRole('button', { name: 'Sommerfest', exact: true }).click()
    await budget.getByRole('textbox', { name: 'Betrag für Sommerfest' }).fill('300')
    await budget.getByRole('button', { name: 'Jugendarbeit', exact: true }).click()
    await expect(budget.getByRole('textbox', { name: 'Betrag für Jugendarbeit' })).toHaveValue(
      '200'
    )
    await page.screenshot({ path: info.outputPath(`assignment-${theme}.png`) })
    await page.keyboard.press('Escape')
    await expect(budget).toHaveCount(0)
    await inspector.getByRole('button', { name: 'Zweckbindung zuordnen' }).click()
    await page
      .getByRole('dialog', { name: 'Zweckbindung zuordnen' })
      .getByRole('button', { name: 'SP · Spenden' })
      .click()
    await page.keyboard.press('Escape')
    await inspector.getByRole('button', { name: 'Tags bearbeiten' }).click()
    await page.getByRole('button', { name: 'Tag Spende hinzufügen', exact: true }).click()
    await page.keyboard.press('Escape')
    await inspector.getByRole('textbox', { name: 'Notiz', exact: true }).fill('Quittung folgt.')
    await inspector.getByRole('button', { name: 'Speichern', exact: true }).click()
    await expect(inspector).toContainText('Quittung folgt.')
    await expect(inspector.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
    expect(await page.evaluate(() => (window as any).saved)).toEqual([
      {
        id: 1,
        note: 'Quittung folgt.',
        budgets: [
          { budgetId: 1, amount: 300 },
          { budgetId: 2, amount: 200 }
        ],
        earmarks: [{ earmarkId: 3, amount: 500 }],
        tags: ['Miete', 'Event', 'Spende']
      }
    ])
    await inspector.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    await inspector.getByRole('textbox', { name: 'Notiz', exact: true }).fill('Verwerfen')
    await inspector.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(inspector).toContainText('Quittung folgt.')
    await expect(inspector).not.toContainText('Verwerfen')
    expect(errors).toEqual([])
  })
}

test('narrow inspector keeps draft when Escape closes dropdown and rejects excess amounts', async ({
  page
}, info) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.setContent('<html data-theme="dark"><body><div id="root"></div></body></html>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await page.locator('.bp-row').click()
  const inspector = page.getByRole('dialog', { name: 'Ausgewählte Buchung' })
  await inspector.getByRole('button', { name: 'Weitere Aktionen' }).click()
  await expect(page.getByRole('button', { name: 'Ähnliche Buchungen' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(inspector).toBeVisible()
  const budgetLabel = inspector.getByText('Budget', { exact: true })
  const budgetBefore = await budgetLabel.boundingBox()
  await inspector.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  expect(await budgetLabel.boundingBox()).toEqual(budgetBefore)
  await inspector.getByRole('button', { name: 'Budget zuordnen' }).click()
  const budget = page.getByRole('dialog', { name: 'Budget zuordnen' })
  await budget.getByRole('button', { name: 'Sommerfest', exact: true }).click()
  await budget.getByRole('textbox', { name: 'Betrag für Sommerfest' }).fill('501')
  await page.screenshot({ path: info.outputPath('narrow-assignment.png') })
  const bounds = await budget.boundingBox()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390)
  await page.keyboard.press('Escape')
  await expect(inspector).toBeVisible()
  await expect(inspector.getByRole('button', { name: 'Speichern', exact: true })).toBeDisabled()
  await expect(inspector.getByRole('alert')).toContainText('Budget-Summe')
  await inspector.getByRole('button', { name: 'Budget zuordnen' }).click()
  await budget.getByRole('button', { name: 'Budget Sommerfest entfernen' }).click()
  await page.keyboard.press('Escape')
  await expect(inspector.getByRole('button', { name: 'Speichern', exact: true })).toBeEnabled()
  await inspector.getByRole('button', { name: 'Abbrechen' }).click()
  expect(await page.evaluate(() => (window as any).saved)).toEqual([])
})


test('scrolled details keep their offset when editing, cancelling and saving', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 })
  await page.setContent('<div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await page.locator('.bp-row').click()
  const inspector = page.getByRole('dialog', { name: 'Ausgewählte Buchung' })
  const body = inspector.locator('.bp-inspector-scroll')
  const scrollTo = (offset: number) => body.evaluate((element, top) => {
    element.scrollTop = top
    return element.scrollTop
  }, offset)
  const offset = () => body.evaluate(element => element.scrollTop)
  const attachment = inspector.getByRole('button', { name: 'Beleg hinzufügen' })
  await scrollTo(10000)
  for (const mode of ['Bearbeiten', 'Abbrechen']) {
    const bounds = (await attachment.boundingBox())!
    const viewport = (await body.boundingBox())!
    expect(viewport.y + viewport.height - bounds.y - bounds.height).toBeGreaterThanOrEqual(4)
    await inspector.getByRole('button', { name: mode, exact: true }).click()
  }
  for (const action of ['Abbrechen', 'Speichern']) {
    const before = await scrollTo(120)
    expect(before).toBe(120)
    await inspector.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    expect(await offset()).toBe(before)
    const edited = await scrollTo(70)
    await inspector.getByRole('button', { name: action, exact: true }).click()
    await expect(inspector.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
    expect(await offset()).toBe(edited)
  }
})

test('portrait details follow the selected row and keep actions close to their content', async ({ page }, info) => {
  await page.setViewportSize({ width: 1080, height: 1920 })
  await page.setContent('<html data-theme="dark"><body><div id="root"></div></body></html>')
  await page.evaluate(() => {
    (window as any).fixtureRows = Array.from({ length: 20 }, (_, index) => ({
      id: index + 1, date: '2026-10-03', voucherNo: `2026-10-03_${index}`,
      type: 'IN', sphere: 'IDEELL', grossAmount: 250,
      description: `Buchung ${index + 1}`, paymentAccountName: 'Testkasse', tags: ['Event']
    }))
  })
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  const inspector = page.getByRole('dialog', { name: 'Ausgewählte Buchung' })
  for (const index of [0, 12]) {
    const row = page.locator('.bp-row').nth(index)
    await row.click()
    await expect(inspector).toBeVisible()
    const rowBounds = (await row.boundingBox())!
    const bounds = (await inspector.boundingBox())!
    expect(bounds.height).toBeLessThan(800)
    expect(bounds.y).toBeGreaterThanOrEqual(8)
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(1912)
    if (index === 0) expect(bounds.y).toBeCloseTo(rowBounds.y, 0)
    else expect(bounds.y + bounds.height).toBeCloseTo(rowBounds.y + rowBounds.height, 0)
    const body = (await inspector.locator('.bp-inspector-scroll').boundingBox())!
    const actions = (await inspector.getByRole('button', { name: 'Bearbeiten', exact: true }).boundingBox())!
    expect(actions.y - body.y - body.height).toBeLessThanOrEqual(20)
    await page.screenshot({ path: info.outputPath(`portrait-details-${index}.png`) })
    await page.keyboard.press('Escape')
    await expect(row).toBeFocused()
  }
  await page.locator('.bp-row').first().focus()
  await page.keyboard.press('Enter')
  await expect(inspector).toBeVisible()
  await inspector.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  await expect(inspector.getByRole('button', { name: 'Speichern', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 480, height: 560 })
  await expect.poll(async () => {
    const bounds = (await inspector.boundingBox())!
    return bounds.y >= 8 && bounds.y + bounds.height <= 552
  }).toBe(true)
  await expect(inspector.getByRole('button', { name: 'Speichern', exact: true })).toBeInViewport()
  await inspector.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(inspector.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeInViewport()
})

test('batch assignments require a filter and confirmation and preserve the selected scope', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 })
  await page.setContent('<html data-theme="dark"><body><div id="root"></div></body></html>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await page.evaluate(() => {
    const state = window as any
    const assign = async (payload: unknown) => { state.saved.push(payload); return { updated: 1 } }
    state.api.vouchers.batchAssignEarmark = assign
    state.api.vouchers.batchAssignBudget = assign
  })
  const filters = page.getByRole('dialog', { name: 'Buchungsfilter' })
  const batch = filters.getByRole('button', { name: 'Batch zuweisen' })
  const apply = filters.getByRole('button', { name: 'Übernehmen…' })
  const open = page.getByRole('button', { name: 'Buchungsfilter', exact: true })
  await open.click()
  await batch.click()
  await expect(apply).toBeDisabled()
  await filters.getByRole('button', { name: 'Ausgabe', exact: true }).click()
  for (const [mode, id] of [['Zweckbindung', '3'], ['Budget', '2']]) {
    await filters.getByRole('button', { name: mode, exact: true }).click()
    await filters.getByRole('combobox', { name: mode }).selectOption(id)
    await filters.getByRole('checkbox', { name: 'Nur Buchungen ohne ' + mode }).check()
    await apply.click()
    await filters.getByRole('button', { name: 'Abbrechen' }).click()
    await apply.click()
    await filters.getByRole('button', { name: 'Ja', exact: true }).click()
    await expect(filters).toBeHidden()
    if (mode === 'Zweckbindung') {
      await open.click()
      await batch.click()
    }
  }
  expect(await page.evaluate(() => (window as any).saved)).toEqual([
    { type: 'OUT', earmarkId: 3, onlyWithout: true },
    { type: 'OUT', budgetId: 2, onlyWithout: true }
  ])
})

test('calendar and filters open without moving the list at desktop and mobile widths', async ({ page }, info) => {
  await page.setContent('<html data-theme="light"><body><div id="root"></div></body></html>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  for (const width of [1600, 900, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const list = page.locator('.bp-list')
    const before = await list.boundingBox()
    await expect(page.locator('.bp-calendar')).toHaveCount(0)
    await expect(page.locator('.bp-filters')).toHaveCount(0)
    await page.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Kalender öffnen', exact: true })).toBeVisible()
    expect(await list.boundingBox()).toEqual(before)
    await page.screenshot({ path: info.outputPath(`calendar-${width}.png`), fullPage: true })
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
    const filters = page.getByRole('dialog', { name: 'Buchungsfilter', exact: true })
    if (!(await filters.locator('details').evaluate(element => (element as HTMLDetailsElement).open))) await filters.locator('summary').click()
    await expect(filters.getByLabel('Von', { exact: true })).toBeVisible()
    const bounds = await filters.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(900)
    expect(await list.boundingBox()).toEqual(before)
    await page.screenshot({ path: info.outputPath(`filters-${width}.png`), fullPage: true })
    await page.keyboard.press('Escape')
    expect(await page.locator('.bookings-plus').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await page.screenshot({ path: info.outputPath(`workspace-${width}.png`), fullPage: true })
  }
})


for (const width of [1440, 390]) {
  test(`storno status filters its pair across dates and clears competing filters (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.setContent('<html data-theme="dark"><body><div id="root"></div></body></html>')
    await page.addStyleTag({ content: styles })
    await page.evaluate(() => {
      const base = { sphere: 'IDEELL', grossAmount: 18.58, paymentMethod: 'BAR', tags: [] }
      ;(window as any).fixtureRows = [
        { ...base, id: 16, date: '2026-11-13', voucherNo: '2026-11-13_00016', type: 'IN', description: 'Gegenbuchung', originalId: 15, originalVoucherNo: '2026-10-30_00015' },
        { ...base, id: 15, date: '2026-10-30', voucherNo: '2026-10-30_00015', type: 'OUT', description: 'Lebensmittel', reversedById: 16, reversedByVoucherNo: '2026-11-13_00016' },
        { ...base, id: 14, date: '2026-10-30', voucherNo: '2026-10-30_00014', type: 'OUT', description: 'Andere Buchung' }
      ]
    })
    await page.addScriptTag({ content: script })
    await expect(page.locator('.bp-row')).toHaveCount(3)
    await page.evaluate(() => {
      const state = window as any
      state.listCalls = []
      state.api.vouchers.list = async (filter: any) => {
        state.listCalls.push(filter)
        const rows = state.fixtureRows.filter((row: any) => (!filter.voucherIds || filter.voucherIds.includes(row.id)) && (!filter.q || row.description.includes(filter.q)) && (!filter.from || row.date >= filter.from) && (!filter.to || row.date <= filter.to) && (!filter.type || row.type === filter.type))
        return { rows, total: rows.length }
      }
    })
    await page.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
    await page.locator('.bp-month-select').click()
    await page.keyboard.press('Escape')
    await expect(page.locator('.bp-row')).toHaveCount(2)
    await page.locator('.bp-row[data-voucher-id="15"]').click()
    await page.locator('.bp-inspector').getByRole('button', { name: 'storniert durch #2026-11-13_00016', exact: true }).click()
    await expect(page.locator('.bp-row')).toHaveCount(2)
    await expect(page.locator('.bp-row[data-voucher-id="16"]')).toBeVisible()
    await expect(page.locator('.bp-row[data-voucher-id="14"]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Original + Storno: Filter entfernen' })).toBeVisible()
    expect(await page.evaluate(() => (window as any).listCalls.filter((call: any) => call.limit === 20).at(-1))).toMatchObject({ voucherIds: [15, 16], offset: 0 })
    expect(await page.evaluate(() => (window as any).listCalls.filter((call: any) => call.limit === 20).at(-1).from)).toBeUndefined()
    await expect(page.locator('.bp-totals')).toContainText('0,00')
    await expect(page.getByRole('button', { name: 'Letzte 10 Einnahmen', exact: true })).toContainText('18,58')
    await expect(page.getByRole('button', { name: 'Letzte 10 Ausgaben', exact: true })).toContainText('18,58')
    await page.getByRole('button', { name: 'Original + Storno: Filter entfernen' }).click()
    await expect(page.locator('.bp-row')).toHaveCount(3)
    const status = page.locator('.bp-row[data-voucher-id="16"]').getByRole('button', { name: 'Storno zu #2026-10-30_00015', exact: true })
    await status.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.bp-row')).toHaveCount(2)
    await expect(page.locator('.bp-row[data-voucher-id="15"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Original + Storno: Filter entfernen' })).toBeVisible()
  })
}

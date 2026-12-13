import { expect, test } from '@playwright/test'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

let script: string
let styles: string

test('compact rows and removable filter chips retain the detail inspector', async ({ page }, info) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.setContent('<style>:root { --surface:#fff;--text:#202532;--text-dim:#667085;--border:#d7dce5;--accent:#426bd9 }body{font-family:Arial;background:#f4f6fa;color:#202532}</style><div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await expect(page.locator('.bookings-plus')).toHaveClass(/bookings-plus--dense/)
  await expect(page.getByRole('group', { name: 'Zeilenabstand' })).toHaveCount(0)
  await expect(page.locator('.booking-open-details')).toHaveCount(0)
  await page.locator('.bp-row').filter({ hasText: 'Einnahme Test' }).click()
  await expect(page.getByRole('complementary', { name: 'Ausgewählte Buchung' })).toContainText('Einnahme Test')
  await page.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Kalender öffnen', exact: true })).toHaveText('Gesamter Verlauf')
  await expect(page.getByRole('button', { name: 'Zurücksetzen', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Einnahme: Filter entfernen' })).toBeVisible()
  await page.evaluate(() => (window as any).pendingFilters.splice(0).forEach((resolve: () => void) => resolve()))
  await expect(page.locator('.bp-row')).toHaveCount(1)
  await page.getByRole('button', { name: 'Einnahme: Filter entfernen' }).click()
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.screenshot({ path: info.outputPath('bookings-plus-compact.png'), fullPage: true })
})

test.beforeAll(async () => {
  const result = await build({ jsx: 'automatic',
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import React, { useState } from 'react'
      import { createRoot } from 'react-dom/client'
      import BookingsPlusView from './src/renderer/views/BookingsPlus/BookingsPlusView'
      const rows = [
        { id: 1, date: '2026-09-09', voucherNo: 'IN-1', type: 'IN', sphere: 'IDEELL', grossAmount: 350, description: 'Einnahme Test', counterparty: 'Ikea', tags: [] },
        { id: 2, date: '2026-09-08', voucherNo: 'OUT-2', type: 'OUT', sphere: 'IDEELL', grossAmount: 100, description: 'Ausgabe Test', tags: [] }
      ]
      window.pendingFilters = []
      window.editCalls = []
      window.detachedCalls = []
      window.api = {
        reimbursements: { linkedVoucherIds: async () => [2] },
        organizations: { onSwitched: () => () => {} },
        quickAdd: { openDetached: async payload => { window.detachedCalls.push(payload); return { ok: true } } },
        vouchers: { list: async (filter) => {
          const selected = rows.filter(row => (!filter.q || row.voucherNo.includes(filter.q)) && (!filter.type || row.type === filter.type) && (!filter.from || row.date >= filter.from) && (!filter.to || row.date <= filter.to))
          if (filter.limit === 20 && filter.type) await new Promise(resolve => window.pendingFilters.push(resolve))
          return { rows: selected, total: selected.length }
        }},
        reports: { cashBalance: async ({ to }) => ({ BAR: -1400, BANK: 1276.13, accounts: [
          { id: 1, name: 'Bank', balance: to < '2026-01-01' ? 0 : 1276.13 }, { id: 2, name: 'Bar', balance: -1400 }
        ] }), summary: async filter => ({ bySphere: window.testSpheres, openingPurposes: window.testOpeningPurposes, breakdown: [
          { type: 'IN', accountId: 1, accountName: 'Bank', earmarkId: 3, earmarkName: 'Jugend', cents: 10000 },
          { type: 'IN', accountId: 1, accountName: 'Bank', earmarkId: null, cents: 25000 },
          { type: 'OUT', accountId: 1, accountName: 'Bank', earmarkId: 3, earmarkName: 'Jugend', cents: 10000 }
        ].filter(row => !filter.type || row.type === filter.type), byType: filter.type ? [{ key: filter.type, gross: filter.type === 'IN' ? 350 : 100 }] : [{ key: 'IN', gross: 350 }, { key: 'OUT', gross: 100 }] }) }
      }
      function Harness() {
        const [visible, setVisible] = useState(true)
        const [externalFilters, setExternalFilters] = useState({})
        const [jumpRevision, setJumpRevision] = useState(0)
        window.filterBy = filters => { setExternalFilters(filters); setJumpRevision(value => value + 1) }
        window.jumpTo = q => { setExternalFilters({ q }); setJumpRevision(value => value + 1) }
        const [drafts, setDrafts] = useState([])
        window.setDrafts = setDrafts
        const [calendarSelection, setCalendarSelection] = useState({ month: '2026-09', from: '', to: '' })
        return <>
          <button id="navigate" onClick={() => setVisible(value => !value)}>{visible ? 'Weg' : 'Zurück'}</button>
          {visible && <BookingsPlusView yearsAvail={[2026, 2025]} showBookingDraftTabs bookingDraftTabs={drafts} onOpenBookingDraft={id => { window.openedDraft = id; setDrafts(current => current.map(draft => ({ ...draft, isActive: draft.id === id }))) }} onCloseBookingDraft={id => setDrafts(current => current.filter(draft => draft.id !== id))} externalFilters={externalFilters} jumpRevision={jumpRevision} onFilterChange={(key, value) => setExternalFilters(current => ({ ...current, [key]: value }))} onResetFilters={() => setExternalFilters({})} calendarSelection={calendarSelection} onCalendarSelectionChange={setCalendarSelection} fmtDate={date => date} onNewBooking={() => {}} onEditBooking={row => { window.editCalls.push(row.id) }} bookingEntryPresentation="flyout" onNewInvoice={() => {}} onReviewInvoice={() => {}} notify={() => {}} paymentAccounts={[{ id: 1, name: 'Bank', kind: 'BANK', openingDate: '2026-01-01', openingCents: 100000 }]} budgets={[]} earmarks={[]} tagDefs={[]} allowVoucherDeletion={true} generalProfile={false} />}
        </>
      }
      createRoot(document.getElementById('root')).render(<Harness />)
    ` }, bundle: true, write: false, platform: 'browser', loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{ name: 'unrelated-widgets', setup(build) {
      build.onResolve({ filter: /\/(AttachmentsModal|VoucherInfoModal|InvoiceBatchControl|ReceiptThumbnail)$/ }, args => ({ path: args.path, namespace: 'widget-stub' }))
      build.onLoad({ filter: /.*/, namespace: 'widget-stub' }, () => ({ contents: 'export default function Widget() { return null }', loader: 'js' }))
    }}]
  })
  script = result.outputFiles[0].text
  styles = (await Promise.all(['src/renderer/views/BookingsPlus/bookingsPlus.css', 'src/renderer/components/booking/bookingTable.css', 'src/renderer/components/booking/bookingAccountHeading.css'].map(file => readFile(file, 'utf8')))).join('\n')
  const sharedStyles = await readFile('src/renderer/styles.css', 'utf8')
  styles = sharedStyles.slice(0, sharedStyles.indexOf('/* Settings layout */')) + '\n' + sharedStyles.slice(sharedStyles.indexOf('.booking-draft-tabs {'), sharedStyles.indexOf('.booking-close-guard-modal {')) + '\n' + styles
  styles += '\n' + sharedStyles.slice(sharedStyles.indexOf('/* Page searches share'))
  styles += '\n' + sharedStyles.slice(sharedStyles.indexOf('.filter-dropdown {'), sharedStyles.indexOf('.filter-dropdown__grid {'))
})

test('Plus switches accounts from the title and keeps the sort arrow and search visible', async ({ page }, info) => {
  await page.setContent('<div id="root"></div>')
  await page.addStyleTag({ content: await readFile('src/renderer/styles.css', 'utf8') })
  await page.addStyleTag({ content: styles })
  await page.evaluate(() => { (window as any).testSpheres = [{ key: 'IDEELL', gross: 350 }] })
  await page.addScriptTag({ content: script })
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveText('Alle Konten')
  await heading.click()
  await page.getByRole('option', { name: 'Bank', exact: true }).click()
  await expect(heading).toHaveText('Bank')
  await expect(page.locator('.bp-totals')).toContainText('Kontostand')
  const badges = await page.locator('.filter-totals-spheres').boundingBox()
  const filters = await page.locator('.booking-filter-summary').boundingBox()
  expect(filters!.y - badges!.y - badges!.height).toBeCloseTo(4)

  for (const width of [1440, 900, 480]) {
    await page.setViewportSize({ width, height: 800 })
    const search = page.getByRole(width <= 1100 ? 'button' : 'searchbox', { name: 'Buchungen suchen' })
    const title = await heading.boundingBox()
    const control = await search.boundingBox()
    expect(control!.x).toBeGreaterThan(title!.x + title!.width)
    expect(control!.y + control!.height / 2).toBeCloseTo(title!.y + title!.height / 2, 0)
    const date = page.getByRole('button', { name: /^Nach Datum sortieren/ })
    for (const direction of ['absteigend', 'aufsteigend']) {
      await expect(date).toHaveAccessibleName('Nach Datum sortieren, ' + direction)
      const arrow = await date.locator('svg').boundingBox()
      expect(arrow!.width).toBeGreaterThanOrEqual(13)
      expect(arrow!.x + arrow!.width).toBeLessThan((await page.getByRole('button', { name: /^Nach Buchung sortieren/ }).boundingBox())!.x)
      await date.click()
    }
    await page.screenshot({ path: info.outputPath(`account-heading-${width}.png`) })
  }
  await page.getByRole('button', { name: 'Bank: Filter entfernen' }).click()
  await expect(heading).toHaveText('Alle Konten')
  await page.evaluate(() => (window as any).filterBy({ account: '1', from: '2026-09-01', to: '2026-09-30' }))
  await expect(heading).toHaveText('Bank')
  await heading.click()
  await page.getByRole('option', { name: 'Alle Konten' }).click()
  await expect(page.locator('.bp-totals')).toContainText('Gesamtbestand')
  await expect(page.getByRole('button', { name: 'September 2026: Filter entfernen' })).toBeVisible()
})

test('Plus shows earmarks on hover and still opens recent vouchers on click', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.addScriptTag({ content: script })
  const income = page.getByRole('button', { name: 'Letzte 10 Einnahmen', exact: true })
  await expect(income).toContainText('350,00')
  await income.hover()
  await expect(page.getByRole('tooltip')).toContainText(/Bank350,00.*Jugend100,00.*Nicht zweckgebunden250,00/)
  await income.click()
  await expect(page.getByRole('dialog', { name: 'Letzte 10 Einnahmen' })).toContainText('Einnahme Test')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
})

test('January opening is excluded from the May income hover even with an unfiltered opening result', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.evaluate(() => { (window as any).testOpeningPurposes = [{ accountId: 1, accountName: 'Bank', type: 'position', earmarkId: 3, earmarkName: 'Jugend', cents: 60000 }] })
  await page.addScriptTag({ content: script })
  const income = page.getByRole('button', { name: 'Letzte 10 Einnahmen', exact: true })
  await page.evaluate(() => (window as any).filterBy({ from: '2026-01-01', to: '2026-01-31' }))
  await income.hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toContainText(/Jugend700,00/)
  await page.evaluate(() => (window as any).filterBy({ from: '2026-05-01', to: '2026-05-31' }))
  await expect(tip).toContainText(/Jugend100,00/)
  await expect(tip).not.toContainText('Anfangsbestände')
  await expect(tip.getByText('Jugend', { exact: true }).locator('svg')).toHaveCount(1)
  await expect(tip.getByText('Nicht zweckgebunden', { exact: true }).locator('svg')).toHaveCount(0)
})

test('header reconciles overall and individual account balances and separates search results', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.addScriptTag({ content: script })
  const totals = page.locator('.bp-totals')
  await expect(totals).toContainText('Gesamtbestand')
  await expect(totals).toContainText('-123,87')
  await page.evaluate(() => (window as any).filterBy({ from: '2026-02-01', to: '2026-02-28' }))
  await expect(totals).toContainText('Gesamtbestand · 2026-02-28')
  const tile = page.locator('.bp-browse-tools .journal-openings')
  await tile.click()
  await expect(page.getByRole('dialog', { name: 'Anfangsbestände (1)' })).toContainText('Stichtag 01.01.2026')
  await page.keyboard.press('Escape')
  await expect(tile).toBeFocused()
  await page.evaluate(() => (window as any).filterBy({ account: '1', from: '2026-11-01', to: '2026-11-18' }))
  await expect(totals).toContainText('Kontostand · 2026-11-18')
  await expect(totals).toContainText('1.276,13')
  await page.evaluate(() => (window as any).filterBy({ account: '1', to: '2025-12-31' }))
  await expect(totals).toContainText('Kontostand · 2025-12-31')
  await expect(page.locator('.journal-openings')).toHaveCount(0)
  await expect(totals.locator('strong').last()).toHaveText('0,00 €')
  await page.evaluate(() => (window as any).filterBy({ account: '1', tag: 'Material' }))
  await expect(totals).toContainText('Buchungssaldo')
  await expect(totals).toContainText('250,00')
})

test('year quick selection updates both date bounds and the two balances', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.addScriptTag({ content: script })
  await page.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
  await page.getByText('Weitere Filter', { exact: false }).first().click()
  const years = page.getByRole('combobox', { name: 'Schnellauswahl Jahr' })
  await years.selectOption('2026')
  await expect(page.getByLabel('Von', { exact: true })).toHaveValue('2026-01-01')
  await expect(page.getByLabel('Bis', { exact: true })).toHaveValue('2026-12-31')
  const totals = page.locator('.bp-totals')
  await expect(totals).toContainText('Gesamtbestand · 2026-12-31')
  await expect(totals).toContainText(/Saldo250,00/)
  await years.selectOption('')
  await expect(page.getByLabel('Von', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('Bis', { exact: true })).toHaveValue('')
})

test('filter refresh keeps rows, totals and panel geometry until results arrive', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.setContent('<style>:root { --surface:#202532;--text:#fff;--border:#444;--accent:#82baff }body{color:white;background:#111}</style><div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await expect(page.locator('.bp-row')).toHaveCount(2)
  const panel = page.locator('.bp-list')
  const before = await panel.boundingBox()
  const sum = await page.locator('.bp-totals').innerText()
  await page.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
  await page.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveAttribute('aria-busy', 'true')
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await expect(page.locator('.bp-row').first()).toBeDisabled()
  await expect(page.locator('.bp-totals')).toHaveText(sum, { useInnerText: true })
  const during = await panel.boundingBox()
  await expect(page.locator('.journal-openings')).toBeVisible()
  expect(during!.height).toBeCloseTo(before!.height, 0)
  expect(during!.y).toBeCloseTo(before!.y, 0)
  await page.evaluate(() => (window as any).pendingFilters.splice(0).forEach((resolve: () => void) => resolve()))
  await expect(panel).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('.bp-row')).toHaveCount(1)
  await expect(page.locator('.bp-row')).toContainText('Einnahme Test')
  await expect(page.locator('.journal-openings')).toHaveCount(0)
  await expect(page.locator('.bp-row')).toBeEnabled()
})

test('compact list chrome stays fixed while bookings scroll behind it', async ({ page }, info) => {
  for (const { theme, width, height } of [
    { theme: 'light', width: 1600, height: 700 },
    { theme: 'dark', width: 1200, height: 700 },
    { theme: 'dark', width: 1080, height: 1920 },
    { theme: 'light', width: 640, height: 560 },
    { theme: 'dark', width: 480, height: 560 }
  ]) {
    await page.setViewportSize({ width, height })
    await page.setContent(`<style>
      :root { --surface:${theme === 'light' ? '#fff' : '#202532'};--text:${theme === 'light' ? '#202532' : '#fff'};--text-dim:${theme === 'light' ? '#667085' : '#bac3d2'};--border:#7c9199;--accent:#61959c;--success:#398951;--danger:#dd6154 }
      body { margin:0;font-family:Arial;background:var(--surface);color:var(--text) }
      #root { display:grid; grid-template-rows:auto minmax(0,1fr); height:100dvh }
    </style><div id="root"></div>`)
    await page.addStyleTag({ content: styles })
    await page.addScriptTag({ content: script })
    await expect(page.locator('.bp-row')).toHaveCount(2)
    await page.evaluate(() => {
      const rows = Array.from({ length: 20 }, (_, index) => ({ id: index + 1, date: '2026-09-09', voucherNo: `IN-${index + 1}`, type: index % 2 ? 'OUT' : 'IN', sphere: 'IDEELL', grossAmount: 100 + index, description: `Scroll Buchung ${index + 1}`, tags: [] }))
      ;(window as any).api.vouchers.list = async () => ({ rows, total: rows.length })
    })
    if (width <= 1100) await page.getByRole('button', { name: 'Buchungen suchen', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Buchungen suchen' }).fill('Scroll')
    if (width <= 1100) await page.keyboard.press('Escape')
    await expect(page.locator('.bp-row')).toHaveCount(20)
    const scroll = page.locator('.bp-list-scroll')
    const header = page.locator('.bp-list-header')
    const footer = page.getByRole('navigation', { name: 'Buchungsseiten' })
    const headerBefore = (await header.boundingBox())!
    const footerBefore = (await footer.boundingBox())!
    expect(headerBefore.height).toBeLessThan(60)
    expect(footerBefore.height).toBeLessThan(45)
    expect((await page.locator('.bp-row').first().boundingBox())!.y).toBeGreaterThanOrEqual(headerBefore.y + headerBefore.height)
    await scroll.evaluate(element => { element.scrollTop = 110 })
    expect(await scroll.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height)
    expect((await header.boundingBox())!.y).toBeCloseTo(headerBefore.y, 0)
    expect((await footer.boundingBox())!.y).toBeCloseTo(footerBefore.y, 0)
    const boxes = await page.locator('.bp-row').evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect()
      return { top: rect.top, bottom: rect.bottom }
    }))
    expect(boxes.some(box => box.top < headerBefore.y + headerBefore.height && box.bottom > headerBefore.y)).toBe(true)
    expect(footerBefore.y + footerBefore.height).toBeLessThanOrEqual(height)
    await page.screenshot({ path: info.outputPath(`bookings-plus-blur-${theme}-${width}.png`) })
    await page.locator('.bp-row').last().focus()
    const last = (await page.locator('.bp-row').last().boundingBox())!
    expect(last.y + last.height).toBeLessThanOrEqual(footerBefore.y)
    await page.keyboard.press('Enter')
    await expect(page.getByRole(width > 1250 ? 'complementary' : 'dialog', { name: 'Ausgewählte Buchung' })).toContainText('Scroll Buchung 20')
  }
})

test('selected day and month survive leaving Buchungen Plus', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await expect(page.locator('.bp-row').filter({ hasText: 'Ausgabe Test' }).getByRole('img', { name: 'Kostenerstattung verknüpft' })).toBeVisible()
  await expect(page.locator('.bp-row').filter({ hasText: 'Einnahme Test' }).getByRole('img', { name: 'Kostenerstattung verknüpft' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await page.getByRole('button', { name: /09\. Sept\. 2026/ }).click()
  await expect(page.locator('.bp-row')).toHaveCount(1)
  await page.locator('#navigate').click()
  await page.locator('#navigate').click()
  await page.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.getByRole('button', { name: /09\. Sept\. 2026/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.bp-row')).toHaveCount(1)
  await page.getByRole('button', { name: 'September 2026', exact: true }).click()
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.locator('#navigate').click()
  await page.locator('#navigate').click()
  await page.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.getByRole('button', { name: 'September 2026', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.getByRole('button', { name: 'Gesamter Verlauf' }).click()
  await page.locator('#navigate').click()
  await page.locator('#navigate').click()
  await page.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Gesamter Verlauf' })).toHaveAttribute('aria-pressed', 'true')
})

test('edit in flyout mode does not open a detached window', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.addScriptTag({ content: script })
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).editCalls)).toEqual([1])
  expect(await page.evaluate(() => (window as any).detachedCalls)).toEqual([])
})


test('narrow rows show payment and reimbursement indicators alongside tags', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 })
  await page.setContent('<div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  const row = page.locator('.bp-row').filter({ hasText: 'Ausgabe Test' })
  await expect(row.locator('.bp-row-tags .bp-payment-badge')).toBeVisible()
  await expect(row.getByRole('img', { name: 'Kostenerstattung verknüpft' })).toBeVisible()
  await expect(row.locator(':scope > .bp-row-payment')).toBeHidden()
})


test('draft tabs stay beside search without moving the booking list', async ({ page }, info) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.setContent('<style>body{font-family:Arial} :root{--surface:white;--text:#222;--text-dim:#777;--border:#ddd;--accent:#426bd9;--success:green}</style><div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await expect(page.locator('.bp-row')).toHaveCount(2)
  const before = await page.locator('.bp-list').boundingBox()
  await page.evaluate(() => (window as any).setDrafts(Array.from({ length: 12 }, (_, i) => ({ id: String(i), label: '#' + i + ' Sehr lange Buchungsbeschreibung für einen Entwurf', title: 'Vollständige Beschreibung ' + i, type: 'IN', isActive: i === 11 }))))
  const tabs = page.locator('.bp-draft-tabs')
  await expect(tabs.locator('.booking-draft-tab')).toHaveCount(12)
  const searchBox = await page.getByRole('searchbox', { name: 'Buchungen suchen' }).boundingBox()
  const tabBox = await tabs.boundingBox()
  expect(tabBox!.x).toBeGreaterThan(searchBox!.x + searchBox!.width)
  expect(Math.abs(tabBox!.y - searchBox!.y)).toBeLessThan(8)
  expect((await page.locator('.bp-list').boundingBox())!.y).toBe(before!.y)
  expect(await tabs.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
  expect(await tabs.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
  await expect(tabs.locator('.booking-draft-tab__open').last()).toHaveAttribute('title', 'Vollständige Beschreibung 11')
  await tabs.locator('.booking-draft-tab__close').last().click()
  await expect(tabs.locator('.booking-draft-tab')).toHaveCount(11)
  await page.screenshot({ path: info.outputPath('bookings-tabs-inline.png'), fullPage: true })
  await page.setViewportSize({ width: 600, height: 900 })
  const narrowBefore = (await page.locator('.bp-list').boundingBox())!.y
  await page.evaluate(() => (window as any).setDrafts([]))
  await expect(tabs).toHaveCount(0)
  expect((await page.locator('.bp-list').boundingBox())!.y).toBe(narrowBefore)
})


test('cleared linked-booking search stays cleared after navigation and new jumps still apply', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await page.evaluate(() => (window as any).jumpTo('OUT-2'))
  await expect(page.locator('.bp-row')).toHaveCount(1)
  await expect(page.getByRole('searchbox', { name: 'Buchungen suchen' })).toHaveValue('OUT-2')
  await page.getByRole('button', { name: /Suche: OUT-2: Filter entfernen/ }).click()
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.locator('#navigate').click()
  await page.locator('#navigate').click()
  await expect(page.getByRole('searchbox', { name: 'Buchungen suchen' })).toHaveValue('')
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.evaluate(() => (window as any).jumpTo('IN-1'))
  await expect(page.getByRole('searchbox', { name: 'Buchungen suchen' })).toHaveValue('IN-1')
  await expect(page.locator('.bp-row')).toHaveCount(1)
})


test('month arrows apply the month and calendar restores the full history', async ({ page }) => {
  await page.setContent('<div id="root"></div>')
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.getByRole('button', { name: 'Vorheriger Monat', exact: true }).click()
  await expect(page.locator('.bp-row')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Kalender öffnen', exact: true })).toContainText('August 2026')
  await expect(page.getByRole('button', { name: 'Buchungsfilter', exact: true }).locator('.bp-filter-count')).toHaveText('1')
  const badges = page.getByLabel('Aktive Buchungsfilter')
  await expect(badges.getByRole('button')).toHaveCount(1)
  await badges.getByRole('button', { name: 'August 2026: Filter entfernen' }).click()
  await expect(badges.getByRole('button')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Kalender öffnen' })).toHaveText('Gesamter Verlauf')
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.getByRole('button', { name: 'Nächster Monat', exact: true }).click()
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await page.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.getByRole('button', { name: 'September 2026', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Gesamter Verlauf', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.bp-filter-count')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Buchungsliste' })).toBeVisible()
})

import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { PDFDocument } from 'pdf-lib'

import { initializeExistingOrganization } from './fixtures/initializedOrganization'

let electronApp: ElectronApplication
let page: Page
let userDataDir: string

async function waitForVereinOWindow(app: ElectronApplication) {
  const deadline = Date.now() + 20_000

  while (Date.now() < deadline) {
    for (const candidate of app.windows()) {
      await candidate.waitForLoadState('domcontentloaded', { timeout: 1_000 }).catch(() => undefined)
      const title = await candidate.title().catch(() => '')
      if (/VereinO/i.test(title)) return candidate
    }

    const nextWindow = await app.waitForEvent('window', {
      timeout: Math.min(1_000, Math.max(1, deadline - Date.now()))
    }).catch(() => null)

    if (nextWindow) {
      await nextWindow.waitForLoadState('domcontentloaded', { timeout: 1_000 }).catch(() => undefined)
      const title = await nextWindow.title().catch(() => '')
      if (/VereinO/i.test(title)) return nextWindow
    }
  }

  const titles = await Promise.all(app.windows().map(async (candidate) => `"${await candidate.title().catch(() => '')}"`))
  throw new Error(`VereinO window did not open. Open windows: ${titles.join(', ') || 'none'}`)
}

async function openBookingWorkflowSettings() {
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Einstellungen', exact: true })).toBeVisible()
  await page.locator('.settings-cluster-trigger').filter({ hasText: 'Darstellung' }).click()
  await page.locator('.settings-subnav').getByTitle('Arbeitsweise', { exact: true }).click()
  return page.getByRole('group', { name: 'Darstellung der Buchungserfassung' })
}

async function chooseBookingView(name: 'Buchungen (klassisch)' | 'Buchungen Plus') {
  await openBookingWorkflowSettings()
  await page.getByRole('group', { name: 'Buchungsansicht', exact: true }).getByRole('button', { name, exact: true }).click()
  await page.getByLabel('Buchungen', { exact: true }).click()
}

async function chooseBookingEntryPresentation(name: 'Dialog' | 'Kompakt-Flyout' | 'Eigenes Fenster') {
  const presentation = await openBookingWorkflowSettings()
  const option = presentation.getByRole('button', { name, exact: true })
  await option.click()
  await expect(option).toHaveClass(/\bactive\b/)
}

async function expectReadablePageCanvas() {
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'light')
    document.documentElement.setAttribute('data-color-theme', 'soft-blush')
    document.documentElement.setAttribute('data-background-image', 'mountain-snow')
  })
  const backgroundColor = await page.locator('.app-main').evaluate((main) => getComputedStyle(main).backgroundColor)
  expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  expect(backgroundColor).not.toBe('transparent')

  const tableSurfaces = await page.locator('.app-main table:visible').evaluateAll((tables) =>
    tables.map((table) => {
      const header = table.querySelector('thead th')
      const row = table.querySelector('tbody tr')
      return {
        table: getComputedStyle(table).backgroundColor,
        header: header ? getComputedStyle(header).backgroundColor : null,
        row: row ? getComputedStyle(row).backgroundColor : null
      }
    })
  )
  for (const surface of tableSurfaces) {
    expect(surface.table).not.toBe('rgba(0, 0, 0, 0)')
    expect(surface.header).not.toBe('rgba(0, 0, 0, 0)')
    expect(surface.table).not.toBe(backgroundColor)
    expect(surface.header).not.toBe(surface.table)
    if (surface.row) expect(surface.row).not.toBe('rgba(0, 0, 0, 0)')
  }
}

async function expectReducedFloatingRadii(surface: ReturnType<Page['locator']>) {
  const radii = await surface.evaluate((element) => {
    // Full dialogs use the modalHeader.css tokens. Flyouts keep the smaller radii.
    const isModal = element.classList.contains('modal')
    const nestedLimit = isModal ? 8 : 6
    const ignoredShapes = '[class*="avatar"], [class*="badge"], [class*="chip"], [class*="dot"], [class*="toggle"], [class*="switch"], [class*="progress"], [class*="color"], [class*="spinner"], [class*="icon"], [role="switch"], input[type="checkbox"], input[type="radio"]'
    const nested = Array.from(element.querySelectorAll('*'))
      .filter((candidate): candidate is HTMLElement => candidate instanceof HTMLElement && candidate.offsetParent !== null)
      .filter((candidate) => !candidate.closest(ignoredShapes))
      .map((candidate) => {
        const styles = getComputedStyle(candidate)
        const hasVisibleSurface = styles.backgroundColor !== 'rgba(0, 0, 0, 0)'
          || styles.backgroundImage !== 'none'
          || Number.parseFloat(styles.borderTopWidth) > 0
        return {
          element: `${candidate.tagName.toLowerCase()}.${String(candidate.className).trim().replace(/\s+/g, '.')}`,
          radius: Number.parseFloat(styles.borderRadius),
          hasVisibleSurface
        }
      })
      .filter((candidate) => candidate.hasVisibleSurface && candidate.radius > nestedLimit)
    return {
      isModal,
      outer: Number.parseFloat(getComputedStyle(element).borderRadius),
      nested
    }
  })
  if (radii.isModal) expect(radii.outer).toBe(12)
  else expect(radii.outer).toBeLessThanOrEqual(8)
  expect(radii.nested, 'Visible nested surfaces exceeding the surface radius').toEqual([])
}

test.beforeEach(async () => {
  userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vereino-e2e-'))
  const mainEntry = path.resolve('dist-electron/main/index.cjs')
  const rendererEntry = pathToFileURL(path.resolve('dist/index.html')).toString()
  const launchEnv = { ...process.env }
  // VS Code/Codex terminals can set this for their own Electron host. Passing it
  // through would make electron.exe behave like plain Node and reject Chromium flags.
  delete launchEnv.ELECTRON_RUN_AS_NODE

  electronApp = await electron.launch({
    args: [mainEntry, `--user-data-dir=${userDataDir}`],
    env: {
      ...launchEnv,
      ELECTRON_RENDERER_URL: rendererEntry,
      ELECTRON_DISABLE_SECURITY_WARNINGS: 'true'
    }
  })
  page = await waitForVereinOWindow(electronApp)
  await expect(page).toHaveTitle(/VereinO/i, { timeout: 15_000 })
  await initializeExistingOrganization(page)
})

test.afterEach(async () => {
  if (electronApp) {
    await electronApp.evaluate(({ app }) => app.exit(0)).catch(() => undefined)
  }
  if (userDataDir) {
    await fs.rm(userDataDir, { recursive: true, force: true }).catch(() => undefined)
  }
})

test('empty receipts show the booking action without extra dividers', async ({}, info) => {
  await page.getByRole('button', { name: 'Belege', exact: true }).click()
  const receipts = page.locator('.receipts-container')
  await expect(receipts.locator('.receipts-empty')).toBeVisible()
  await expect(receipts.getByRole('button', { name: '+ Buchung' })).toBeVisible()
  for (const element of [receipts, receipts.locator('header'), receipts.locator('.receipts-empty')]) {
    await expect(element).toHaveCSS('border-bottom-width', '0px')
    await expect(element).toHaveCSS('border-top-width', '0px')
  }
  await receipts.screenshot({ path: info.outputPath('empty-receipts.png') })
})

test('lists older receipts across all pages and counts vouchers with multiple attachments once', async () => {
  await page.evaluate(async () => {
    const bootstrap = await window.api.app.bootstrap()
    const account = bootstrap.paymentAccounts[0]
    if (!account) throw new Error('Receipt test needs a payment account')
    for (let index = 0; index < 47; index++) {
      const withFiles = index < 22
      await window.api.vouchers.create({
        date: withFiles ? '2024-01-01' : '2026-09-01',
        type: 'OUT',
        sphere: 'IDEELL',
        description: withFiles ? `Älterer Beleg ${index + 1}` : `Ohne Beleg ${index + 1}`,
        grossAmount: 10,
        vatRate: 0,
        paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK',
        paymentAccountId: account.id,
        files: withFiles ? [
          { name: 'beleg.txt', mime: 'text/plain', dataBase64: btoa('Beleg') },
          { name: 'anlage.txt', mime: 'text/plain', dataBase64: btoa('Anlage') }
        ] : undefined
      })
    }
  })

  const result = await page.evaluate(() => window.api.vouchers.list({ hasFiles: true, limit: 20 }))
  expect(result.total).toBe(22)
  expect(result.rows).toHaveLength(20)
  expect(result.rows.every(row => row.fileCount === 2)).toBe(true)
  const lastPage = await page.evaluate(() => window.api.vouchers.list({ hasFiles: true, limit: 20, offset: 20 }))
  expect(lastPage.total).toBe(22)
  expect(lastPage.rows).toHaveLength(2)

  await page.getByRole('button', { name: 'Belege', exact: true }).click()
  const receipts = page.locator('.receipts-container')
  const pagination = receipts.getByRole('navigation', { name: 'Belege-Seiten' })
  await expect(receipts.locator('.receipt-card')).toHaveCount(20)
  await receipts.getByRole('button', { name: 'Tabellenansicht', exact: true }).click()
  await expect(receipts.locator('tbody tr')).toHaveCount(20)
  await expect(pagination).toContainText('22 Buchungen mit Belegen · Seite 1 / 2')
  await expect(receipts).not.toContainText('Ohne Beleg')
  await pagination.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(receipts.locator('tbody tr')).toHaveCount(2)
  await expect(receipts.getByText('Älterer Beleg 1', { exact: true })).toBeVisible()
  await receipts.locator('tbody tr').last().getByTitle('Belege anzeigen', { exact: true }).click()
  const bookingInfo = page.getByLabel('Buchungsinformationen', { exact: true })
  await expect(bookingInfo).toContainText('10,00')
  await expect(bookingInfo).toContainText('Ausgabe')
  await expect(bookingInfo).toContainText('Konto')
  await expect(bookingInfo).toContainText('Ideell')
  await page.screenshot({ path: 'test-results/receipt-booking-info.png', animations: 'disabled' })
  await page.locator('.attachments-modal').getByRole('button', { name: 'Schließen', exact: true }).click()
  await expect(pagination.getByRole('button', { name: 'Weiter', exact: true })).toBeDisabled()
  await pagination.getByRole('button', { name: 'Zurück', exact: true }).click()
  await expect(receipts.locator('tbody tr')).toHaveCount(20)
  await receipts.locator('tbody tr').first().getByTitle('Belege anzeigen', { exact: true }).click()
  await page.locator('.attachments-modal').getByTitle('Zur Buchung', { exact: true }).click()
  await expect(page.locator('.attachments-modal')).toHaveCount(0)
  await expect(page.locator('.journal-view').getByText('Älterer Beleg 22', { exact: true })).toBeVisible()
})

test('starts the real Electron app with its preload bridge', async () => {
  await expect(page).toHaveTitle(/VereinO/i)
  await expect(page.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Tastaturbefehle anzeigen' }).click()
  const shortcutPanel = page.locator('.shortcut-global-flyout')
  await expect(shortcutPanel).toBeVisible()
  await expectReducedFloatingRadii(shortcutPanel)
  await page.getByRole('button', { name: 'Tastaturbefehle schließen' }).click({ position: { x: 2, y: 2 } })

  const bridgeResult = await page.evaluate(async () => ({
    ping: window.api.ping(),
    appInfo: await window.api.app.version(),
    bootstrap: await window.api.app.bootstrap()
  }))

  expect(bridgeResult.ping).toBe('pong')
  expect(bridgeResult.appInfo.name).toBeTruthy()
  expect(bridgeResult.appInfo.version).toMatch(/^\d+\.\d+\.\d+/)
  expect(bridgeResult.bootstrap.counts).not.toHaveProperty('pendingSubmissions')
  expect(Array.isArray(bridgeResult.bootstrap.paymentAccounts)).toBe(true)

  // An upgraded installation may still remember the removed page.
  await page.evaluate(() => localStorage.setItem('activePage', 'Einreichungen'))
  await page.reload()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('activePage'))).toBe('Buchungen')
  await expect(page.locator('.app-main')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Einreichungen', exact: true })).toHaveCount(0)
})

test('setup activates a provider in the running AI view', async () => {
  await page.evaluate(async () => {
    const { value } = await window.api.settings.get<string[]>({ key: 'ui.visibleNavItems' })
    await window.api.settings.set({ key: 'ui.visibleNavItems', value: [...(value || []), 'KI', 'Einstellungen'] })
  })
  await page.reload()
  const ai = page.getByRole('button', { name: 'KI', exact: true })
  await ai.click()
  await expect(page.getByRole('button', { name: 'KI-Einstellungen' })).toBeVisible()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('button', { name: 'Einrichtungsassistent', exact: true }).click()
  const wizard = page.locator('.setup-wizard')
  const next = wizard.getByRole('button', { name: 'Weiter', exact: true })
  for (let step = 0; step < 4; step++) await next.click()
  await wizard.getByLabel('KI-Anbieter').selectOption('anthropic')
  await wizard.getByLabel('API-Schlüssel', { exact: true }).fill('local-ui-test-key')
  await next.click()
  await wizard.getByRole('button', { name: 'VereinO starten' }).click()
  await expect(wizard).toHaveCount(0)
  const settings = await page.evaluate(() => window.api.ai.settings.get())
  expect(settings).toMatchObject({ provider: 'anthropic', hasApiKey: true })
  await ai.click()
  await page.getByRole('button', { name: 'KI-Einstellungen' }).click()
  await expect(page.getByRole('dialog', { name: 'KI-Einstellungen' }).getByRole('button', { name: 'Verbindung testen' })).toBeEnabled()
})

test('starts a fresh AI conversation after restarting the app', async () => {
  await page.evaluate(async () => {
    const { value } = await window.api.settings.get<string[]>({ key: 'ui.visibleNavItems' })
    await window.api.settings.set({ key: 'ui.visibleNavItems', value: [...(value || []), 'Dashboard', 'KI'] })
  })
  await page.reload()
  await expect(page.getByRole('button', { name: 'KI', exact: true })).toBeVisible()
  const marker = 'Unterhaltung aus der vorherigen Sitzung'
  const key = await page.evaluate(async (body) => {
    const { organization } = await window.api.organizations.active()
    if (!organization) throw new Error('Active organization missing')
    const storageKey = `vereino.ai.chat.v2.${encodeURIComponent(organization.id)}`
    const snapshot = JSON.stringify({ messages: [{ id: 'previous-chat', role: 'user', body }] })
    // Seed both the current session and the persistent format used by older versions.
    sessionStorage.setItem(storageKey, snapshot)
    localStorage.setItem(storageKey, snapshot)
    return storageKey
  }, marker)
  await page.getByRole('button', { name: 'KI', exact: true }).click()
  await expect(page.locator('.ai-message-list')).toContainText(marker)
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await page.getByRole('button', { name: 'KI', exact: true }).click()
  await expect(page.locator('.ai-message-list')).toContainText(marker)

  await electronApp.close()
  const launchEnv = { ...process.env }
  delete launchEnv.ELECTRON_RUN_AS_NODE
  electronApp = await electron.launch({
    args: [path.resolve('dist-electron/main/index.cjs'), `--user-data-dir=${userDataDir}`],
    env: {
      ...launchEnv,
      ELECTRON_RENDERER_URL: pathToFileURL(path.resolve('dist/index.html')).toString(),
      ELECTRON_DISABLE_SECURITY_WARNINGS: 'true'
    }
  })
  page = await waitForVereinOWindow(electronApp)
  await expect(page.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'KI', exact: true }).click()
  await expect(page.locator('.ai-prompt-examples')).toBeVisible()
  await expect(page.locator('.ai-message')).toHaveCount(0)
  // Persisted legacy messages must not be restored on the new app launch.
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).toContain(marker)
})

test('AI composer grows for multiline input and keeps one field through sending and follow-up', async ({}, info) => {
  await page.evaluate(async () => {
    const { value } = await window.api.settings.get<string[]>({ key: 'ui.visibleNavItems' })
    await window.api.settings.set({ key: 'ui.visibleNavItems', value: [...(value || []), 'KI'] })
    await window.api.ai.settings.set({ apiKey: 'fixture-no-network' })
  })
  await electronApp.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('ai.agent.run')
    ipcMain.handle('ai.agent.run', async () => {
      await new Promise(resolve => ipcMain.once('test:finish-chat', resolve))
      return { sessionId: 'composer-test', answer: 'Auswertung abgeschlossen.\n\n| Bereich | Farbe |\n| --- | --- |\n| Sport | Blau |', drafts: [], trace: [], toolCalls: [] }
    })
  })
  await page.reload()
  await page.getByRole('button', { name: 'KI', exact: true }).click()
  const composer = page.getByRole('region', { name: 'Nachricht verfassen' })
  const input = composer.getByRole('textbox', { name: 'Nachricht' })
  const send = composer.getByRole('button', { name: 'Senden' })
  await expect(send).toBeDisabled()
  await composer.screenshot({ path: info.outputPath('composer.png') })
  await composer.locator('input[type=file]').setInputFiles({ name: 'Beleg.csv', mimeType: 'text/csv', buffer: Buffer.from('Betrag\n12') })
  await expect(send).toBeEnabled()
  await composer.getByRole('button', { name: 'Beleg.csv entfernen' }).click()
  const singleLine = (await input.boundingBox())!.height
  await composer.getByRole('button', { name: 'Welche Tags und Kategorien haben wir angelegt?' }).click()
  await expect(input).toBeFocused()
  await expect(input).toHaveCSS('box-shadow', 'none')
  await expect(input).toHaveCSS('outline-style', 'none')
  await expect(composer.locator('.ai-prompt-box')).toHaveCSS('outline-style', 'solid')
  await composer.screenshot({ path: info.outputPath('composer-focused.png') })
  await input.fill('Wie hat sich unser Saldo entwickelt?')
  await input.press('Shift+Enter')
  await input.pressSequentially('Bitte kurz zusammenfassen.')
  expect((await input.boundingBox())!.height).toBeGreaterThan(singleLine)
  const original = await input.elementHandle()
  await input.press('Enter')
  await expect(page.locator('.ai-message--user')).toContainText('Bitte kurz zusammenfassen.')
  await expect(composer).toHaveAttribute('data-busy', 'true')
  await expect(input).toBeDisabled()
  await expect.poll(() => electronApp.evaluate(({ ipcMain }) => ipcMain.listenerCount('test:finish-chat'))).toBe(1)
  await composer.screenshot({ path: info.outputPath('composer-pending.png') })
  await electronApp.evaluate(({ ipcMain }) => ipcMain.emit('test:finish-chat'))
  await expect(page.locator('.ai-message--assistant')).toContainText('Auswertung abgeschlossen.')
  await expect(page.locator('.ai-message--user')).toHaveCSS('border-radius', '16px')
  await expect(page.locator('.ai-message--assistant')).toHaveCSS('border-radius', '16px')
  await expect(page.locator('.ai-message--assistant .ai-markdown-table-wrap')).toHaveCSS('border-radius', '12px')
  await page.locator('.ai-message-list').screenshot({ path: info.outputPath('conversation.png') })
  await expect(input).toBeEnabled()
  await expect(input).toHaveValue('')
  expect(await original!.evaluate(el => el.isConnected)).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 640, height: 800 })
  await input.fill('@')
  await expect(input).toHaveCSS('box-shadow', 'none')
  await expect(composer.locator('.ai-mention-menu')).toBeVisible()
  await expect(composer.locator('.ai-prompt-box')).toHaveCSS('animation-name', 'none')
  expect((await send.boundingBox())!.y).toBeCloseTo((await input.boundingBox())!.y, 0)
})

async function enableOfflineAi(result: unknown) {
  await page.evaluate(async () => {
    const { value } = await window.api.settings.get<string[]>({ key: 'ui.visibleNavItems' })
    await window.api.settings.set({ key: 'ui.visibleNavItems', value: [...(value || []), 'KI'] })
    await window.api.ai.settings.set({ provider: 'openai', apiKey: 'fixture-no-network' })
  })
  await electronApp.evaluate(({ session }, output) => {
    session.fromPartition('persist:vereino-ai-network').fetch = async () => Response.json({
      output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(output) }] }]
    })
  }, result)
}

test('AI attachments expand on hover and keyboard focus with file-specific icons', async ({}, info) => {
  await enableOfflineAi({
    summary: 'Testbeleg', warnings: [], candidates: [{
      date: '2026-07-02', type: 'OUT', sphere: 'IDEELL', description: 'Bürobedarf', grossAmount: 12, vatRate: 19,
      note: null, masterData: null, paymentMethod: null, paymentAccountId: null, counterparty: null, counterpartyIban: null,
      budgets: [], earmarks: [], tags: [], confidence: 1, warnings: [], evidence: [],
      fieldSources: [{ field: 'description', page: 2, text: 'Bürobedarf' }],
      source: { fileName: 'Rechnung.pdf', label: 'Rechnung.pdf', pageNumber: 2, pageCount: 2 }
    }]
  })
  await electronApp.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('ai.actions.plan')
    ipcMain.handle('ai.actions.plan', () => ({ plan: { entity: 'vouchers', operation: 'create' } }))
  })
  await page.reload()
  await page.getByRole('button', { name: 'KI', exact: true }).click()
  const composer = page.getByRole('region', { name: 'Nachricht verfassen' })
  await page.mouse.move(0, 0)
  const pdf = await PDFDocument.create()
  pdf.addPage().drawText('Datum: 02.07.2026', { x: 48, y: 700 })
  pdf.addPage().drawText('Rechnungsdatum: 02.07.2026\nBürobedarf\nEndsumme 12,00 EUR', { x: 48, y: 700, size: 12 })
  await composer.locator('input[type=file]').setInputFiles([
    { name: 'Rechnung.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) },
    { name: 'Beleg.png', mimeType: 'image/png', buffer: await composer.locator('.ai-welcome').screenshot() },
    { name: 'Liste.csv', mimeType: 'text/csv', buffer: Buffer.from('Wert\n3') }
  ])
  const stack = composer.locator('.ai-attachment-stack')
  const tiles = stack.locator('.ai-attachment-tile')
  await expect(tiles).toHaveCount(3)
  await expect(stack.locator('.ai-attachment-count')).toHaveCSS('opacity', '1')
  await expect(tiles.nth(0)).toHaveAttribute('data-kind', 'PDF')
  await expect(tiles.nth(1).locator('img')).toBeVisible()
  await expect(tiles.nth(2)).toHaveAttribute('data-kind', 'CSV')
  const spacing = () => tiles.evaluateAll(items => items[1].getBoundingClientRect().x - items[0].getBoundingClientRect().x)
  await expect.poll(spacing).toBeLessThan(54)
  await composer.screenshot({ path: info.outputPath('stack-closed.png') })
  await tiles.first().hover()
  await expect.poll(spacing).toBeGreaterThan(100)
  await expect(stack.locator('strong').first()).toHaveCSS('opacity', '1')
  await composer.screenshot({ path: info.outputPath('stack-open.png') })
  await page.mouse.move(0, 0)
  await expect.poll(spacing).toBeLessThan(54)
  const remove = stack.getByRole('button', { name: 'Beleg.png entfernen' })
  await remove.focus()
  await expect.poll(spacing).toBeGreaterThan(100)
  await remove.press('Enter')
  await expect(tiles).toHaveCount(2)
  await expect(stack.locator('strong')).toHaveText(['Rechnung.pdf', 'Liste.csv'])
  await composer.locator('input[type=file]').setInputFiles({
    name: 'Bild.png', mimeType: 'image/png', buffer: await composer.locator('.ai-welcome').screenshot()
  })
  await stack.getByRole('button', { name: 'Liste.csv entfernen' }).press('Enter')
  await composer.getByRole('textbox').fill('Kannst du mir diese Rechnung als Buchungsentwurf anlegen?')
  await composer.getByRole('button', { name: 'Senden' }).click()
  await expect(stack).toHaveCount(0)
  await expect(page.locator('.ai-message--assistant')).toContainText('Buchungsvorschlag vorbereitet')
  const jobs = await page.evaluate(() => window.api.ai.jobs.list({ type: 'BOOKING_FROM_DOCUMENTS' }))
  expect(jobs.rows).toMatchObject([{ fileCount: 2, status: 'NEEDS_REVIEW' }])
  const modal = page.locator('.local-invoice-scan')
  await expect(modal.getByRole('heading', { name: 'Buchungsvorschlag prüfen' })).toBeVisible()
  await expect(modal.getByLabel('Brutto (€)')).toHaveValue('12.00')
  await expect(modal.getByLabel('MwSt. (%)')).toHaveValue('19')
  await expect(modal.getByRole('button', { name: 'Beschreibung: Bürobedarf' })).toBeVisible()
  await modal.getByRole('button', { name: 'Rechnungsdatum: 02.07.2026' }).click()
  await expect(modal.getByLabel('Rechnungsdatum', { exact: true })).toBeFocused()
  await modal.screenshot({ path: info.outputPath('ai-invoice-review.png') })
  await modal.getByLabel('Beschreibung', { exact: true }).fill('Geprüfter Beleg')
  await modal.locator('#invoice-payment-account').selectOption({ index: 1 })
  await modal.getByRole('button', { name: 'Rechnungserfassung schließen' }).click()
  const sent = page.locator('.ai-message-with-attachments')
  await expect(sent.locator('strong')).toContainText(['Rechnung.pdf', 'Bild.png'])
  await expect(sent.locator('img')).toBeVisible()
  await expect(sent.getByRole('button')).toHaveCount(0)
  await page.mouse.move(0, 0)
  const sentTiles = sent.locator('.ai-attachment-tile')
  const lastTile = sentTiles.last()
  const firstTile = sentTiles.first()
  const name = sent.locator('.ai-attachment-preview strong').first()
  await expect(name).toHaveCSS('opacity', '0')
  const bubble = (await sent.locator('.ai-message--user').boundingBox())!
  const docked = (await lastTile.boundingBox())!
  const folded = (await firstTile.boundingBox())!
  expect(docked.x + docked.width).toBeGreaterThan(bubble.x)
  expect(docked.x + docked.width).toBeLessThan(bubble.x + 14)
  expect(folded.x + folded.width).toBeGreaterThan(docked.x)
  await sent.screenshot({ path: info.outputPath('sent-docked.png') })
  await lastTile.hover()
  await expect(name).toHaveCSS('opacity', '1')
  await expect.poll(async () => (await firstTile.boundingBox())!.x).toBeLessThan(folded.x - 100)
  expect((await sent.locator('.ai-message--user').boundingBox())!.x).toBeCloseTo(bubble.x)
  await sent.screenshot({ path: info.outputPath('sent-attachments.png') })
  await page.getByRole('button', { name: 'Buchungsvorschlag prüfen' }).click()
  await expect(modal.getByLabel('Beschreibung', { exact: true })).toHaveValue('Geprüfter Beleg')
  await modal.getByRole('button', { name: 'Jetzt buchen' }).click()
  await expect(modal).toHaveCount(0)
  await expect(page.locator('.ai-review-grid')).toHaveCount(0)
  const booked = await page.evaluate(() => window.api.vouchers.list({ q: 'Geprüfter Beleg' }))
  expect(booked.rows).toMatchObject([{ grossAmount: 12, vatRate: 19, fileCount: 1 }])
})

test('AI fallback keeps report context but treats the next question as chat', async () => {
  await enableOfflineAi({ title: 'Auswertung', body: 'Vereinsergebnis', notes: [] })
  await electronApp.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('ai.agent.run')
    ipcMain.handle('ai.agent.run', () => { throw new Error('test fallback') })
  })
  await page.reload()
  await page.getByRole('button', { name: 'KI', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Nachricht' })
  await input.fill('Schreibe einen Bericht über unsere Einnahmen.')
  await input.press('Enter')
  const answers = page.locator('.ai-message--assistant')
  await expect(answers.first()).toContainText('Berichtstext')
  await input.fill('Welche Tags und Kategorien haben wir angelegt?')
  await input.press('Enter')
  await expect(answers.last()).toContainText('KI-Antwort')
  const chat = await page.evaluate(() => window.api.ai.jobs.list({ type: 'CHAT' }))
  expect(chat.total).toBe(1)
  expect(chat.rows[0].prompt).toContain('Schreibe einen Bericht')
  expect(chat.rows[0].prompt).toContain('Welche Tags')
})

test('AI chat follows growing answers above the composer and pauses when reading earlier messages', async ({}, info) => {
  await page.evaluate(async () => {
    const { value } = await window.api.settings.get<string[]>({ key: 'ui.visibleNavItems' })
    await window.api.settings.set({ key: 'ui.visibleNavItems', value: [...(value || []), 'KI'] })
    await window.api.ai.settings.set({ apiKey: 'fixture-no-network' })
  })
  await electronApp.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('ai.agent.run')
    ipcMain.handle('ai.agent.run', () => ({
      sessionId: 'scroll-test', drafts: [], trace: [], toolCalls: [],
      answer: Array.from({ length: 60 }, (_, i) => `Abschnitt ${i + 1} mit weiteren Informationen zur Auswertung.`).join('\n\n')
    }))
  })
  await page.setViewportSize({ width: 800, height: 560 })
  await page.reload()
  await page.getByRole('button', { name: 'KI', exact: true }).click()
  await expect(page.locator('.ai-header img')).toHaveCount(0)
  const input = page.getByRole('textbox', { name: 'Nachricht', exact: true })
  const chat = page.getByRole('region', { name: 'Chatverlauf' })
  const composer = page.getByRole('region', { name: 'Nachricht verfassen' })
  const gap = () => chat.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight)
  await input.fill('Wie hat sich unser Saldo entwickelt?')
  await input.press('Enter')
  const reset = page.getByRole('button', { name: 'Neuer Chat', exact: true })
  await expect(reset.locator('.ai-nav-art canvas')).toBeVisible()
  await expect.poll(() => chat.evaluate(el => el.scrollTop)).toBeGreaterThan(180)
  await expect(chat.locator('.is-streaming')).toBeVisible()
  await expect.poll(gap).toBeLessThanOrEqual(2)
  await chat.evaluate(el => { el.scrollTop = 0 })
  await expect(chat.locator('.is-streaming')).toHaveCount(0, { timeout: 10000 })
  expect(await chat.evaluate(el => el.scrollTop)).toBe(0)
  await input.fill('Bitte erläutere die Entwicklung weiter.')
  await input.press('Enter')
  await expect(chat.locator('.ai-message--assistant')).toHaveCount(2)
  await expect.poll(gap).toBeLessThanOrEqual(2)
  await expect(chat.locator('.is-streaming')).toHaveCount(0, { timeout: 10000 })
  for (const width of [800, 480, 1350]) {
    await page.setViewportSize({ width, height: 560 })
    await expect.poll(gap).toBeLessThanOrEqual(2)
    const answer = (await chat.locator('.ai-message--assistant').last().boundingBox())!
    const field = (await composer.boundingBox())!
    expect(answer.y + answer.height).toBeLessThanOrEqual(field.y)
    expect(field.y + field.height).toBeLessThanOrEqual(560)
    expect(await page.locator('.app-main').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: info.outputPath(`chat-${width}.png`) })
  }
  await reset.click()
  await expect(chat).toBeHidden()
  await expect(page.locator('.ai-prompt-examples')).toBeVisible()
})

test('adjusts and persists background image visibility', async () => {
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Einstellungen', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Schneeberge', exact: true }).click()
  const visibilitySlider = page.getByRole('slider', { name: 'Bildsichtbarkeit' })
  await expect(visibilitySlider).toBeEnabled()
  await expect(visibilitySlider).toHaveValue('25')
  await visibilitySlider.fill('80')
  await expect(visibilitySlider).toHaveValue('80')
  await expect(page.locator('output[for="background-image-visibility"]')).toHaveText('80 %')

  const visibilityStyles = await page.evaluate(() => ({
    imageOpacity: document.documentElement.style.getPropertyValue('--background-image-opacity'),
    surfaceOpacity: document.documentElement.style.getPropertyValue('--background-surface-opacity')
  }))
  expect(visibilityStyles.imageOpacity).toBe('0.8')
  expect(visibilityStyles.surfaceOpacity).toBe('74.40%')
  await expect.poll(async () => (await page.evaluate(() => window.api.organizations.activeAppearance())).backgroundImageVisibility).toBe(80)
  await page.screenshot({ path: 'test-results/background-visibility-80.png', fullPage: true })

  await page.reload()
  await expect(page.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible({ timeout: 20_000 })
  const closeAfterReload = page.locator('.modal-overlay:visible button[aria-label="Schließen"]').first()
  if (await closeAfterReload.isVisible()) await closeAfterReload.click()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await expect(page.getByRole('slider', { name: 'Bildsichtbarkeit' })).toHaveValue('80')
})

test('creates and lists a backup through the real IPC bridge', async () => {
  const result = await page.evaluate(async () => {
    const created = await window.api.backup.make('e2e')
    const listed = await window.api.backup.list()
    return { created, listed }
  })

  expect(result.created.ok, result.created.error || 'Backup creation failed without an error message').toBe(true)
  expect(path.basename(result.created.filePath)).toMatch(/^database_.+_e2e_[0-9a-f-]{36}\.sqlite$/)
  expect(result.listed.ok).toBe(true)
  expect(result.listed.backups?.some(({ filePath }) => filePath === result.created.filePath)).toBe(true)
})

test('loads split application pages on demand', async () => {

  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await expect(page.locator('.dashboard-plus .dp-card').first()).toBeVisible()
  await expectReadablePageCanvas()

  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Einstellungen', exact: true })).toBeVisible()
  await expectReadablePageCanvas()

  await page.getByLabel('Buchungen', { exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Suche', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await page.getByRole('button', { name: 'Dauerbuchungen', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Dauerbuchungen', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await page.locator('.filter-dropdown__trigger').first().click()
  const filterPanel = page.locator('.filter-dropdown__panel')
  await expect(filterPanel).toBeVisible()
  const filterPanelSurface = await filterPanel.evaluate((panel) => {
    const styles = getComputedStyle(panel)
    return {
      backgroundColor: styles.backgroundColor,
      borderRadius: styles.borderRadius,
      boxShadow: styles.boxShadow
    }
  })
  expect(filterPanelSurface.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  expect(filterPanelSurface.borderRadius).toBe('8px')
  expect(filterPanelSurface.boxShadow).not.toBe('none')
  await filterPanel.getByRole('button', { name: 'Schließen' }).click()
  const recurringSummary = page.locator('.recurring-summary-card').first()
  await expect(recurringSummary).toBeVisible()
  await recurringSummary.hover()
  const recurringHoverSurface = await recurringSummary.evaluate((card) => {
    const styles = getComputedStyle(card)
    return {
      backgroundColor: styles.backgroundColor,
      boxShadow: styles.boxShadow,
      transform: styles.transform
    }
  })
  expect(recurringHoverSurface.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  expect(recurringHoverSurface.boxShadow).toBe('none')
  expect(recurringHoverSurface.transform).toBe('none')

  await page.getByRole('button', { name: 'Bankimport', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Bankimport', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  const bankStatusTabs = page.locator('.bank-status-tabs button')
  await expect(bankStatusTabs).toHaveCount(4)
  const bankStatusTab = bankStatusTabs.first()
  await bankStatusTab.hover()
  const bankTabHoverSurface = await bankStatusTab.evaluate((tab) => {
    const styles = getComputedStyle(tab)
    return {
      backgroundColor: styles.backgroundColor,
      borderRadius: styles.borderRadius,
      transform: styles.transform
    }
  })
  expect(bankTabHoverSurface.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  expect(bankTabHoverSurface.borderRadius).toBe('0px')
  expect(bankTabHoverSurface.transform).toBe('none')

  await page.getByRole('button', { name: 'Verbindlichkeiten', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Verbindlichkeiten', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await expect(page.locator('.invoices-container')).toBeVisible()
  await expect(page.locator('.invoices-container > .card')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/phase4-invoices-light.png', fullPage: true })

  await page.getByRole('button', { name: 'Budgets', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Budgets', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await expect(page.locator('.budget-management-surface')).toBeVisible()
  await expect(page.locator('.budget-management-surface > .card')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/phase4-budgets-light.png', fullPage: true })

  await page.getByRole('button', { name: 'Zweckbindungen', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Zweckbindungen', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await expect(page.locator('.earmark-management-surface')).toBeVisible()
  await expect(page.locator('.earmark-management-surface > .card')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/phase4-earmarks-light.png', fullPage: true })

  await page.getByRole('button', { name: 'Mitglieder', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Mitglieder', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await expect(page.locator('.members-header > .card')).toHaveCount(0)
  await expect(page.locator('.members-header .members-board-card > .card')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/phase4-members-light.png', fullPage: true })

  await page.evaluate(async () => {
    await window.api.advances.create({ recipientName: 'E2E Vorschuss A', issuedAt: '2026-08-29', amount: 125 })
    await window.api.advances.create({ recipientName: 'E2E Vorschuss B', issuedAt: '2026-08-29', amount: 250 })
  })
  await page.getByRole('button', { name: 'Vorschüsse', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Vorschüsse', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await expect(page.locator('.advances-summary-card')).toHaveCount(3)
  await expect(page.locator('.advances-summary-card.card, .advances-list-card.card, .advances-detail-card.card')).toHaveCount(0)
  const advancesSurfaces = await page.locator('.advances-list-card, .advances-person-card').evaluateAll((surfaces) =>
    surfaces.map((surface) => getComputedStyle(surface).backgroundColor)
  )
  expect(advancesSurfaces).toHaveLength(2)
  expect(advancesSurfaces).not.toContain('rgba(0, 0, 0, 0)')
  const advanceRows = page.locator('.advances-recipient-row')
  await expect(advanceRows).toHaveCount(2)
  await expect(advanceRows.first()).toHaveAttribute('aria-pressed', 'true')
  const selectedAdvanceStyle = await advanceRows.first().evaluate((row) => ({
    background: getComputedStyle(row).backgroundColor,
    boxShadow: getComputedStyle(row).boxShadow
  }))
  const unselectedAdvanceBackground = await advanceRows.last().evaluate((row) => getComputedStyle(row).backgroundColor)
  expect(selectedAdvanceStyle.background).not.toBe(unselectedAdvanceBackground)
  expect(selectedAdvanceStyle.boxShadow).not.toBe('none')
  await advanceRows.last().click()
  await expect(advanceRows.last()).toHaveAttribute('aria-pressed', 'true')
  await expect(advanceRows.first()).toHaveAttribute('aria-pressed', 'false')
  await page.screenshot({ path: 'test-results/phase4-advances-light.png', fullPage: true })

  await expect(page.getByRole('button', { name: 'Einreichungen', exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => 'submissions' in window.api)).toBe(false)

  await page.getByRole('button', { name: 'Belege', exact: true }).click()
  await expect(page.locator('.receipts-container').getByRole('heading', { name: 'Belege', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Kartenansicht', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expectReadablePageCanvas()

  await page.getByRole('button', { name: 'Reports', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Report', exact: true })).toBeVisible()
  await expectReadablePageCanvas()
  await page.screenshot({ path: 'test-results/phase4-reports-light.png', fullPage: true })
})

test('selects a single invoice in a compact flyout before opening recognition', async () => {
  await page.getByLabel('Buchungen', { exact: true }).click()

  await page.locator('.invoice-split-fab__new').click()
  const uploadFlyout = page.locator('.invoice-single-upload-flyout')
  await expect(uploadFlyout).toBeVisible()
  await expect(page.locator('.compact-booking-flyout-dismiss--dimmed')).toBeVisible()
  await expectReducedFloatingRadii(uploadFlyout)
  await expect(uploadFlyout).toContainText('Rechnung hier ablegen')
  await expect(page.locator('.local-invoice-scan')).toHaveCount(0)

  await page.locator('.invoice-batch-control__single-input').setInputFiles({
    name: 'einzelrechnung.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    )
  })

  await expect(uploadFlyout).toHaveCount(0)
  await expect(page.locator('.compact-booking-flyout-dismiss--dimmed')).toHaveCount(0)
  const recognitionDialog = page.locator('.local-invoice-scan')
  await expect(recognitionDialog).toBeVisible()
  await expectReducedFloatingRadii(recognitionDialog)
  await expect(recognitionDialog.getByText('einzelrechnung.png', { exact: true })).toBeVisible()
})

test('queues batch invoices in the Submit folder and exposes the review flyout', async () => {
  await page.getByLabel('Buchungen', { exact: true }).click()

  const splitControl = page.locator('.invoice-split-fab')
  await expect(splitControl).toBeVisible()
  await expect(splitControl.locator('button')).toHaveCount(2)
  await splitControl.locator('.invoice-split-fab__batch').click()
  const flyout = page.locator('.invoice-batch-flyout')
  await expect(flyout).toBeVisible()
  await expect(page.locator('.compact-booking-flyout-dismiss--dimmed')).toBeVisible()
  await expectReducedFloatingRadii(flyout)
  await expect(flyout).toContainText('KI-Rechnungsentwürfe')
  await expect(flyout).toContainText('KI-API-Key')

  await page.locator('.invoice-batch-control__batch-input').setInputFiles({
    name: 'batch-test.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n% VereinO batch queue test\n%%EOF')
  })
  await expect(flyout.getByText('batch-test.pdf')).toBeVisible()
  const queue = await page.evaluate(() => window.api.ai.invoiceBatch.list())
  expect(queue.submitDirectory).toMatch(/[\\/]Submit$/)
  expect(queue.rows.some((item) => item.fileName === 'batch-test.pdf')).toBe(true)

  await flyout.getByRole('button', { name: 'batch-test.pdf verwerfen' }).click()
  await expect(flyout.getByText('batch-test.pdf')).toHaveCount(0)
  await expect.poll(async () => page.evaluate(async () => (await window.api.ai.invoiceBatch.list()).rows.length)).toBe(0)

  const duplicatePdf = Buffer.from('%PDF-1.4\n% VereinO saved duplicate test\n%%EOF')
  await page.locator('.invoice-batch-control__batch-input').setInputFiles({
    name: 'duplicate-test.pdf',
    mimeType: 'application/pdf',
    buffer: duplicatePdf
  })
  await expect(flyout.getByText('duplicate-test.pdf')).toBeVisible()

  const savedVoucher = await page.evaluate(async (dataBase64) => {
    const bootstrap = await window.api.app.bootstrap()
    const account = (bootstrap.paymentAccounts as any[])[0]
    if (!account) throw new Error('Duplicate test needs a payment account')
    return window.api.vouchers.create({
      date: '2026-07-01',
      type: 'OUT',
      sphere: 'IDEELL',
      description: 'Bereits gespeicherte Rechnung',
      grossAmount: 10,
      vatRate: 0,
      paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK',
      paymentAccountId: account.id,
      files: [{ name: 'saved-duplicate.pdf', mime: 'application/pdf', dataBase64 }]
    })
  }, duplicatePdf.toString('base64'))

  await page.evaluate(() => window.api.ai.invoiceBatch.list())
  const duplicateItem = flyout.locator('.invoice-batch-item--duplicate')
  await expect(duplicateItem).toContainText('duplicate-test.pdf')
  await expect(duplicateItem).toContainText(savedVoucher.voucherNo)
  await expect(page.getByRole('alert').filter({ hasText: 'als Duplikat angehalten' })).toContainText('als Duplikat angehalten')
  const duplicateQueue = await page.evaluate(() => window.api.ai.invoiceBatch.list())
  expect(duplicateQueue.rows[0]?.isDuplicate).toBe(true)
  expect(duplicateQueue.rows[0]?.duplicateVoucherId).toBe(savedVoucher.id)

  await page.locator('.invoice-batch-control__batch-input').setInputFiles({
    name: 'duplicate-test.pdf',
    mimeType: 'application/pdf',
    buffer: duplicatePdf
  })
  await expect.poll(async () => page.evaluate(async () => (await window.api.ai.invoiceBatch.list()).rows.length)).toBe(1)
  await expect(flyout.getByText(/duplicate-test \(2\)\.pdf/)).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'bereits im Batch' })).toBeVisible()

  await duplicateItem.getByRole('button', { name: 'duplicate-test.pdf trotzdem mit KI auslesen' }).click()
  await expect(flyout.locator('.invoice-batch-item--duplicate')).toHaveCount(0)
  await flyout.getByRole('button', { name: 'duplicate-test.pdf verwerfen' }).click()
  await expect.poll(async () => page.evaluate(async () => (await window.api.ai.invoiceBatch.list()).rows.length)).toBe(0)
})

test('presents the optimized booking workflow', async () => {
  await chooseBookingEntryPresentation('Dialog')
  await page.getByLabel('Buchungen', { exact: true }).click()
  const totalCards = page.locator('.filter-totals-stat')
  await expect(totalCards).toHaveCount(4)
  const totalCardBackgrounds = await totalCards.evaluateAll((cards) =>
    cards.map((card) => getComputedStyle(card).backgroundColor)
  )
  expect(totalCardBackgrounds).toHaveLength(4)
  expect(totalCardBackgrounds).not.toContain('rgba(0, 0, 0, 0)')
  const totalsStrip = page.locator('.journal-view .filter-totals-stats')
  const totalsStripStyle = await totalsStrip.evaluate((strip) => {
    const income = strip.querySelector('.filter-totals-stat--in')
    const divider = strip.querySelector('.filter-totals-divider')
    const dividerMark = divider?.querySelector('span')
    const diff = strip.querySelector('.filter-totals-stat--diff')
    return {
      stripLeftBorder: getComputedStyle(strip).borderInlineStartWidth,
      stripRightBorder: getComputedStyle(strip).borderInlineEndWidth,
      incomeLeftBorder: income ? getComputedStyle(income).borderInlineStartWidth : '0px',
      diffRightBorder: diff ? getComputedStyle(diff).borderInlineEndWidth : '0px',
      dividerWidth: divider ? getComputedStyle(divider).flexBasis : '0px',
      dividerMarkRadius: dividerMark ? getComputedStyle(dividerMark).borderRadius : '0px'
    }
  })
  expect(parseFloat(totalsStripStyle.stripLeftBorder)).toBeGreaterThan(0)
  expect(parseFloat(totalsStripStyle.stripRightBorder)).toBeGreaterThan(0)
  expect(totalsStripStyle.incomeLeftBorder).toBe('3px')
  expect(totalsStripStyle.diffRightBorder).toBe('3px')
  expect(totalsStripStyle.dividerWidth).toBe('34px')
  expect(totalsStripStyle.dividerMarkRadius).toBe('4px')
  const incomeCard = page.locator('.filter-totals-stat--in').first()
  await incomeCard.hover()
  const incomeHoverSurface = await incomeCard.evaluate((card) => {
    const styles = getComputedStyle(card)
    return {
      backgroundColor: styles.backgroundColor,
      boxShadow: styles.boxShadow,
      transform: styles.transform
    }
  })
  expect(incomeHoverSurface.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  expect(incomeHoverSurface.boxShadow).toBe('none')
  expect(incomeHoverSurface.transform).toBe('none')
  await page.screenshot({ path: 'test-results/journal-surface-hierarchy.png', fullPage: true })
  await page.locator('.fab-buchung').click()

  const dialog = page.locator('.quick-add-modal')
  await expect(dialog).toBeVisible()
  await expectReducedFloatingRadii(dialog)
  await dialog.getByRole('button', { name: 'Einnahme', exact: true }).click()
  const bookingFieldContrast = await dialog.locator('#quick-add-date').evaluate((field) => ({
    field: getComputedStyle(field).backgroundColor,
    modal: getComputedStyle(field.closest('.modal') as HTMLElement).backgroundColor,
    border: getComputedStyle(field).borderColor
  }))
  expect(bookingFieldContrast.field).not.toBe(bookingFieldContrast.modal)
  expect(bookingFieldContrast.border).not.toBe('rgba(0, 0, 0, 0)')
  await expect(dialog.getByRole('button', { name: 'Einnahme', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Ausgabe', exact: true })).toBeVisible()
  await expect(dialog.getByPlaceholder(/Was wurde gebucht/i)).toBeVisible()
  await expect(dialog.getByText('Zuordnungen', { exact: true })).toBeVisible()
  await dialog.getByTitle('Geschäftspartner anlegen').click()
  const partyEditor = page.locator('.party-editor-modal')
  await expect(partyEditor).toBeVisible()
  await expect(partyEditor.locator('.party-editor-extra')).toHaveCount(3)
  await expect(partyEditor.locator('.party-editor-extra[open]')).toHaveCount(0)
  await expect(partyEditor.getByRole('heading', { name: 'Stammdaten', exact: true })).toBeVisible()
  await expect(partyEditor.locator('summary').filter({ hasText: 'Kontakt & Anschrift' })).toBeVisible()
  await expect(partyEditor.locator('summary').filter({ hasText: 'Zahlung & Steuer' })).toBeVisible()
  const partyFieldContrast = await partyEditor.locator('input').first().evaluate((field) => ({
    field: getComputedStyle(field).backgroundColor,
    modal: getComputedStyle(field.closest('.modal') as HTMLElement).backgroundColor
  }))
  expect(partyFieldContrast.field).not.toBe(partyFieldContrast.modal)
  await partyEditor.evaluate(async (modal) => {
    await Promise.all(modal.getAnimations({ subtree: true }).map((animation) => animation.finished))
  })
  await page.screenshot({ path: 'test-results/party-editor-structured.png', fullPage: true })
  await partyEditor.getByRole('button', { name: 'Schließen' }).click()
  await expect(partyEditor).toHaveCount(0)
  const attachmentCard = dialog.locator('.attachment-card')
  const attachmentActions = attachmentCard.locator('.attachment-actions--header')
  await expect.poll(() => attachmentActions.evaluate((element) => getComputedStyle(element).opacity)).toBe('0')
  await attachmentCard.hover()
  await page.screenshot({ path: 'test-results/booking-editor-hover.png', animations: 'disabled' })
  await expect.poll(() => attachmentActions.evaluate((element) => getComputedStyle(element).opacity)).toBe('1')
  await expect(attachmentActions.getByRole('button', { name: 'Dateien hinzufügen' })).toBeVisible()
  const detailSummaries = dialog.locator('.booking-details summary')
  await expect(detailSummaries.filter({ hasText: /^Tags/ })).toBeVisible()
  await expect(detailSummaries.filter({ hasText: /^Kommentar/ })).toBeVisible()

  expect(await dialog.locator('input[type="date"]').evaluate(
    (input) => getComputedStyle(input).appearance
  )).toBe('none')
  await expect(dialog.getByRole('button', { name: 'Kalender zur Datumsauswahl öffnen' })).toBeVisible()
  const calendarIcon = dialog.locator('.booking-date-icon')
  await expect(calendarIcon).toBeVisible()
  expect(await calendarIcon.evaluate((icon) => getComputedStyle(icon).color)).not.toBe('rgb(0, 0, 0)')

  const sphereInfo = dialog.getByRole('button', { name: 'Erklärung zu den steuerlichen Bereichen' })
  await sphereInfo.focus()
  const sphereTooltip = page.getByRole('tooltip').filter({ hasText: 'Steuerliche Bereiche' })
  await expect(sphereTooltip).toContainText('Ideeller Bereich')
  await expect(sphereTooltip).toContainText('Zweckbetrieb')
  await expect(sphereTooltip).toContainText('Vermögensverwaltung')
  await expect(sphereTooltip).toContainText('Wirtschaftlicher Geschäftsbetrieb')
  await page.screenshot({ path: 'test-results/quick-add-sphere-tooltip.png', fullPage: true })

  const tagDetails = dialog.locator('.booking-details').first()
  await tagDetails.locator('summary').click()
  await dialog.getByRole('button', { name: 'Tag suchen oder anlegen' }).click()
  await dialog.getByRole('textbox', { name: 'Neuen Tag hinzufügen' }).fill('Testtag')
  await dialog.getByRole('textbox', { name: 'Neuen Tag hinzufügen' }).press('Enter')
  await expect(tagDetails.locator('.booking-tag-summary')).toBeHidden()
  await tagDetails.locator('summary').click()
  await expect(tagDetails.locator('.booking-tag-count')).toHaveText('1')
  await expect(tagDetails.locator('.booking-tag-summary__badge')).toHaveText('Testtag')
  await expect(dialog.locator('.booking-overview-tag')).toHaveText('Testtag')
  expect(await dialog.locator('.booking-overview-tag').evaluate(el => getComputedStyle(el).backgroundColor)).toBe(await tagDetails.locator('.booking-tag-summary__badge').evaluate(el => getComputedStyle(el).backgroundColor))
  expect(await dialog.locator('.party-selector__add').evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20)


  const commentDetails = dialog.locator('.booking-details').filter({ hasText: 'Kommentar' })
  await commentDetails.locator('summary').click()
  await commentDetails.getByRole('textbox', { name: 'Kommentar zur Buchung' }).fill(
    'Rechnung: 2026_Sep Rechnungsteller nicht eindeutig; Supplier aus Kopfzeile abgeleitet. Betrag aus teilweise unklarer Layout-Extraktion als 200 EUR interpretiert.'
  )
  await commentDetails.evaluate((details) => { (details as HTMLDetailsElement).open = false })
  const commentBounds = await commentDetails.evaluate((details) => {
    const preview = details.querySelector('.booking-comment-preview')
    const attachment = details.closest('.booking-secondary-grid')?.querySelector('.attachment-card')
    if (!preview || !attachment) throw new Error('Comment preview layout is incomplete')
    return {
      previewRight: preview.getBoundingClientRect().right,
      detailsRight: details.getBoundingClientRect().right,
      detailsBottom: details.getBoundingClientRect().bottom,
      attachmentLeft: attachment.getBoundingClientRect().left,
      attachmentTop: attachment.getBoundingClientRect().top
    }
  })
  expect(commentBounds.previewRight).toBeLessThanOrEqual(commentBounds.detailsRight + 1)
  const cardsAreSideBySide = commentBounds.attachmentLeft >= commentBounds.detailsRight - 1
  const attachmentIsBelow = commentBounds.attachmentTop >= commentBounds.detailsBottom - 1
  expect(cardsAreSideBySide || attachmentIsBelow).toBe(true)

  const amountInput = dialog.locator('.amount-input, .input-transfer').first()
  await expect(amountInput).toHaveValue('')
  await expect(amountInput).toHaveClass(/amount-input|input-transfer/)
  expect(await amountInput.evaluate((input) => getComputedStyle(input).appearance)).toBe('textfield')
  const fieldLayers = await dialog.evaluate((modal) => {
    const card = modal.querySelector('.form-card')
    const input = modal.querySelector<HTMLInputElement>('.form-card .input')
    if (!card || !input) throw new Error('Booking card or field missing')
    return {
      card: getComputedStyle(card).backgroundColor,
      input: getComputedStyle(input).backgroundColor
    }
  })
  expect(fieldLayers.input).not.toBe(fieldLayers.card)
  await amountInput.fill('20')
  await amountInput.evaluate((element) => {
    const input = element as HTMLInputElement & { selectCalled?: boolean }
    const select = input.select.bind(input)
    input.select = () => {
      input.selectCalled = true
      select()
    }
  })
  await amountInput.click()
  expect(await amountInput.evaluate((element) => Boolean((element as HTMLInputElement & { selectCalled?: boolean }).selectCalled))).toBe(true)

  await page.screenshot({ path: 'test-results/quick-add-workflow.png', fullPage: true })
  await page.setViewportSize({ width: 900, height: 720 })
  await expect(dialog.getByRole('button', { name: 'Umbuchung', exact: true })).toBeVisible()
  const hasHorizontalOverflow = await dialog.evaluate(
    (element) => element.scrollWidth > element.clientWidth
  )
  expect(hasHorizontalOverflow).toBe(false)
  await page.screenshot({ path: 'test-results/quick-add-workflow-narrow.png', fullPage: true })
  const transferButton = dialog.getByRole('button', { name: 'Umbuchung', exact: true })
  await transferButton.click()
  await expect(transferButton).toHaveAttribute('aria-pressed', 'true')
  const transferFrom = dialog.getByRole('button', { name: 'Transfer von Konto' })
  const transferTo = dialog.getByRole('button', { name: 'Transfer nach Konto' })
  await expect(transferFrom).toBeVisible()
  await expect(transferTo).toBeVisible()
  const transferLayout = await dialog.locator('.booking-transfer-row').evaluate((row) => {
    const from = row.querySelector('#quick-add-transfer-from')?.getBoundingClientRect()
    const arrow = row.querySelector('.booking-transfer-arrow')?.getBoundingClientRect()
    const to = row.querySelector('#quick-add-transfer-to')?.getBoundingClientRect()
    if (!from || !arrow || !to) throw new Error('Transfer row is incomplete')
    return { from, arrow, to }
  })
  expect(Math.abs(transferLayout.from.top - transferLayout.to.top)).toBeLessThanOrEqual(1)
  expect(transferLayout.from.right).toBeLessThanOrEqual(transferLayout.arrow.left + 1)
  expect(transferLayout.arrow.right).toBeLessThanOrEqual(transferLayout.to.left + 1)
  const transferToLabel = (await transferTo.locator('.select-dropdown__value').innerText()).trim()
  await transferFrom.click()
  await expect(page.getByRole('option', { name: transferToLabel, exact: true })).toBeDisabled()
  await transferFrom.click()
  const transferFromLabel = (await transferFrom.locator('.select-dropdown__value').innerText()).trim()
  await transferTo.click()
  await expect(page.getByRole('option', { name: transferFromLabel, exact: true })).toBeDisabled()
  await transferTo.click()
  await page.screenshot({ path: 'test-results/quick-add-transfer.png', fullPage: true })
  await expect(dialog.getByRole('button', { name: 'Sphäre der Buchung' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Schließen', exact: true }).click()
})

test('routes new bookings through the configured dialog, flyout, and detached window', async () => {
  await chooseBookingEntryPresentation('Dialog')

  await page.getByLabel('Buchungen', { exact: true }).click()
  await page.locator('.fab-buchung').click()
  const dialog = page.locator('.quick-add-modal')
  await expect(dialog).toBeVisible()
  await expect(page.locator('.compact-booking-flyout')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Schließen', exact: true }).click()

  await chooseBookingEntryPresentation('Kompakt-Flyout')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ui.bookingEntryPresentation'))).toBe('flyout')
  await page.getByLabel('Buchungen', { exact: true }).click()
  await page.locator('.fab-buchung').click()
  const flyout = page.locator('.compact-booking-flyout')
  await expect(flyout).toBeVisible()
  await expectReducedFloatingRadii(flyout)
  await flyout.getByRole('button', { name: 'Einnahme', exact: true }).click()
  const flyoutFieldContrast = await flyout.getByPlaceholder('Was wurde gebucht?').evaluate((field) => ({
    field: getComputedStyle(field).backgroundColor,
    flyout: getComputedStyle(field.closest('.compact-booking-flyout') as HTMLElement).backgroundColor,
    border: getComputedStyle(field).borderColor
  }))
  expect(flyoutFieldContrast.field).not.toBe(flyoutFieldContrast.flyout)
  expect(flyoutFieldContrast.border).not.toBe('rgba(0, 0, 0, 0)')
  await expect(page.locator('.quick-add-modal')).toHaveCount(0)
  const expandButton = flyout.getByRole('button', { name: 'Vollständigen Buchungsdialog öffnen' })
  const expandBounds = await expandButton.boundingBox()
  expect(expandBounds).not.toBeNull()
  await page.mouse.click(expandBounds!.x + expandBounds!.width / 2, expandBounds!.y + expandBounds!.height / 2)
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Schließen', exact: true }).click()

  await page.locator('.fab-buchung').click()
  await expect(flyout).toBeVisible()
  const closeButton = flyout.getByRole('button', { name: 'Buchungsflyout schließen' })
  const closeBounds = await closeButton.boundingBox()
  expect(closeBounds).not.toBeNull()
  await page.mouse.click(closeBounds!.x + closeBounds!.width / 2, closeBounds!.y + closeBounds!.height / 2)
  await expect(flyout).toHaveCount(0)

  await chooseBookingEntryPresentation('Eigenes Fenster')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ui.bookingEntryPresentation'))).toBe('detached')
  await page.getByLabel('Buchungen', { exact: true }).click()
  const detachedWindowPromise = electronApp.waitForEvent('window')
  await page.locator('.fab-buchung').click()
  const detachedPage = await detachedWindowPromise
  await detachedPage.waitForLoadState('domcontentloaded')
  const detachedDialog = detachedPage.locator('.detached-quick-add-modal')
  await expect(detachedDialog).toBeVisible()
  await expect(page.locator('.quick-add-modal')).toHaveCount(0)
  await expect(page.locator('.compact-booking-flyout')).toHaveCount(0)

  const detachedWindowClosed = detachedPage.waitForEvent('close')
  await detachedDialog.getByRole('button', { name: 'Schließen' }).evaluate((button: HTMLElement) => button.click()).catch(() => undefined)
  await detachedWindowClosed
})

test('parks a compact booking flyout in a tab and restores all entered content', async () => {
  await chooseBookingEntryPresentation('Kompakt-Flyout')
  const bookingTabsSwitch = page.locator('#toggle-booking-draft-tabs')
  await expect(bookingTabsSwitch).not.toBeChecked()
  await bookingTabsSwitch.check()
  await expect(bookingTabsSwitch).toBeChecked()

  await page.getByRole('group', { name: 'Buchungsansicht', exact: true }).getByRole('button', { name: 'Buchungen (klassisch)', exact: true }).click()
  await page.getByLabel('Buchungen', { exact: true }).click()
  const bar = page.locator('.journal-table-card .pagination-bar')
  const barHeight = (await bar.boundingBox())!.height
  await page.locator('.fab-buchung').click()

  const flyout = page.locator('.compact-booking-flyout')
  await expect(flyout).toBeVisible()
  const draftTabs = page.getByLabel('Offene Buchungstabs')
  const flyoutTabSwitcher = flyout.getByRole('button', { name: 'Buchungsreiter wechseln' })
  await expect(flyoutTabSwitcher).toHaveCount(0)
  await expect(draftTabs).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(flyout).toHaveCount(0)
  await expect(draftTabs).toHaveCount(0)
  await page.locator('.fab-buchung').click()
  await flyout.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await expect(flyoutTabSwitcher).toHaveText('#1')
  await flyout.getByPlaceholder('Was wurde gebucht?').fill('Geparkter Reiter-Test')
  await flyout.getByRole('textbox', { name: 'Brutto-Betrag' }).fill('47.50')
  await page.locator('body').dispatchEvent('mousedown')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await flyout.getByRole('button', { name: '+ Kommentar', exact: true }).click()
  await flyout.getByRole('textbox', { name: 'Kommentar zur Buchung' }).fill('Dieser optionale Inhalt bleibt erhalten.')

  const draftTab = draftTabs.locator('.booking-draft-tab').filter({ hasText: 'Geparkter Reiter-Test' })
  await expect(draftTab).toBeVisible()
  expect((await bar.boundingBox())!.height).toBe(barHeight)
  await expect(draftTab).toHaveClass(/booking-draft-tab--active/)
  await page.screenshot({ path: 'test-results/compact-booking-flyout-tabs.png', fullPage: true })

  await expect(flyoutTabSwitcher).toBeVisible()
  await flyout.getByRole('button', { name: 'Neuen Buchungsreiter öffnen' }).click()
  const allDraftTabs = draftTabs.locator('.booking-draft-tab')
  await expect(allDraftTabs).toHaveCount(1)
  await expect(flyoutTabSwitcher).toHaveText('Neue Buchung')
  await expect(draftTab).not.toHaveClass(/booking-draft-tab--active/)
  await expect(flyout.locator('.booking-type-fields')).toHaveAttribute('inert', '')
  await flyout.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await expect(allDraftTabs).toHaveCount(2)
  const secondDraftTab = allDraftTabs.nth(1)
  await expect(secondDraftTab).toHaveClass(/booking-draft-tab--active/)
  await expect(flyout.getByPlaceholder('Was wurde gebucht?')).toHaveValue('')
  await expect(flyout.getByRole('textbox', { name: 'Brutto-Betrag' })).toHaveValue('')

  await flyoutTabSwitcher.click()
  await page.getByRole('option', { name: /Geparkter Reiter-Test/ }).click()
  await expect(draftTab).toHaveClass(/booking-draft-tab--active/)
  await expect(secondDraftTab).not.toHaveClass(/booking-draft-tab--active/)
  await expect(flyout.getByPlaceholder('Was wurde gebucht?')).toHaveValue('Geparkter Reiter-Test')
  await expect(flyout.getByRole('textbox', { name: 'Brutto-Betrag' })).toHaveValue('47,5')
  await expect(flyout.getByRole('textbox', { name: 'Kommentar zur Buchung' })).toHaveValue(
    'Dieser optionale Inhalt bleibt erhalten.'
  )

  await flyout.getByRole('button', { name: 'Buchungsflyout parken' }).click()
  await expect(flyout).toHaveCount(0)
  await expect(draftTab).not.toHaveClass(/booking-draft-tab--active/)

  await draftTab.locator('.booking-draft-tab__open').click()
  await expect(flyout).toBeVisible()
  await expect(flyout.getByPlaceholder('Was wurde gebucht?')).toHaveValue('Geparkter Reiter-Test')
  await expect(flyout.getByRole('textbox', { name: 'Brutto-Betrag' })).toHaveValue('47,5')
  await expect(flyout.getByRole('textbox', { name: 'Kommentar zur Buchung' })).toHaveValue(
    'Dieser optionale Inhalt bleibt erhalten.'
  )
  await expect(draftTab).toHaveClass(/booking-draft-tab--active/)
})

test('closes compact entry without draft tabs and starts a fresh booking from the FAB', async () => {
  await chooseBookingEntryPresentation('Kompakt-Flyout')
  await expect(page.locator('#toggle-booking-draft-tabs')).not.toBeChecked()

  await page.getByLabel('Buchungen', { exact: true }).click()
  const bookingFab = page.locator('.fab-buchung')
  const flyout = page.locator('.compact-booking-flyout')

  await bookingFab.click()
  await expect(flyout).toBeVisible()
  await flyout.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await flyout.getByPlaceholder('Was wurde gebucht?').fill('Temporärer Toggle-Test')

  await flyout.getByRole('button', { name: 'Buchungsflyout schließen', exact: true }).click()
  await expect(flyout).toHaveCount(0)
  await expect(page.getByLabel('Offene Buchungstabs')).toHaveCount(0)

  await bookingFab.click()
  await expect(flyout).toBeVisible()
  await flyout.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await expect(flyout.getByPlaceholder('Was wurde gebucht?')).toHaveValue('')
})

test('saves a compact booking exactly once and keeps optional fields progressive', async () => {
  await chooseBookingEntryPresentation('Kompakt-Flyout')
  await page.getByLabel('Buchungen', { exact: true }).click()
  await page.locator('.fab-buchung').click()

  const flyout = page.locator('.compact-booking-flyout')
  await expect(flyout).toBeVisible()
  await flyout.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await expect(flyout.getByRole('button', { name: '+ Tag', exact: true })).toBeVisible()
  await expect(flyout.getByRole('button', { name: '+ Kommentar', exact: true })).toBeVisible()
  await expect(flyout.getByRole('button', { name: '+ Anhang', exact: true })).toBeVisible()
  await expect(flyout.getByRole('textbox', { name: 'Kommentar zur Buchung' })).toHaveCount(0)

  await flyout.getByRole('button', { name: 'Buchungskonto wählen' }).click()
  await page.getByRole('option').first().click()
  await page.locator('body').dispatchEvent('mousedown')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await flyout.getByLabel('Datum der Buchung').fill('2026-09-09')
  await flyout.getByRole('textbox', { name: 'Brutto-Betrag' }).fill('23.45')
  await flyout.getByPlaceholder('Was wurde gebucht?').fill('Kompakt gespeichert')
  await page.locator('body').dispatchEvent('mousedown')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await flyout.getByRole('button', { name: '+ Kommentar', exact: true }).click()
  await flyout.getByRole('textbox', { name: 'Kommentar zur Buchung' }).fill('Optionaler Kommentar')

  await flyout.getByRole('button', { name: 'Buchung speichern', exact: true }).dblclick()
  await expect(flyout).toHaveCount(0)
  await expect.poll(async () => page.evaluate(async () => {
    const result = await window.api.vouchers.recent({ limit: 50 })
    return result.rows.filter((row) => row.description === 'Kompakt gespeichert').length
  })).toBe(1)
})

test('parks the compact draft while an existing booking is edited and restores it afterwards', async () => {
  await chooseBookingEntryPresentation('Kompakt-Flyout')
  await page.locator('#toggle-booking-draft-tabs').check()
  await page.locator('#toggle-voucher-delete-mode').check()

  await page.evaluate(async () => {
    const bootstrap = await window.api.app.bootstrap()
    const account = (bootstrap.paymentAccounts as any[])[0]
    if (!account) throw new Error('Booking editor test needs a payment account')
    await window.api.vouchers.create({
      date: '2026-07-13',
      type: 'IN',
      sphere: 'IDEELL',
      description: 'Bestehende Buchung für Editorwechsel',
      grossAmount: 12,
      vatRate: 0,
      paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK',
      paymentAccountId: account.id
    })
  })

  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await page.getByLabel('Buchungen', { exact: true }).click()
  await expect(page.getByText('Bestehende Buchung für Editorwechsel', { exact: true })).toBeVisible()

  await page.locator('.fab-buchung').click()
  const flyout = page.locator('.compact-booking-flyout')
  await flyout.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await flyout.getByPlaceholder('Was wurde gebucht?').fill('Entwurf bleibt im Reiter')
  const draftTab = page.getByLabel('Offene Buchungstabs').locator('.booking-draft-tab').filter({ hasText: 'Entwurf bleibt im Reiter' })
  await expect(draftTab).toHaveClass(/booking-draft-tab--active/)

  // The taller flyout may cover the row's edit button. Clicking outside parks it.
  await page.locator('.app-main').click({ position: { x: 8, y: 8 } })
  await expect(flyout).toHaveCount(0)
  const savedRow = page.locator('tr').filter({ hasText: 'Bestehende Buchung für Editorwechsel' })
  await savedRow.getByTitle('Bearbeiten').click()
  const editModal = page.locator('.journal-edit-modal')
  await expect(editModal).toBeVisible()
  await expect(flyout).toHaveCount(0)
  await expect(draftTab).not.toHaveClass(/booking-draft-tab--active/)

  await editModal.getByTitle('Schließen (ESC)').click()
  await expect(editModal).toHaveCount(0)
  await draftTab.locator('.booking-draft-tab__open').click()
  await expect(flyout).toBeVisible()
  await expect(flyout.getByPlaceholder('Was wurde gebucht?')).toHaveValue('Entwurf bleibt im Reiter')
  await expect(draftTab).toHaveClass(/booking-draft-tab--active/)
})

test('keeps expanded tags and comments separated in the detached booking window', async () => {
  await chooseBookingEntryPresentation('Dialog')
  await page.setViewportSize({ width: 1200, height: 780 })
  await page.getByLabel('Buchungen', { exact: true }).click()
  await page.locator('.fab-buchung').click()

  const dialog = page.locator('.quick-add-modal')
  await expect(dialog).toBeVisible()
  const detachedWindowPromise = electronApp.waitForEvent('window')
  await dialog.getByRole('button', { name: 'In eigenes Fenster abdocken' }).click()
  const detachedPage = await detachedWindowPromise
  await detachedPage.waitForLoadState('domcontentloaded')

  await electronApp.evaluate(({ BrowserWindow }) => {
    const detachedWindow = BrowserWindow.getAllWindows().find(
      (candidate) => Boolean((candidate as typeof candidate & { __isDetachedQuickAddWindow?: boolean }).__isDetachedQuickAddWindow)
    )
    detachedWindow?.setSize(900, 720)
  })

  await detachedPage.setViewportSize({ width: 900, height: 720 })
  const detachedDialog = detachedPage.locator('.detached-quick-add-modal')
  await expect(detachedDialog).toBeVisible()
  await detachedDialog.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await detachedDialog.locator('.booking-details').nth(0).locator('summary').click()
  await detachedDialog.locator('.booking-details').nth(1).locator('summary').click()

  const layout = await detachedDialog.evaluate((modal) => {
    const rect = (selector: string) => {
      const element = modal.querySelector(selector)
      if (!element) throw new Error(`Missing ${selector}`)
      const bounds = element.getBoundingClientRect()
      return { top: bounds.top, bottom: bounds.bottom }
    }
    const detailRects = Array.from(modal.querySelectorAll('.booking-details')).map((element) => {
      const bounds = element.getBoundingClientRect()
      return { top: bounds.top, bottom: bounds.bottom }
    })
    return {
      description: rect('.booking-description-card'),
      assignments: rect('.booking-assignments-card'),
      secondary: rect('.booking-secondary-grid'),
      optional: rect('.booking-optional-card'),
      attachments: rect('.attachment-card'),
      details: detailRects,
      horizontalOverflow: modal.scrollWidth > modal.clientWidth
    }
  })

  expect(layout.description.bottom).toBeLessThanOrEqual(layout.assignments.top + 1)
  expect(layout.assignments.bottom).toBeLessThanOrEqual(layout.secondary.top + 1)
  expect(layout.optional.bottom).toBeLessThanOrEqual(layout.attachments.top + 1)
  expect(layout.details[0].bottom).toBeLessThanOrEqual(layout.details[1].top + 1)
  expect(layout.horizontalOverflow).toBe(false)
  await detachedPage.screenshot({ path: 'test-results/quick-add-detached-details.png', fullPage: true })

  const detachedWindowClosed = detachedPage.waitForEvent('close')
  await detachedDialog.getByRole('button', { name: 'Schließen' }).evaluate((button: HTMLElement) => button.click()).catch(() => undefined)
  await detachedWindowClosed
})

test('distributes untouched budget amounts evenly and preserves manual values', async () => {
  await chooseBookingEntryPresentation('Dialog')
  await page.evaluate(async () => {
    for (const name of ['E2E Budget A', 'E2E Budget B', 'E2E Budget C', 'E2E Budget D']) {
      await window.api.budgets.upsert({
        year: 2026,
        sphere: 'IDEELL',
        amountPlanned: 1000,
        name
      })
    }
  })

  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await page.getByLabel('Buchungen', { exact: true }).click()
  await page.locator('.fab-buchung').click()

  const dialog = page.locator('.quick-add-modal')
  await dialog.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await dialog.locator('.amount-input, .input-transfer').first().fill('100')
  const addBudget = dialog.getByTitle('Weiteres Budget hinzufügen')
  await addBudget.click()
  await addBudget.click()

  const budgetAmounts = dialog.locator('input[title="Betrag für dieses Budget"]')
  await expect(budgetAmounts).toHaveCount(2)
  await expect(budgetAmounts.nth(0)).toHaveValue('50')
  await expect(budgetAmounts.nth(1)).toHaveValue('50')

  await addBudget.click()
  await expect(budgetAmounts).toHaveCount(3)
  await expect(budgetAmounts.nth(0)).toHaveValue('33,34')
  await expect(budgetAmounts.nth(1)).toHaveValue('33,33')
  await expect(budgetAmounts.nth(2)).toHaveValue('33,33')
  await expect(dialog.getByText(/automatisch gleichmäßig verteilt/i)).toBeVisible()
  await page.screenshot({ path: 'test-results/quick-add-budget-distribution.png', fullPage: true })

  await budgetAmounts.nth(0).fill('40')
  await addBudget.click()
  await expect(budgetAmounts).toHaveCount(4)
  await expect(budgetAmounts.nth(0)).toHaveValue('40')
  await expect(budgetAmounts.nth(1)).toHaveValue('33,33')
  await expect(budgetAmounts.nth(2)).toHaveValue('33,33')
  await expect(budgetAmounts.nth(3)).toHaveValue('0')

  await dialog.getByRole('button', { name: 'Schließen', exact: true }).click()
})


test('Buchungen Plus filters, inspects and keeps the original journal available', async () => {
  await page.clock.setFixedTime(new Date('2026-09-07T12:00:00'))
  // The App initializes the retained calendar month on startup.
  await page.reload()
  await chooseBookingEntryPresentation('Dialog')
  await page.locator('#toggle-voucher-delete-mode').check()
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.evaluate(async () => {
    const bootstrap = await window.api.app.bootstrap()
    const account = bootstrap.paymentAccounts[0]
    await window.api.paymentAccounts.upsert({ id: account.id, name: 'Volksbank', kind: 'BANK', color: '#2d9c6f', isActive: true })
    const budget = await window.api.budgets.upsert({ year: 2026, sphere: 'IDEELL', name: 'Sommerprogramm', amountPlanned: 1000, color: '#26836c' })
    const earmark = await window.api.bindings.upsert({ code: 'FERIEN', name: 'Ferienfreizeit', budget: 1000, color: '#6951a0' })
    for (let index = 0; index < 23; index++) {
      await window.api.vouchers.create({ date: index === 0 ? '2026-08-18' : '2026-09-13', type: index === 1 ? 'IN' : 'OUT', sphere: 'IDEELL', budgets: index === 0 ? [{ budgetId: budget.id, amount: 75 }] : undefined, earmarks: index === 0 ? [{ earmarkId: earmark.id, amount: 75 }] : undefined, description: index === 0 ? 'Ausflug Sommerferien' : `Material Ferienprogramm ${index}`, counterparty: 'Jugendherberge', grossAmount: 75, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id, files: [{ name: 'beleg.txt', mime: 'text/plain', dataBase64: btoa('Beleg') }] })
    }
  })
  await chooseBookingView('Buchungen Plus')
  const plus = page.locator('.bookings-plus')
  await plus.getByRole('button', { name: 'Neue Buchung', exact: true }).click()
  await expect(page.locator('.quick-add-modal')).toBeVisible()
  await page.locator('.quick-add-modal').getByRole('button', { name: 'Schließen', exact: true }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(20)
  const expenseSummary = plus.getByRole('button', { name: 'Letzte 10 Ausgaben', exact: true })
  const summaryWidth = (await expenseSummary.boundingBox())!.width
  await expenseSummary.click()
  const expensePopover = page.getByRole('dialog', { name: 'Letzte 10 Ausgaben', exact: true })
  await expect(expensePopover.locator('.bp-recent-row')).toHaveCount(10)
  expect((await expenseSummary.boundingBox())!.width).toBe(summaryWidth)
  expect((await expensePopover.boundingBox())!.width).toBeGreaterThan(summaryWidth)
  await expensePopover.locator('.bp-recent-row').first().dblclick()
  await expect(expensePopover).toHaveCount(0)
  await expect(plus.locator('.bp-inspector')).toContainText('Material Ferienprogramm')
  await plus.getByRole('button', { name: 'Letzte 10 Einnahmen', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Letzte 10 Einnahmen', exact: true }).locator('.bp-recent-row')).toHaveCount(1)
  await page.keyboard.press('Escape')
  const paymentBadge = plus.locator('.bp-row-payment .bp-payment-badge').first()
  await expect(paymentBadge).toHaveText('Volksbank')
  const paymentLayout = await paymentBadge.evaluate(el => ({ height: el.getBoundingClientRect().height, textWidth: el.querySelector('span:last-child')!.scrollWidth, availableWidth: el.querySelector('span:last-child')!.clientWidth }))
  expect(paymentLayout.height).toBeLessThan(30)
  expect(paymentLayout.textWidth).toBeLessThanOrEqual(paymentLayout.availableWidth)
  await plus.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Gesamter Verlauf', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.bp-days button[title]').filter({ hasText: /^13$/ })).toHaveCount(1)
  await page.keyboard.press('Escape')
  await plus.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
  await page.getByRole('group', { name: 'Art', exact: true }).getByRole('button', { name: 'Einnahme', exact: true }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(1)
  await page.getByRole('group', { name: 'Art', exact: true }).getByRole('button', { name: 'Einnahme', exact: true }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(20)
  await page.keyboard.press('Escape')
  await page.screenshot({ path: 'test-results/bookings-plus-overview.png', animations: 'disabled' })
  await expect(plus.getByRole('button', { name: /: Filter entfernen$/ })).toHaveCount(0)
  await plus.getByRole('button', { name: 'Nach Buchung sortieren', exact: true }).click()
  await expect(plus.locator('.bp-row').first()).toContainText('Ausflug Sommerferien')
  await plus.getByRole('button', { name: 'Nach Buchung sortieren, aufsteigend', exact: true }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(20)
  await expect(plus.locator('.bp-row').first()).not.toContainText('Ausflug Sommerferien')
  await plus.getByRole('button', { name: 'Nach Datum sortieren', exact: true }).click()
  expect(await page.locator('.app-main').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await expect(plus.locator('.bp-totals')).toContainText('1.650,00')
  await plus.getByRole('button', { name: 'Nächste Seite', exact: true }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(3)
  await plus.getByLabel('Buchungen suchen', { exact: true }).fill('Ausflug')
  await expect(plus.locator('.bp-row')).toHaveCount(1)
  await expect(plus.locator('.bp-totals')).toContainText('75,00')
  const searchChip = plus.getByRole('button', { name: 'Suche: Ausflug: Filter entfernen', exact: true })
  await expect(searchChip).toBeVisible()
  const inputBox = await plus.getByLabel('Buchungen suchen', { exact: true }).boundingBox()
  const clearIconBox = await plus.getByRole('button', { name: 'Suche leeren', exact: true }).locator('svg').boundingBox()
  expect(clearIconBox!.x + clearIconBox!.width).toBeLessThan(inputBox!.x + inputBox!.width)
  expect(clearIconBox!.y + clearIconBox!.height).toBeLessThan(inputBox!.y + inputBox!.height)
  const searchedAssignments = plus.locator('.bp-row').filter({ hasText: 'Ausflug Sommerferien' }).locator('.bp-row-assignments')
  await expect(searchedAssignments).toContainText('Sommerprogramm')
  await expect(searchedAssignments).toContainText('FERIEN')
  await plus.locator('.bp-row').click()
  await expect(plus.locator('.bp-inspector')).toContainText('Ausflug Sommerferien')
  await plus.locator('.bp-inspector').getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  const editDialog = page.locator('.quick-add-modal')
  await expect(editDialog.locator('#quick-add-description')).toHaveValue('Ausflug Sommerferien')
  await editDialog.getByRole('button', { name: 'Schließen', exact: true }).click()
  await expect(editDialog).toHaveCount(0)
  await plus.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click()
  await page.getByRole('button', { name: 'Ähnliche Buchungen', exact: true }).click()
  await expect(plus.locator('.bp-list > .bp-similar > .btn')).toHaveCount(5)
  await expect(plus.locator('.bp-inspector .bp-similar')).toHaveCount(0)
  await expect(page.locator('.app-main')).toHaveJSProperty('scrollTop', 0)
  expect(await page.locator('.app-main').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await plus.locator('.bp-inspector').getByRole('button', { name: '1 Beleg anzeigen / ergänzen', exact: true }).click()
  await expect(page.locator('.attachments-modal')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(plus.locator('.bp-inspector')).toContainText('Ausflug Sommerferien')
  await searchChip.click()
  await expect(plus.locator('.bp-row')).toHaveCount(20)
  await plus.getByRole('button', { name: 'Vorheriger Monat', exact: true }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(1)
  await plus.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.getByRole('button', { name: 'August 2026', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(plus.locator('.bp-row')).toHaveCount(1)
  await page.getByRole('button', { name: 'August 2026', exact: true }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(20)
  await page.locator('.bp-days button').filter({ hasText: /^18$/ }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(1)
  await page.screenshot({ path: 'test-results/bookings-plus-desktop.png', animations: 'disabled' })
  await page.keyboard.press('Escape')
  await plus.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
  await page.locator('.bp-more-filters summary').click()
  await page.getByLabel('Von', { exact: true }).fill('2026-09-01')
  await page.keyboard.press('Escape')
  await expect(plus.getByRole('alert')).toContainText('„Von“ darf nicht')
  await plus.getByRole('button', { name: /^Ab .+: Filter entfernen$/ }).click()
  await plus.getByRole('button', { name: /^Bis .+: Filter entfernen$/ }).click()
  await expect(plus.locator('.bp-row')).toHaveCount(20)
  await page.setViewportSize({ width: 700, height: 900 })
  await plus.locator('.bp-row').first().click()
  const inspector = plus.getByRole('dialog', { name: 'Ausgewählte Buchung', exact: true })
  await expect(inspector).toBeVisible()
  await page.screenshot({ path: 'test-results/bookings-plus-narrow.png', animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(inspector).toBeHidden()
  await expect(plus.locator('.bp-row').first()).toBeFocused()
  await plus.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
  await expect(plus.getByLabel('Buchungen suchen', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Buchungsfilter', exact: true })).toBeHidden()
  await page.screenshot({ path: 'test-results/bookings-plus-mobile.png', animations: 'disabled' })
  expect(await plus.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await chooseBookingView('Buchungen (klassisch)')
  await expect(page.locator('.journal-view')).toBeVisible()
})


test('Buchungen Plus marks booking days with and without files beyond the first page and accepts AI file drops', async () => {
  await page.clock.setFixedTime(new Date('2026-09-07T12:00:00'))
  // The App initializes the retained calendar month on startup.
  await page.reload()
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.evaluate(async () => {
    const account = (await window.api.app.bootstrap()).paymentAccounts[0]
    for (let index = 0; index < 103; index++) {
      await window.api.vouchers.create({ date: index === 102 ? '2026-09-15' : index === 101 ? '2026-09-14' : '2026-09-13', type: 'OUT', sphere: 'IDEELL', description: `Kalenderbeleg ${index}`, grossAmount: 1, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id, files: index === 102 ? undefined : [{ name: 'beleg.txt', mime: 'text/plain', dataBase64: btoa('Beleg') }] })
    }
  })
  await chooseBookingView('Buchungen Plus')
  const plus = page.locator('.bookings-plus')
  await plus.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.locator('.bp-days button').filter({ hasText: /^14$/ }).locator('.bp-receipt-dot')).toHaveCount(1)
  await expect(page.locator('.bp-days button').filter({ hasText: /^15$/ }).locator('.bp-receipt-dot')).toHaveCount(1)
  await expect(page.locator('.bp-days button').filter({ hasText: /^16$/ }).locator('.bp-receipt-dot')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await plus.getByLabel('Buchungen suchen', { exact: true }).fill('Kein Treffer')
  await expect(plus).toContainText('Keine Buchungen gefunden')
  await plus.getByRole('button', { name: 'Kalender öffnen', exact: true }).click()
  await expect(page.locator('.bp-days button').filter({ hasText: /^14$/ }).locator('.bp-receipt-dot')).toHaveCount(1)
  await page.keyboard.press('Escape')
  const batchDrop = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File(['%PDF-1.4\n% Invoice A\n%%EOF'], 'plus-a.pdf', { type: 'application/pdf' }))
    data.items.add(new File(['%PDF-1.4\n% Invoice B\n%%EOF'], 'plus-b.pdf', { type: 'application/pdf' }))
    return data
  })
  await plus.locator('.invoice-batch-control').dispatchEvent('drop', { dataTransfer: batchDrop })
  await expect(plus.locator('.invoice-batch-flyout').getByText('plus-a.pdf', { exact: true })).toBeVisible()
  await expect(plus.locator('.invoice-batch-flyout').getByText('plus-b.pdf', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/bookings-plus-batch.png', animations: 'disabled' })
  await plus.getByRole('button', { name: 'Flyout schließen', exact: true }).click()
  const singleDrop = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='), character => character.charCodeAt(0))
    data.items.add(new File([bytes], 'plus-einzelbeleg.png', { type: 'image/png' }))
    return data
  })
  await plus.locator('.invoice-batch-control').dispatchEvent('drop', { dataTransfer: singleDrop })
  await expect(page.locator('.local-invoice-scan')).toBeVisible()
  await expect(page.locator('.local-invoice-scan')).toContainText('plus-einzelbeleg.png')
})


test('Buchungen Plus shares draft tabs and the expanded editor with detached windows', async () => {
  await chooseBookingEntryPresentation('Dialog')
  await page.locator('#toggle-booking-draft-tabs').check()
  await page.setViewportSize({ width: 1600, height: 1000 })
  await chooseBookingView('Buchungen Plus')
  const plus = page.locator('.bookings-plus')
  await plus.getByRole('button', { name: 'Neue Buchung', exact: true }).click()
  const modal = page.locator('.quick-add-modal')
  await expect(modal).toBeVisible()
  await expect(plus.locator('.booking-draft-tab')).toHaveCount(0)
  await modal.getByRole('button', { name: 'Einnahme', exact: true }).click()
  await modal.locator('#quick-add-description').fill('Entwurf Plus und Journal')
  await modal.getByRole('textbox', { name: 'Brutto-Betrag', exact: true }).fill('47.50')
  await expect(modal.locator('.booking-overview-amount')).toContainText('47,50')
  await modal.locator('.quick-add-form').evaluate(el => { el.scrollTop = 0 })
  const overview = await modal.locator('.booking-ai-summary').boundingBox()
  const inputs = await modal.locator('.booking-primary-grid').boundingBox()
  expect(overview!.x).toBeGreaterThan(inputs!.x + inputs!.width)
  await page.screenshot({ path: 'test-results/booking-editor-overview.png', animations: 'disabled' })
  await modal.getByRole('button', { name: 'Schließen', exact: true }).click()
  await expect(modal).toHaveCount(0)
  const tab = plus.locator('.bp-draft-tabs .booking-draft-tab').filter({ hasText: 'Entwurf Plus und Journal' })
  await expect(tab).toBeVisible()
  await tab.locator('.booking-draft-tab__open').click()
  await expect(modal.locator('#quick-add-description')).toHaveValue('Entwurf Plus und Journal')
  await expect(modal.getByRole('textbox', { name: 'Brutto-Betrag', exact: true })).toHaveValue('47,5')
  const detachedPromise = electronApp.waitForEvent('window')
  await modal.getByRole('button', { name: 'In eigenes Fenster abdocken' }).click()
  const detached = await detachedPromise
  const editor = detached.locator('.booking-editor')
  await expect(editor.locator('#quick-add-description')).toHaveValue('Entwurf Plus und Journal')
  await expect(editor.locator('.booking-overview-amount')).toContainText('47,50')
  await expect(tab).toContainText('abgedockt')
  await detached.setViewportSize({ width: 1200, height: 900 })
  await editor.locator('.quick-add-form').evaluate(el => { el.scrollTop = 0 })
  await detached.screenshot({ path: 'test-results/booking-editor-detached-overview.png', animations: 'disabled' })
  await detached.setViewportSize({ width: 1200, height: 700 })
  await editor.locator('.booking-details').evaluateAll(details => details.forEach(detail => { (detail as HTMLDetailsElement).open = true }))
  await editor.locator('.quick-add-form').evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect.poll(() => editor.locator('.quick-add-form').evaluate(el => el.scrollTop)).toBeGreaterThan(100)
  const stickyOverview = await editor.locator('.booking-ai-summary').boundingBox()
  const formBounds = await editor.locator('.quick-add-form').boundingBox()
  const footerBounds = await editor.locator('.modal-footer-actions').boundingBox()
  expect(stickyOverview!.y).toBeGreaterThanOrEqual(formBounds!.y)
  expect(stickyOverview!.y).toBeLessThanOrEqual(formBounds!.y + 16)
  expect(stickyOverview!.y + stickyOverview!.height).toBeLessThanOrEqual(footerBounds!.y)
  await detached.screenshot({ path: 'test-results/booking-editor-sticky-overview.png', animations: 'disabled' })

  await detached.setViewportSize({ width: 850, height: 760 })
  await editor.locator('.quick-add-form').evaluate(el => { el.scrollTop = 0 })
  const narrowOverview = await editor.locator('.booking-ai-summary').boundingBox()
  const narrowKind = await editor.locator('.booking-kind-switch').boundingBox()
  expect(narrowKind!.y + narrowKind!.height).toBeLessThanOrEqual(narrowOverview!.y)
  await detached.screenshot({ path: 'test-results/booking-editor-detached-narrow.png', animations: 'disabled' })

  const closed = detached.waitForEvent('close')
  await editor.getByRole('button', { name: 'Schließen', exact: true }).click()
  await closed
  await expect(tab).not.toContainText('abgedockt')
  await page.getByLabel('Buchungen', { exact: true }).click()
  await expect(page.locator('.booking-draft-tab').filter({ hasText: 'Entwurf Plus und Journal' })).toBeVisible()
})


test('Buchungen Plus scrolls the filter dropdown without moving the list', async () => {
  await page.setViewportSize({ width: 1600, height: 760 })
  await chooseBookingView('Buchungen Plus')
  const plus = page.locator('.bookings-plus')
  const before = await plus.locator('.bp-list').boundingBox()
  await plus.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
  await page.locator('.bp-more-filters summary').click()
  const filters = page.locator('.bp-filters-popover')
  await filters.evaluate(el => { el.scrollTop = el.scrollHeight })
  const bounds = await filters.boundingBox()
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(760)
  expect(await plus.locator('.bp-list').boundingBox()).toEqual(before)
  expect(await page.locator('.app-main').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: 'test-results/bookings-plus-filter-scroll.png', animations: 'disabled' })
})


test('Buchungen Plus protects booking data and edits metadata in the inspector', async () => {
  await chooseBookingEntryPresentation('Dialog')
  await page.locator('#toggle-voucher-delete-mode').uncheck()
  await expect(page.locator('#toggle-voucher-delete-mode')).not.toBeChecked()
  await page.setViewportSize({ width: 1600, height: 1000 })
  const fixture = await page.evaluate(async () => {
    const bootstrap = await window.api.app.bootstrap()
    const account = bootstrap.paymentAccounts[0]
    const budget = await window.api.budgets.upsert({ year: 2026, sphere: 'IDEELL', name: 'Metadatenbudget', amountPlanned: 1000 })
    const earmark = await window.api.bindings.upsert({ code: 'META', name: 'Metadatenzweck', budget: 1000 })
    const voucher = await window.api.vouchers.create({ date: '2026-09-07', type: 'OUT', sphere: 'IDEELL', description: 'Geschützte Buchung', counterparty: 'Testpartner', grossAmount: 75, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id, note: 'Originalnotiz' })
    const result = await window.api.vouchers.list({ limit: 1, voucherIds: [voucher.id] })
    return { id: voucher.id, budget: budget.id, earmark: earmark.id, before: result.rows[0] }
  })
  await page.reload()
  await chooseBookingView('Buchungen Plus')
  const plus = page.locator('.bookings-plus')
  await expect(plus.locator('.bp-row')).toHaveCount(1)
  await plus.getByRole('button', { name: 'Belegnummer kopieren', exact: true }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(fixture.before.voucherNo)
  const windowCount = electronApp.windows().length
  await plus.locator('.bp-inspector').getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  const editor = plus.locator('.bp-meta-editor')
  await expect(editor).toBeVisible()
  expect(electronApp.windows().length).toBe(windowCount)
  await expect(page.locator('.quick-add-modal')).toHaveCount(0)
  await expect(editor.locator('input[type="date"]')).toHaveCount(0)
  await editor.locator('#bp-meta-note').fill('Notiz geändert')
  await editor.getByRole('button', { name: 'Beleg hinzufügen', exact: true }).click()
  await expect(page.locator('.attachments-modal')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(editor.locator('#bp-meta-note')).toHaveValue('Notiz geändert')

  await editor.getByRole('button', { name: 'Budget zuordnen', exact: true }).click()
  const budget = page.getByRole('dialog', { name: 'Budget zuordnen', exact: true })
  await budget.getByRole('button', { name: 'Metadatenbudget', exact: true }).click()
  await budget.getByRole('textbox').fill('80')
  await expect(editor.getByRole('button', { name: 'Speichern', exact: true })).toBeDisabled()
  await budget.getByRole('textbox').fill('50')
  await page.keyboard.press('Escape')
  await editor.getByRole('button', { name: 'Zweckbindung zuordnen', exact: true }).click()
  const earmark = page.getByRole('dialog', { name: 'Zweckbindung zuordnen', exact: true })
  await earmark.getByRole('button', { name: 'META · Metadatenzweck', exact: true }).click()
  await earmark.getByRole('textbox').fill('25')
  await page.keyboard.press('Escape')
  await page.screenshot({ path: 'test-results/bookings-plus-metadata-editor.png', animations: 'disabled' })
  await editor.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(editor).toHaveCount(0)
  await expect(plus.locator('.bp-inspector')).toContainText('Notiz geändert')
  const saved = await page.evaluate(async id => (await window.api.vouchers.list({ limit: 1, voucherIds: [id] })).rows[0], fixture.id)
  expect(saved.note).toBe('Notiz geändert')
  expect(saved.budgets?.[0]).toMatchObject({ budgetId: fixture.budget, amount: 50 })
  expect(saved.earmarksAssigned?.[0]).toMatchObject({ earmarkId: fixture.earmark, amount: 25 })
  for (const key of ['date', 'type', 'sphere', 'description', 'counterparty', 'grossAmount', 'netAmount', 'vatRate', 'paymentAccountId', 'voucherNo'] as const) expect(saved[key]).toBe(fixture.before[key])
  await plus.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click()
  await page.getByRole('button', { name: 'Vollständige Buchungsinfo', exact: true }).click()
  const info = page.locator('.voucher-info-modal-overlay')
  await expect(info.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
  await expect(info.getByRole('button', { name: 'Stornieren', exact: true })).toBeVisible()
  await info.getByRole('button', { name: 'Schließen', exact: true }).click()
  await plus.locator('.bp-inspector').getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  await editor.locator('#bp-meta-note').fill('Nicht speichern')
  await editor.getByRole('button', { name: 'Budget zuordnen', exact: true }).click()
  await budget.getByRole('button', { name: 'Budget Metadatenbudget entfernen', exact: true }).click()
  await expect(budget.getByRole('textbox')).toHaveCount(0)
  await page.keyboard.press('Escape')

  await editor.getByRole('button', { name: 'Abbrechen', exact: true }).click()
  await expect(plus.locator('.bp-inspector')).toContainText('Notiz geändert')
})


test('reports separate current account balances from a four-month booking result', async () => {
  await page.evaluate(async () => {
    const account = (await window.api.paymentAccounts.list()).rows.find(a => a.kind === 'BANK')!
    await window.api.paymentAccounts.setOpenings([{ accountId: account.id, opening: { date: '2020-01-01', amountCents: 100000 }, previous: null }])
    await window.api.vouchers.create({ date: '2020-08-01', type: 'IN', sphere: 'IDEELL', description: 'Einnahme', grossAmount: 1250, vatRate: 0, paymentMethod: 'BANK', paymentAccountId: account.id })
    await window.api.vouchers.create({ date: '2020-11-01', type: 'OUT', sphere: 'IDEELL', description: 'Ausgabe', grossAmount: 973.87, vatRate: 0, paymentMethod: 'BANK', paymentAccountId: account.id })
    window.api.app.notifyDataChanged(['vouchers', 'settings'])
  })
  await page.getByRole('button', { name: 'Reports', exact: true }).click()
  const current = page.getByRole('region', { name: 'Aktueller Kontostand' })
  await expect(current.locator('.report-current-total > strong')).toContainText('1.276,13')
  await expect(current.locator('dl > div').filter({ hasText: 'Bank' })).toContainText('1.276,13')
  const avg = page.locator('.report-summary-kpi').filter({ hasText: 'Durchschnittlicher Monatssaldo' })
  await expect(avg).toContainText('4 Kalendermonate')
  await expect(avg).toContainText('69,03')
  await current.screenshot({ path: test.info().outputPath('heutiger-kontostand.png') })
  await page.getByTitle('Zeitraum wählen', { exact: true }).click()
  await page.getByLabel('Von', { exact: true }).fill('2020-08-01')
  await page.getByLabel('Bis', { exact: true }).fill('2020-08-31')
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click()
  await expect(avg).toContainText('1 Kalendermonat')
  await expect(avg).toContainText('1.250,00')
  await expect(current.locator('.report-current-total > strong')).toContainText('1.276,13')
  await page.setViewportSize({ width: 540, height: 900 })
  await expect(current).toBeVisible()
  expect(await current.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
})

test('Dashboard Plus identifies an opening in its total and on the balance line', async () => {
  const openingDate = await page.evaluate(async () => {
    const account = (await window.api.paymentAccounts.list()).rows[0]
    const today = new Date()
    const date = new Date(Date.UTC(today.getFullYear(), today.getMonth() - 1, 5)).toISOString().slice(0, 10)
    await window.api.paymentAccounts.setOpenings([{ accountId: account.id, opening: { date, amountCents: 100000 }, previous: null }])
    window.api.app.notifyDataChanged(['vouchers'])
    return date
  })
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  const card = page.locator('.dp-balance')
  await expect(card.locator('.dp-balance-value > strong')).toContainText('1.000,00')
  const dateLabel = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' }).format(new Date(openingDate + 'T12:00:00'))
  await expect(card.locator('.account-opening-caption')).toContainText(`inkl. Anfangsbestand am ${dateLabel}`)
  const marker = card.locator('.account-opening-marker')
  await expect(marker).toHaveCount(1)
  await marker.scrollIntoViewIfNeeded()
  const bounds = await marker.boundingBox()
  if (!bounds) throw new Error('Opening marker is not visible')
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await expect(page.getByRole('tooltip')).toContainText(`Anfangsbestand am ${dateLabel}`)
  await expect(page.getByRole('tooltip')).toContainText(/Monatssaldo\s*0,00/)
  await expect(page.locator('.dp-monthly .account-opening-marker')).toHaveCount(0)
})

test('Dashboard Plus shows real monthly balances and a responsive five-card overview', async () => {
  await page.clock.setFixedTime(new Date('2026-09-22T12:00:00Z'))
  await page.reload()
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  const dashboard = page.getByRole('region', { name: 'Dashboard', exact: true })
  await expect(dashboard.locator('.dp-grid > .dp-card')).toHaveCount(5)
  await expect(dashboard.locator('.dp-balance-value > strong')).toContainText('0,00')
  const fixture = await page.evaluate(async () => {
    const today = new Date().toISOString().slice(0, 10)
    const now = new Date(`${today}T12:00:00Z`)
    const months = Array.from({ length: 12 }, (_, index) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1)).toISOString().slice(0, 10))
    const account = (await window.api.app.bootstrap()).paymentAccounts[0]
    const oldDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 17, 1)).toISOString().slice(0, 10)
    await window.api.vouchers.create({ date: oldDate, type: 'IN', sphere: 'IDEELL', description: 'Historischer Anfangsbestand', grossAmount: 1000, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
    const budget = await window.api.budgets.upsert({ year: now.getUTCFullYear(), sphere: 'IDEELL', name: 'Jugendarbeit', amountPlanned: 5000 })
    const binding = await window.api.bindings.upsert({ code: 'JUGEND', name: 'Jugendförderung', budget: 1000, color: '#6951a0' })
    await window.api.settings.set({ key: 'org.logoDataUrl', value: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"><rect width="120" height="60" rx="12" fill="#a5a5d5"/><text x="60" y="38" text-anchor="middle" font-size="24" fill="white">Verein</text></svg>') })
    let balance = 1000
    for (let index = 0; index < months.length; index++) {
      const income = 1600 + index * 110
      const expense = 1000 + index * 50
      for (const [type, amount] of [['IN', income], ['OUT', expense]] as const) {
        await window.api.vouchers.create({ date: months[index], type, sphere: 'IDEELL', description: `Dashboard ${type} ${index}`, earmarks: index === 11 ? [{ earmarkId: binding.id, amount: type === 'IN' ? 100 : 300 }] : undefined, budgets: index === 11 && type === 'OUT' ? [{ budgetId: budget.id, amount: 300 }] : undefined, grossAmount: amount, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
      }
      balance += income - expense
    }
    const future = new Date(now.getTime() + 86400000).toISOString().slice(0, 10)
    await window.api.vouchers.create({ date: future, type: 'IN', sphere: 'IDEELL', description: 'Noch nicht eingegangen', grossAmount: 999999, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
    for (let index = 0; index < 12; index++) await window.api.members.create({ memberNo: `DP-${index}`, name: `Testmitglied ${index}`, status: index < 9 ? 'ACTIVE' : 'PAUSED', join_date: months[0] })
    await window.api.invoices.create({ date: months[10], dueDate: months[10], party: 'Testlieferant', grossAmount: 340, sphere: 'IDEELL', voucherType: 'OUT', autoPost: false })
    window.api.app.notifyDataChanged(['vouchers', 'members', 'invoices'])
    return { balance, month: today.slice(0, 7), previousMonth: months[10].slice(0, 7) }
  })
  await expect(dashboard.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
  await expect(dashboard.getByRole('img', { name: 'Organisationslogo' })).toBeVisible()
  await expect(dashboard.locator('.dp-balance-value > strong')).toContainText(new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2 }).format(fixture.balance))
  await expect(dashboard.locator('.dp-month')).toHaveCount(18)
  const budgetRow = dashboard.getByRole('region', { name: 'Budgetentwicklung', exact: true })
    .getByRole('row').filter({ hasText: 'Jugendarbeit' })
  await expect(budgetRow).toBeVisible()
  const assignmentSwitch = dashboard.getByRole('group', { name: 'Budgets oder Zweckbindungen' })
  await assignmentSwitch.getByRole('button', { name: 'Zweckbindungen', exact: true }).click()
  const bindings = dashboard.getByRole('region', { name: 'Entwicklung der Zweckbindungen', exact: true })
  const bindingRow = bindings.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Jugendförderung/ }) })
  await expect(bindingRow.locator('[data-label="Zugewiesene Mittel"]')).toHaveText('1.100,00 €')
  await expect(bindingRow.locator('[data-label="Verwendet"] strong')).toHaveText('300,00 €')
  await expect(bindingRow.locator('[data-label="Verfügbar"]')).toHaveText('800,00 €')
  await bindingRow.getByRole('button', { name: 'Jugendförderung: Details anzeigen' }).click()
  const facts = bindings.locator('.finance-facts')
  await expect(facts.locator('div').filter({ hasText: 'Einnahmen / Zuflüsse' }).locator('dd')).toHaveText('100,00 €')
  await expect(facts.locator('div').filter({ hasText: 'Ausgaben / Verwendung' }).locator('dd')).toHaveText('300,00 €')
  await dashboard.locator('.dp-budget-overview').screenshot({ path: 'test-results/dashboard-plus-bindings.png' })
  await assignmentSwitch.getByRole('button', { name: 'Budgets', exact: true }).click()
  await expect(budgetRow.locator('[data-label="Nettoverbrauch"] strong')).toHaveText('300,00 €')
  await expect(dashboard.locator('.dp-distribution')).toContainText('Sphären')
  await expect(dashboard.locator('.dp-distribution > .dp-open-value')).toHaveText('15.300,00 €')
  const stacked = dashboard.getByRole('article', { name: 'Gestapelte Monatsentwicklung' })
  await stacked.getByRole('button', { name: 'Ausgaben', exact: true }).click()
  await expect(stacked.locator('.dp-stack-total')).toHaveText('15.300,00 €')
  await stacked.getByRole('button', { name: 'Tags', exact: true }).click()
  await expect(stacked.locator('.dp-stack-legend')).toContainText('Ohne Tag')
  await stacked.scrollIntoViewIfNeeded()
  await stacked.screenshot({ path: 'test-results/dashboard-plus-stacked.png' })
  await expect(dashboard.locator('.dp-distribution-list')).toContainText('100 %')
  await dashboard.getByLabel('Monat der Ausgabendeckung').selectOption(fixture.previousMonth)
  await expect(dashboard.locator('.dp-coverage')).toContainText('1.200,00')
  await dashboard.getByLabel('Monat der Ausgabendeckung').selectOption('period')
  await expect(dashboard.locator('.dp-coverage')).toContainText('12.160,00')
  await dashboard.getByRole('button', { name: '6M', exact: true }).click()
  await expect(dashboard.locator('.dp-month')).toHaveCount(6)
  await dashboard.locator('.dp-month').last().hover()
  await expect(page.getByRole('tooltip')).toContainText('2.810,00')
  await dashboard.locator('.dp-balance-targets button').last().hover()
  await expect(page.getByRole('tooltip')).toContainText('12.160,00')
  await dashboard.getByRole('heading', { name: 'Dashboard', exact: true }).hover()
  await expect(dashboard.locator('.dp-members')).toContainText('9')
  await expect(dashboard.locator('.dp-open')).toContainText('340,00')
  await dashboard.locator('.dp-month').first().click()
  await expect(dashboard.locator('.dp-month').first()).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: 'test-results/dashboard-plus-overview.png', fullPage: true })
  await dashboard.getByRole('button', { name: '12M', exact: true }).click()
  await expect(dashboard.locator('.dp-month')).toHaveCount(12)
  await expect(dashboard.getByRole('tab', { name: 'Cashflow', exact: true })).toHaveCount(0)
  await stacked.getByRole('button', { name: 'Tabelle', exact: true }).click()
  await expect(stacked.locator('tbody tr')).toHaveCount(9)
  await stacked.getByRole('button', { name: 'Vorheriges Jahr' }).click()
  await expect(stacked.locator('tbody tr')).toHaveCount(3)
  await stacked.getByRole('button', { name: 'Nächstes Jahr' }).click()
  await expect(stacked.locator('tbody tr')).toHaveCount(9)
  await stacked.screenshot({ path: 'test-results/dashboard-plus-year-table.png' })
  await stacked.getByRole('button', { name: 'Diagramm', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(dashboard.locator('.dp-grid > .dp-card')).toHaveCount(5)
  await expect.poll(() => dashboard.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: 'test-results/dashboard-plus-mobile.png', fullPage: true })
  await dashboard.locator('.dp-open').scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/dashboard-plus-mobile-bottom.png', fullPage: true })
  await page.locator('.app-main').evaluate(el => { el.scrollTop = 0 })
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); document.documentElement.setAttribute('data-color-theme', 'soft-blush') })
  await page.screenshot({ path: 'test-results/dashboard-plus-light.png', fullPage: true })
  await dashboard.locator('.dp-insights').scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/dashboard-plus-insights.png', fullPage: true })
  await dashboard.getByRole('tab', { name: 'Letzte Aktionen' }).click()
  await expect(dashboard.locator('.dp-activity tbody tr')).not.toHaveCount(0)
  await page.screenshot({ path: 'test-results/dashboard-plus-activity.png', fullPage: true })
  await dashboard.getByRole('button', { name: 'Buchung öffnen' }).first().click()
  await expect(page.locator('.journal-table')).toBeVisible()
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await expect(dashboard.getByRole('button', { name: 'KI einrichten' })).toBeVisible()
  await electronApp.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('ai.settings.get')
    ipcMain.handle('ai.settings.get', () => ({ hasApiKey: true }))
    ipcMain.removeHandler('ai.agent.run')
    ipcMain.handle('ai.agent.run', (_event, payload) => {
      const scope = payload.uiContext?.reportingScope
      if (payload.uiContext?.activeArea !== 'Dashboard' || !scope?.from || !scope?.to || payload.prompt !== 'Wie steht der Verein da?')
        throw new Error('Dashboard-Kontext fehlt')
      return { sessionId: 'dashboard-test', answer: 'Der gebuchte Bestand beträgt 12.160,00 Euro.', drafts: [], trace: [], toolCalls: [], reports: [] }
    })
  })
  await page.evaluate(() => window.api.app.notifyDataChanged(['settings']))
  await dashboard.getByLabel('Frage zu Reporting oder Controlling').fill('Wie steht der Verein da?')
  await dashboard.getByRole('button', { name: 'Frage senden', exact: true }).click()
  await expect(dashboard.locator('.dp-ai-answers')).toContainText('12.160,00 Euro')
  await dashboard.getByRole('button', { name: 'Neuer Chat' }).click()
  await expect(dashboard.locator('.dp-ai-answers')).toHaveCount(0)
  await expect(dashboard.getByRole('textbox', { name: 'Frage zu Reporting oder Controlling' })).toHaveValue('')
  await dashboard.locator('.dp-assistant').scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/dashboard-plus-assistant.png', fullPage: true })
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await expect(dashboard).toBeVisible()
})


test('Dashboard Plus uses organization categories for expense distribution', async () => {
  await page.evaluate(async () => {
    await window.api.classifications.profile.update({ profile: 'GENERAL' })
    const { value: modules } = await window.api.settings.get<string[]>({ key: 'ui.visibleNavItems' })
    await window.api.settings.set({ key: 'ui.visibleNavItems', value: modules.filter(key => key !== 'Mitglieder') })
    const category = await window.api.classifications.primary.create({ name: 'Veranstaltungen', color: '#91bdc5' })
    const account = (await window.api.app.bootstrap()).paymentAccounts[0]
    await window.api.vouchers.create({ date: new Date().toISOString().slice(0, 10), type: 'OUT', sphere: 'IDEELL', primaryClassificationValueId: category.id, description: 'Raummiete', grossAmount: 125, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
    window.api.app.notifyDataChanged(['vouchers', 'settings'])
  })
  await page.reload()
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  const dashboard = page.getByRole('region', { name: 'Dashboard', exact: true })
  await expect(dashboard.locator('.dp-distribution')).toContainText('Kategorien')
  await expect(dashboard.locator('.dp-distribution-list')).toContainText('Veranstaltungen')
  await expect(dashboard.locator('.dp-distribution > .dp-open-value')).toHaveText('125,00 €')
  await expect(dashboard.locator('.dp-members')).toContainText('Konten im Überblick')
})

test('Unchanged voucher saves do not create recent activity', async () => {
  const result = await page.evaluate(async () => {
    const bootstrap = await window.api.app.bootstrap()
    const account = bootstrap.paymentAccounts[0]
    const voucher = await window.api.vouchers.create({ date: '2026-09-07', type: 'OUT', sphere: 'IDEELL', description: 'Audit Vergleich', grossAmount: 75, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
    const count = async () => (await window.api.audit.recent({ limit: 100 })).rows.filter(row => row.entityId === voucher.id && row.entity === 'vouchers' && ['UPDATE_META', 'UPDATE'].includes(row.action)).length
    const before = await count()
    await window.api.vouchers.updateMeta({ id: voucher.id, note: '', budgets: [], earmarks: [], tags: [] })
    await window.api.vouchers.update({ id: voucher.id, description: 'Audit Vergleich' })
    const unchanged = await count()
    await window.api.vouchers.updateMeta({ id: voucher.id, note: 'Echte Änderung' })
    const changed = await count()
    await window.api.vouchers.updateMeta({ id: voucher.id, note: 'Echte Änderung', budgets: [], earmarks: [], tags: [] })
    return { before, unchanged, changed, repeated: await count() }
  })
  expect(result.unchanged).toBe(result.before)
  expect(result.changed).toBe(result.before + 1)
  expect(result.repeated).toBe(result.changed)
})


test('booking view preference persists and resolves dashboard and receipt links', async () => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  const voucher = await page.evaluate(async () => {
    const { paymentAccounts } = await window.api.app.bootstrap()
    const account = paymentAccounts[0]
    return window.api.vouchers.create({ date: '2026-09-08', type: 'OUT', sphere: 'IDEELL', description: 'Ansicht Verweistest', files: [{ name: 'beleg.txt', mime: 'text/plain', dataBase64: btoa('Beleg') }], grossAmount: 42, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
  })
  await chooseBookingView('Buchungen Plus')
  await expect(page.locator('.bookings-plus')).toBeVisible()
  await page.reload()
  await expect(page.locator('.bookings-plus')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dashboard Plus', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Buchungen Plus', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  const dashboard = page.getByRole('region', { name: 'Dashboard', exact: true })
  await expect(dashboard).toBeVisible()
  await expect(dashboard.locator('.dp-preview')).toHaveCount(0)
  await dashboard.getByRole('tab', { name: 'Letzte Aktionen' }).click()
  await dashboard.getByRole('button', { name: 'Buchung öffnen' }).first().click()
  await expect(page.locator('.bookings-plus .bp-row')).toHaveCount(1)
  await expect(page.locator('.bp-inspector')).toContainText('Ansicht Verweistest')
  await page.getByRole('button', { name: 'Belege', exact: true }).click()
  await page.getByTitle('Zur Buchung', { exact: true }).click()
  await expect(page.locator('.bookings-plus .bp-row')).toHaveCount(1)
  await expect(page.locator('.bp-inspector')).toContainText('Ansicht Verweistest')
  const searchFilter = page.getByRole('button', { name: /^Suche: .+: Filter entfernen$/ })
  const searchField = page.getByRole('searchbox', { name: 'Buchungen suchen', exact: true })
  await searchFilter.click()
  await expect(searchField).toHaveValue('')
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await page.getByLabel('Buchungen', { exact: true }).click()
  await expect(searchField).toHaveValue('')
  await expect(searchFilter).toHaveCount(0)
  await expect(page.locator('.bp-preview-label')).toHaveCount(0)
  await expect(page.locator('.bp-heading')).not.toContainText('Alle Buchungen im Blick')
  // A new receipt link must still apply its filter after the previous one was reset.
  await page.getByRole('button', { name: 'Belege', exact: true }).click()
  await page.getByTitle('Zur Buchung', { exact: true }).click()
  await expect(searchField).not.toHaveValue('')
  await searchField.fill('keine Treffer')
  await expect(page.locator('.bookings-plus .bp-row')).toHaveCount(0)
  await page.evaluate(id => window.dispatchEvent(new CustomEvent('apply-voucher-jump', { detail: { voucherId: id } })), voucher.id)
  await expect(page.locator('.bookings-plus .bp-row')).toHaveCount(1)
  await chooseBookingView('Buchungen (klassisch)')
  await expect(page.locator('.journal-view')).toBeVisible()
  await page.getByRole('button', { name: 'Belege', exact: true }).click()
  await page.evaluate(id => window.dispatchEvent(new CustomEvent('apply-voucher-jump', { detail: { voucherId: id } })), voucher.id)
  await expect(page.locator('.journal-view')).toContainText('Ansicht Verweistest')
})


test('classic journal header toggles columns and sorts booking types', async () => {
  await page.setViewportSize({ width: 1500, height: 950 })
  await page.evaluate(async () => {
    const account = (await window.api.paymentAccounts.list()).rows[0]
    for (const type of ['OUT', 'IN', 'OUT'] as const) {
      await window.api.vouchers.create({ type, date: '2026-10-10', sphere: 'IDEELL', grossAmount: 20,
        vatRate: 0, paymentAccountId: account.id, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK' })
    }
  })
  await chooseBookingView('Buchungen (klassisch)')
  const table = page.locator('.journal-table')
  const date = table.getByRole('columnheader', { name: 'Datum', exact: true })
  await date.click({ button: 'right' })
  const menu = page.getByRole('dialog', { name: 'Spalten anzeigen' })
  await menu.getByLabel('Datum', { exact: true }).uncheck()
  await expect(date).toHaveCount(0)
  await menu.getByLabel('Art', { exact: true }).check()
  await menu.getByLabel('Netto', { exact: true }).check()
  await expect(table.getByRole('columnheader', { name: 'Netto', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  const art = table.getByRole('columnheader', { name: 'Art', exact: true })
  await art.click()
  const types = table.locator('tbody .voucher-type-badge')
  await expect(art).toHaveAttribute('aria-sort', 'descending')
  await expect(types).toHaveText(['OUT', 'OUT', 'IN'])
  await art.press('Enter')
  await expect(art).toHaveAttribute('aria-sort', 'ascending')
  await expect(types).toHaveText(['IN', 'OUT', 'OUT'])
  await art.click({ button: 'right' })
  await expect(menu.getByLabel('Datum', { exact: true })).not.toBeChecked()
  await expect(menu.getByLabel('Netto', { exact: true })).toBeChecked()
  await menu.getByLabel('Datum', { exact: true }).check()
  const enabledChoices = menu.locator('input:checked:enabled')
  while (await enabledChoices.count()) await enabledChoices.first().uncheck()
  await expect(menu.getByRole('checkbox', { checked: true })).toHaveCount(1)
  await expect(menu.getByRole('checkbox', { checked: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 750, height: 650 })
  await expect(table).toHaveClass(/journal-table--compact/)
  await date.click({ button: 'right' })
  await menu.getByLabel('Art', { exact: true }).check()
  await expect(table).not.toHaveClass(/journal-table--compact/)
  await expect(art).toBeVisible()
  await expect.poll(() => page.evaluate(async () => {
    const result = await window.api.settings.get({ key: 'journal.cols' })
    return JSON.parse(String(result.value)).type
  })).toBe(true)
})

test('advances search and status filters show matching recipients and a clear detail view', async () => {
  await page.setViewportSize({ width: 1500, height: 960 })
  await page.evaluate(async () => {
    await window.api.advances.create({ recipientName: 'Merle Beckord', issuedAt: '2026-09-01', amount: 500, notes: 'Ferienprogramm Material' })
    await window.api.advances.create({ recipientName: 'Nikolas Häfner', issuedAt: '2026-08-11', amount: 1000 })
    const completed = await window.api.advances.create({ recipientName: 'Julia Lehmann', issuedAt: '2026-08-01', amount: 250, notes: 'Sommerausflug' })
    await window.api.advances.resolve({ id: completed.id })
    const byName = await window.api.advances.list({ q: 'Merle', status: 'OPEN' })
    if (byName.total !== 1) throw new Error('Name search did not return one open advance')
    const byNote = await window.api.advances.list({ q: 'Sommerausflug', status: 'RESOLVED' })
    if (byNote.total !== 1) throw new Error('Note and resolved status search failed')
    const combined = await window.api.advances.list({ q: 'Merle', status: 'RESOLVED' })
    if (combined.total !== 0) throw new Error('Status filter returned an open advance')
  })
  await page.getByRole('button', { name: 'Vorschüsse', exact: true }).click()
  const recipients = page.locator('.advances-recipient-row')
  const search = page.getByRole('textbox', { name: 'Vorschüsse durchsuchen' })
  const status = page.getByRole('button', { name: 'Status filtern' })
  await expect(recipients).toHaveCount(2)
  await expect(page.getByRole('region', { name: 'Ausgewählter Vorschuss' })).toContainText('Merle Beckord')
  await expect(page.locator('.advances-page')).not.toContainText('Ablauf eines Vorschusses')
  await search.fill('Niko')
  await expect(recipients).toHaveCount(1)
  await expect(recipients).toContainText('Nikolas Häfner')
  await expect(page.locator('.advances-person h2')).toHaveText('Nikolas Häfner')
  await status.click()
  await page.getByRole('option', { name: 'Erledigt', exact: true }).click()
  await expect(recipients).toHaveCount(0)
  await expect(page.locator('.advances-person-card')).toHaveCount(0)
  await search.fill('Sommerausflug')
  await expect(recipients).toHaveCount(1)
  await expect(recipients).toContainText('Julia Lehmann')
  await expect(page.locator('.advances-person-card')).toContainText('Erledigt')
  await expect(page.getByRole('button', { name: 'Auflösen', exact: true })).toBeDisabled()
  await search.fill('')
  await status.click()
  await page.getByRole('option', { name: 'Alle', exact: true }).click()
  await expect(recipients).toHaveCount(3)
  await recipients.filter({ hasText: 'Merle Beckord' }).click()
  await expect(page.locator('.advances-person h2')).toHaveText('Merle Beckord')
  await expect(page.locator('.advances-note')).toContainText('Ferienprogramm Material')
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.screenshot({ path: 'test-results/advances-redesign-dark.png', fullPage: true })
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
  await page.screenshot({ path: 'test-results/advances-redesign-light.png', fullPage: true })
  await page.setViewportSize({ width: 600, height: 900 })
  await page.screenshot({ path: 'test-results/advances-redesign-narrow.png', fullPage: true })
  expect(await page.locator('.advances-page').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await recipients.filter({ hasText: 'Nikolas Häfner' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.advances-person h2')).toHaveText('Nikolas Häfner')
  await page.getByRole('button', { name: '+ Buchung', exact: true }).click()
  await expect(page.locator('.advances-purchase-flyout-anchor')).toBeVisible()
})


test('advances show spending progress, colored purchase rows and compact creation', async () => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  const advanceId = await page.evaluate(async () => {
    const { paymentAccounts } = await window.api.app.bootstrap()
    const account = paymentAccounts[0]
    const budget = await window.api.budgets.upsert({ year: 2026, sphere: 'IDEELL', name: 'Sommerprogramm', amountPlanned: 2000, color: '#26836c' })
    const binding = await window.api.bindings.upsert({ code: 'FERIEN', name: 'Ferienfreizeit', budget: 2000, color: '#6951a0' })
    const advance = await window.api.advances.create({ recipientName: 'Merle Beckord', issuedAt: '2026-09-01', amount: 500 })
    await window.api.advances.purchases.create({ advanceId: advance.id, date: '2026-09-08', type: 'OUT', sphere: 'IDEELL', description: 'Würstchen zum Grillen', grossAmount: 100, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id, budgets: [{ budgetId: budget.id, amount: 100 }], earmarks: [{ earmarkId: binding.id, amount: 100 }], files: [{ name: 'beleg.txt', mime: 'text/plain', dataBase64: btoa('Beleg') }] })
    return advance.id
  })
  await page.getByRole('button', { name: 'Vorschüsse', exact: true }).click()
  const progress = page.getByRole('progressbar', { name: 'Ausgegeben: Merle Beckord' })
  await expect(progress).toHaveAttribute('value', '100')
  await expect(progress).toHaveAttribute('max', '500')
  const purchase = page.locator('.advance-purchase')
  await expect(purchase).toContainText('Würstchen zum Grillen')
  await expect(purchase).toContainText('Sommerprogramm')
  await expect(purchase).toContainText('FERIEN')
  await expect(purchase.locator('.advance-purchase-files')).toContainText('1')
  expect(await page.locator('.advances-page').evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
  await purchase.getByRole('button', { name: 'Buchung bearbeiten' }).click()
  await expect(page.locator('.advances-purchase-flyout-anchor')).toBeVisible()
  await page.getByRole('button', { name: 'Buchungsflyout schließen' }).click()
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.screenshot({ path: 'test-results/advances-purchase-rows.png', fullPage: true })
  await page.getByRole('button', { name: '+ Vorschuss', exact: true }).click()
  const create = page.getByRole('dialog', { name: 'Vorschuss erfassen', exact: true })
  await expect(create.locator('.compact-booking-popup')).toBeVisible()
  await expect(create.locator('#advance-recipient')).toBeFocused()
  await create.locator('#advance-recipient').fill('Nikolas Häfner')
  await create.locator('#advance-amount').fill('1000')
  await expect(create.getByLabel('Notiz', { exact: true })).toBeHidden()
  await page.screenshot({ path: 'test-results/advances-create-flyout.png', animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(create).toHaveCount(0)
  await expect(page.getByRole('button', { name: '+ Vorschuss', exact: true })).toBeFocused()
  await page.getByRole('button', { name: '+ Vorschuss', exact: true }).click()
  await expect(create.locator('#advance-recipient')).toHaveValue('Nikolas Häfner')
  await create.locator('summary').click()
  await create.getByLabel('Notiz', { exact: true }).fill('Material für das Jugendhaus')
  await create.getByRole('button', { name: 'Vorschuss erfassen', exact: true }).click()
  await expect(create).toHaveCount(0)
  await expect(page.locator('.advances-person h2')).toHaveText('Nikolas Häfner')
  await expect(page.locator('.advances-note')).toContainText('Material für das Jugendhaus')
  await page.locator('.advances-recipient-row').filter({ hasText: 'Merle Beckord' }).click()
  await page.setViewportSize({ width: 600, height: 900 })
  await expect(purchase).toBeVisible()
  expect(await page.locator('.advances-page').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await purchase.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/advances-purchase-rows-narrow.png' })
  await page.evaluate(async id => {
    await window.api.advances.resolve({ id })
    const result = await window.api.advances.list({ status: 'RESOLVED', q: 'Merle' })
    if (result.rows[0]?.spentAmount !== 100) throw new Error('Resolved advance lost its spending progress')
  }, advanceId)
})

test('monthly charts start at the newest months in dashboard and reports', async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.evaluate(async () => {
    const now = new Date()
    const account = (await window.api.app.bootstrap()).paymentAccounts[0]
    for (let index = 0; index < 24; index++) {
      const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 23 + index, 1)).toISOString().slice(0, 10)
      await window.api.vouchers.create({ date, type: 'IN', sphere: 'IDEELL', description: `Monatswert ${index}`, grossAmount: 100, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
    }
    window.api.app.notifyDataChanged(['vouchers'])
  })
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  const chart = page.locator('.dp-monthly .dp-chart')
  const distanceFromEnd = (element: Element) => element.scrollWidth - element.clientWidth - element.scrollLeft
  const stacked = page.getByRole('article', { name: 'Gestapelte Monatsentwicklung' })
  const stackedChart = stacked.locator('.dp-stack-scroll')
  await expect(stackedChart.locator('.dp-stack-month')).toHaveCount(24)
  expect(await stackedChart.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true)
  await expect.poll(() => stackedChart.evaluate(distanceFromEnd)).toBeLessThanOrEqual(1)
  await stackedChart.evaluate(element => { element.scrollLeft = 0 })
  await stacked.getByRole('button', { name: 'Tags', exact: true }).click()
  expect(await stackedChart.evaluate(element => element.scrollLeft)).toBe(0)
  await stacked.getByRole('button', { name: 'Tabelle', exact: true }).click()
  await stacked.getByRole('button', { name: 'Diagramm', exact: true }).click()
  await expect.poll(() => stackedChart.evaluate(distanceFromEnd)).toBeLessThanOrEqual(1)
  await expect(page.locator('.dp-month')).toHaveCount(24)
  expect(await chart.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true)
  await expect.poll(() => chart.evaluate(distanceFromEnd)).toBeLessThanOrEqual(1)
  await chart.evaluate(element => { element.scrollLeft = 0 })
  await expect.poll(() => chart.evaluate(element => element.scrollLeft)).toBe(0)
  await page.locator('.dp-monthly').getByRole('button', { name: 'Ausgaben', exact: true }).click()
  expect(await chart.evaluate(element => element.scrollLeft)).toBe(0)
  await page.getByRole('button', { name: '3M', exact: true }).click()
  await expect(page.locator('.dp-month')).toHaveCount(3)
  await page.getByRole('button', { name: 'Gesamt', exact: true }).click()
  await expect(page.locator('.dp-month')).toHaveCount(24)
  await expect.poll(() => chart.evaluate(distanceFromEnd)).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 960, height: 900 })
  await expect.poll(() => chart.evaluate(distanceFromEnd)).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: 'Reports', exact: true }).click()
  const report = page.locator('.report-chart-scroll').filter({ has: page.getByRole('img', { name: 'Monatsverlauf', exact: true }) })
  await expect(report.getByRole('img', { name: 'Monatsverlauf' })).toBeVisible()
  for (const name of ['Monatsverlauf', 'IN vs OUT']) {
    const svg = page.getByRole('img', { name, exact: true })
    await expect(svg.locator('.report-chart-month-guide')).toHaveCount(24)
    await expect(svg.locator('.report-chart-value-guide').first()).not.toHaveCSS('stroke', 'none')
    await expect(svg.locator('.report-chart-zero')).toHaveCount(1)
  }
  expect(await report.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true)
  await expect.poll(() => report.evaluate(distanceFromEnd)).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 780, height: 900 })
  await expect.poll(() => report.evaluate(distanceFromEnd)).toBeLessThanOrEqual(1)
  await report.evaluate(element => { element.scrollLeft = 0 })
  await expect.poll(() => report.evaluate(element => element.scrollLeft)).toBe(0)
})

test('dashboard tasks navigate to overdue payables and receivables with actual unpaid balances', async () => {
  const fixture = await page.evaluate(async () => {
    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(`${today}T12:00:00Z`)
    yesterday.setUTCDate(yesterday.getUTCDate() - 1)
    const dueDate = yesterday.toISOString().slice(0, 10)
    const base = { date: today, dueDate, grossAmount: 100, sphere: 'IDEELL' as const, autoPost: false }
    const partial = await window.api.invoices.create({ ...base, party: 'Teilbezahlt offen', voucherType: 'OUT' })
    await window.api.invoices.addPayment({ invoiceId: partial.id, date: today, amount: 40 })
    const paid = await window.api.invoices.create({ ...base, party: 'Vollständig bezahlt', voucherType: 'OUT' })
    await window.api.invoices.addPayment({ invoiceId: paid.id, date: today, amount: 100 })
    await window.api.invoices.create({ ...base, party: 'Offene Forderung', voucherType: 'IN', grossAmount: 90 })
    await window.api.invoices.create({ ...base, party: 'Heute fällig', voucherType: 'OUT', dueDate: today, grossAmount: 20 })
    const tasks = await window.api.app.dashboardTasks({ today })
    const list = await window.api.invoices.list({ unpaidOnly: true, voucherType: 'OUT', limit: 1 })
    const summary = await window.api.invoices.summary({ unpaidOnly: true, voucherType: 'OUT' })
    window.api.app.notifyDataChanged(['invoices', 'vouchers'])
    return { tasks, list, summary }
  })
  expect(fixture.tasks.groups.find(group => group.kind === 'invoices')?.items.find(item => item.title === 'Teilbezahlt offen')?.amount).toBe(60)
  expect(fixture.list.total).toBe(2)
  expect(fixture.list.rows[0].status).toBe('PARTIAL')
  expect(fixture.summary.remainingOut).toBe(80)
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Was zu tun ist' })).toBeVisible()
  const tasks = page.locator('.dp-tasks')
  await tasks.getByRole('button', { name: 'Verbindlichkeiten', exact: true }).click()
  await page.getByRole('dialog', { name: 'Verbindlichkeiten', exact: true }).getByRole('button', { name: 'In der passenden Ansicht öffnen' }).click()
  await expect(page.locator('.app-main')).toContainText('Aufgabenfilter: überfällige Verbindlichkeiten')
  await expect(page.locator('.app-main tbody')).toContainText('Teilbezahlt offen')
  await expect(page.locator('.app-main tbody')).not.toContainText('Heute fällig')
  await expect(page.locator('.app-main tbody')).not.toContainText('Vollständig bezahlt')
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await tasks.getByRole('button', { name: 'Offene Forderungen', exact: true }).click()
  await page.getByRole('dialog', { name: 'Offene Forderungen', exact: true }).getByRole('button', { name: 'In der passenden Ansicht öffnen' }).click()
  await expect(page.locator('.app-main')).toContainText('Aufgabenfilter: überfällige Forderungen')
  await expect(page.locator('.app-main tbody')).toContainText('Offene Forderung')
  await expect(page.locator('.app-main tbody')).not.toContainText('Teilbezahlt offen')
  await page.getByRole('button', { name: 'Filter zurücksetzen', exact: true }).click()
  await expect(page.locator('.app-main tbody')).toContainText('Vollständig bezahlt')
})

test('confirmed contribution retries and partial payments agree with the bank and member ledger', async () => {
  const result = await page.evaluate(async () => {
    const organizationId = (await window.api.organizations.active()).organization!.id
    const { id: memberId } = await window.api.members.create({
      memberNo: 'B-01', name: 'Beitragstest', status: 'ACTIVE', join_date: '2026-01-01',
      contribution_amount: 50.10, contribution_interval: 'YEARLY'
    })
    const { paymentAccounts } = await window.api.app.bootstrap()
    const paymentAccountId = paymentAccounts.find(item => item.kind === 'BANK')!.id
    const command = {
      organizationId, requestId: crypto.randomUUID(), memberId, interval: 'YEARLY' as const, periodKey: '2026',
      date: '2026-01-03', paymentAccountId, paymentMethod: 'BANK' as const, tags: [], amount: 25.05, description: 'Beitrag'
    }
    const rejected = await Promise.allSettled([
      window.api.payments.bookContribution({ ...command, amount: 50.11 }),
      window.api.payments.bookContribution({ ...command, organizationId: 'anderer-verein' })
    ])
    const before = await window.api.vouchers.list({ limit: 5 })
    const first = await Promise.all([window.api.payments.bookContribution(command), window.api.payments.bookContribution(command)])
    await window.api.payments.bookContribution({ ...command, requestId: crypto.randomUUID() })
    const { total, rows } = await window.api.vouchers.list({ limit: 5 })
    const periods = await window.api.payments.periods({ memberId, through: '2026-12-31' })
    const balance = await window.api.reports.cashBalance({ paymentAccountId })
    return {
      rejected: rejected.map(item => item.status), before: before.total, ids: first.map(entry => entry.id),
      total, cents: rows.reduce((sum, row) => sum + Math.round(row.grossAmount * 100), 0),
      period: periods.find(item => item.periodKey === '2026'), bank: balance.BANK
    }
  })
  expect(result.rejected).toEqual(['rejected', 'rejected'])
  expect(result.ids[0]).toBe(result.ids[1])
  expect(result).toMatchObject({ before: 0, total: 2, cents: 5010, bank: 50.10, period: { paidAmount: 50.10, remaining: 0 } })
})

for (const presentation of ['Dialog', 'Eigenes Fenster'] as const) {
  test(`booking edits preserve VAT and discard unsaved changes in ${presentation}`, async () => {
    await chooseBookingEntryPresentation(presentation)
    await page.locator('#toggle-voucher-delete-mode').check()
    await page.locator('#toggle-booking-edit-tabs').uncheck()
    const id = await page.evaluate(async () => {
      const { paymentAccounts } = await window.api.app.bootstrap()
      const account = paymentAccounts.find(item => item.kind === 'BANK')!
      const voucher = await window.api.vouchers.create({
        date: new Date().toISOString().slice(0, 10), type: 'IN', sphere: 'IDEELL', description: 'Eintritt',
        grossAmount: 119, vatRate: 19, paymentMethod: 'BANK', paymentAccountId: account.id
      })
      return voucher.id
    })
    await chooseBookingView('Buchungen Plus')
    const openEdit = async () => {
      const next = presentation === 'Dialog' ? Promise.resolve(page) : electronApp.waitForEvent('window')
      await page.locator('.bp-inspector').getByRole('button', { name: 'Bearbeiten', exact: true }).click()
      return next
    }
    const readRow = () => page.evaluate(async voucherId => {
      const result = await window.api.vouchers.list({ limit: 1, voucherIds: [voucherId] })
      return result.rows[0]
    }, id)
    let editorPage = await openEdit()
    await editorPage.locator('#quick-add-description').fill('Eintritt bestätigt')
    await editorPage.locator('.quick-add-modal').getByRole('button', {
      name: presentation === 'Dialog' ? 'Änderungen speichern' : 'Speichern', exact: true
    }).click()
    await expect.poll(readRow).toMatchObject({ description: 'Eintritt bestätigt', netAmount: 100, vatAmount: 19, grossAmount: 119 })
    if (presentation === 'Eigenes Fenster') await expect.poll(() => editorPage.isClosed()).toBe(true)
    editorPage = await openEdit()
    await editorPage.locator('#quick-add-description').fill('Verworfene Änderung')
    await editorPage.locator('.quick-add-modal').getByRole('button', { name: 'Schließen', exact: true }).click()
    await editorPage.getByRole('button', {
      name: presentation === 'Dialog' ? 'Änderungen verwerfen' : 'Verwerfen', exact: true
    }).click()
    if (presentation === 'Dialog') await expect(page.locator('.quick-add-modal')).toHaveCount(0)
    else await expect.poll(() => editorPage.isClosed()).toBe(true)
    expect(await readRow()).toMatchObject({ description: 'Eintritt bestätigt', netAmount: 100, vatAmount: 19, grossAmount: 119 })
  })
}

test('global search opens settings sections, changes appearance and finds bookings across years', async () => {
  await chooseBookingView('Buchungen Plus')
  const id = await page.evaluate(async () => {
    const account = (await window.api.app.bootstrap()).paymentAccounts[0]
    await window.api.settings.set({ key: 'ui.workYearSettings', value: { enabled: true, year: 2026, showAll: false } })
    let id = 0
    for (let i = 1; i <= 4; i++) {
      const row = await window.api.vouchers.create({ date: '2023-06-15', type: 'OUT', sphere: 'IDEELL', description: 'Suchprobe ' + i,
        grossAmount: 75, vatRate: 0, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK', paymentAccountId: account.id })
      id = row.id
    }
    return id
  })
  await page.reload()
  const trigger = page.getByRole('button', { name: 'Globale Suche', exact: true })
  await trigger.click()
  const panel = page.getByRole('dialog', { name: 'Globale Suche' })
  const input = panel.getByRole('textbox')
  await input.fill('Design')
  await panel.getByRole('button', { name: 'Erscheinungsbild direkt ändern' }).click()
  await panel.getByLabel('Farb-Theme').selectOption('ocean-breeze')
  await panel.getByLabel('Hintergrundbild').selectOption('foggy-forest')
  await expect(page.locator('html')).toHaveAttribute('data-color-theme', 'ocean-breeze')
  await expect(page.locator('html')).toHaveAttribute('data-background-image', 'foggy-forest')
  await panel.getByRole('button', { name: /Farben & Hintergrund/ }).click()
  await expect(page.locator('#settings-appearance')).toBeFocused()
  await page.keyboard.press('Control+k')
  await input.fill('#' + id)
  await expect(panel.locator('.global-search-booking')).toHaveCount(1)
  await input.press('Enter')
  await expect(page.locator('.voucher-info-modal')).toContainText('Suchprobe 4')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+k')
  await input.fill('Suchprobe')
  await expect(panel.locator('.global-search-booking')).toHaveCount(3)
  await panel.getByRole('button', { name: 'Alle 4 Buchungstreffer anzeigen' }).click()
  await expect(page.locator('.app-main')).toContainText('Suchprobe 1')
  await expect(page.locator('.app-main')).toContainText('Suchprobe 4')
  await chooseBookingView('Buchungen (klassisch)')
  await page.keyboard.press('Control+k')
  await input.fill('Suchprobe')
  await panel.getByRole('button', { name: 'Alle 4 Buchungstreffer anzeigen' }).click()
  await expect(page.locator('.app-main')).toContainText('Suchprobe 1')
  await page.keyboard.press('Control+k')
  await input.fill('Bankimport')
  await input.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(panel).toHaveCount(0)
  await expect(page.locator('[data-shortcut-nav="Bankimport"]')).toHaveAttribute('aria-current', 'page')
})

test('global search distinguishes members, bookings and unpaid invoices and opens their records', async ({}, info) => {
  await page.evaluate(async () => {
    const account = (await window.api.app.bootstrap()).paymentAccounts[0]
    await window.api.members.create({ name: 'Anna Müller', status: 'ACTIVE', memberNo: 'M-817', join_date: '2026-01-01', email: 'anna@example.org' })
    const base = { date: '2026-11-01', dueDate: '2026-11-30', grossAmount: 100, sphere: 'IDEELL' as const, autoPost: false, party: 'Anna Müller' }
    const partial = await window.api.invoices.create({ ...base, invoiceNo: 'R-817', voucherType: 'IN' })
    await window.api.invoices.addPayment({ invoiceId: partial.id, date: base.date, amount: 30 })
    const paid = await window.api.invoices.create({ ...base, invoiceNo: 'R-erledigt', voucherType: 'OUT' })
    await window.api.invoices.addPayment({ invoiceId: paid.id, date: base.date, amount: 100 })
    await window.api.vouchers.create({ date: base.date, type: 'IN', sphere: 'IDEELL', description: 'Beitrag Müller', grossAmount: 30,
      vatRate: 0, paymentAccountId: account.id, paymentMethod: account.kind === 'CASH' ? 'BAR' : 'BANK' })
  })
  const search = page.getByRole('dialog', { name: 'Globale Suche' })
  const input = search.getByRole('textbox')
  await page.getByRole('button', { name: 'Globale Suche', exact: true }).click()
  await input.fill('Müller')
  await expect(search.locator('.global-search-member')).toContainText('M-817')
  await expect(search.locator('.global-search-booking').first()).toBeVisible()
  await expect(search.locator('.global-search-invoice')).toContainText('70,00')
  await expect(search).not.toContainText('R-erledigt')
  await search.screenshot({ path: info.outputPath('gemischte-suchergebnisse.png') })
  await search.getByRole('button', { name: 'Mitglieder', exact: true }).click()
  await expect(search.locator('.global-search-booking, .global-search-invoice')).toHaveCount(0)
  await search.locator('.global-search-member').click()
  await expect(page.locator('#member-name')).toHaveValue('Anna Müller')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+k')
  await input.fill('Müller')
  await search.getByRole('button', { name: 'Rechnungen', exact: true }).click()
  await expect(search.locator('.global-search-member, .global-search-booking')).toHaveCount(0)
  await search.locator('.global-search-invoice').click()
  await expect(page.getByRole('dialog', { name: 'Rechnungsdetails' })).toContainText('R-817')
})

test('reorders navigation modules by drag and arrows and restores their positions after reload', async () => {
  const sidebar = page.getByRole('navigation', { name: 'Seitenleiste' })
  const menu = page.getByRole('dialog', { name: 'Module anzeigen' })
  const openMenu = () => sidebar.getByRole('button', { name: 'Dashboard', exact: true }).click({ button: 'right' })
  const label = (name: string) => menu.getByRole('checkbox', { name: name + ' in Navigation anzeigen', exact: true })
  await openMenu()
  await menu.getByRole('button', { name: 'Buchungen nach oben verschieben', exact: true }).click()
  await expect(sidebar.locator('[data-shortcut-nav]').first()).toHaveAttribute('data-shortcut-nav', 'Buchungen')
  await expect(label('Buchungen')).toBeDisabled()
  await label('Reports').locator('..').dragTo(label('Buchungen').locator('..'))
  await expect(sidebar.locator('[data-shortcut-nav]').first()).toHaveAttribute('data-shortcut-nav', 'Reports')
  await label('Reports').uncheck()
  await expect(sidebar.locator('[data-shortcut-nav]').first()).toHaveAttribute('data-shortcut-nav', 'Buchungen')
  await page.reload()
  await openMenu()
  await expect(menu.getByRole('checkbox').first()).toHaveAccessibleName('Reports in Navigation anzeigen')
  await label('Reports').check()
  await expect(sidebar.locator('[data-shortcut-nav]').first()).toHaveAttribute('data-shortcut-nav', 'Reports')
  await page.evaluate(() => localStorage.setItem('ui.navLayout', 'top'))
  await page.reload()
  await expect(page.locator('.top-nav [data-shortcut-nav]').first()).toHaveAttribute('data-shortcut-nav', 'Reports')
})

test('edits opening allocations in both journals without booking turnover', async () => {
  const account = await page.evaluate(async () => {
    const account = (await window.api.paymentAccounts.list()).rows[0]
    const date = new Date().getFullYear() + '-01-01'
    await window.api.bindings.upsert({ code: 'JUG', name: 'Jugendcamp' })
    await window.api.paymentAccounts.upsert({ id: account.id, name: account.name, kind: account.kind, color: '#298c75' })
    const bank = await window.api.paymentAccounts.upsert({ name: 'Zweitkonto', kind: 'BANK' })
    await window.api.paymentAccounts.setOpenings([
      { accountId: account.id, previous: null, opening: { date, amountCents: 120000 } },
      { accountId: bank.id, previous: null, opening: { date, amountCents: -15000 } }
    ])
    return account
  })
  for (const [view, amount] of [['Buchungen (klassisch)', '750'], ['Buchungen Plus', '600']] as const) {
    await chooseBookingView(view)
    const summary = page.locator('.journal-openings')
    const overview = page.getByRole('dialog', { name: 'Anfangsbestände (2)' })
    await expect(summary).toContainText('1.050,00 €')
    const open = page.getByRole('button', { name: `Zuordnungen für ${account.name} bearbeiten` })
    await expect(open).toBeHidden()
    await summary.focus()
    await page.keyboard.press('Enter')
    await expect(overview).toContainText('Zweitkonto')
    const accountRow = overview.getByRole('listitem').filter({ has: open })
    await expect(accountRow.locator(':scope > svg')).toHaveCSS('stroke', 'rgb(41, 140, 117)')
    await open.click()
    const editor = page.getByRole('dialog', { name: 'Anfangsbestand zuordnen' })
    await page.evaluate(() => document.documentElement.dataset.glassModals = 'true')
    await expect(editor.locator('form')).toHaveCSS('backdrop-filter', 'none')
    const surface = await editor.locator('header').evaluate(el => getComputedStyle(el).backgroundColor)
    await expect(editor.locator('form')).toHaveCSS('background-color', surface)
    await expect(editor.getByRole('definition').first()).toHaveText('1.200,00 €')
    await expect(editor.locator('time')).toHaveText('01.01.' + new Date().getFullYear())
    await expect(editor.locator('input[type=date], input[readonly]')).toHaveCount(0)
    if (view === 'Buchungen (klassisch)') {
      await editor.getByRole('button', { name: 'Zweckbindung hinzufügen' }).click()
      await editor.getByLabel('Zweckbindung 1', { exact: true }).selectOption({ label: 'JUG · Jugendcamp' })
    } else await expect(editor.getByLabel('Zweckbindungsbetrag 1')).toHaveValue('750')
    await editor.getByLabel('Zweckbindungsbetrag 1').fill(amount)
    await editor.getByRole('button', { name: 'Speichern' }).click()
    await expect(editor).toHaveCount(0)
    await summary.click()
    await expect(accountRow).toContainText(`Zweckbindung Jugendcamp · ${amount},00 €`)
    await summary.click()
    await expect(open).toBeHidden()
    const snapshot = await page.evaluate(async id => ({
      account: (await window.api.paymentAccounts.list()).rows.find(a => a.id === id),
      count: (await window.api.vouchers.list({ paymentAccountId: id })).total
    }), account.id)
    expect(snapshot.count).toBe(0)
    expect(snapshot.account?.openingCents).toBe(120000)
    expect(snapshot.account?.openingAllocations?.[0]?.amountCents).toBe(Number(amount) * 100)
  }
  await page.getByRole('button', { name: 'Zweckbindungen', exact: true }).click()
  const earmark = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Jugendcamp/ }) })
  await expect(earmark.locator('[data-label="Zugewiesene Mittel"]')).toHaveText('600,00 €')
  await expect(earmark.locator('[data-label="Verfügbar"]')).toHaveText('600,00 €')
  await expect(earmark.locator('[data-label="Verwendet"]')).toHaveText('0,00 €')
  await expect(earmark.locator('[data-label="Monatsverlauf"]')).toContainText('Keine Buchungen')
  await page.evaluate(async ({ id, kind }) => {
    const binding = (await window.api.bindings.list({})).rows.find(row => row.code === 'JUG')!
    for (const [type, grossAmount] of [['IN', 500], ['OUT', 300]] as const) {
      await window.api.vouchers.create({ date: new Date().toISOString().slice(0, 10), type, sphere: 'IDEELL',
        description: 'Jugendcamp', paymentAccountId: id, paymentMethod: kind === 'CASH' ? 'BAR' : 'BANK',
        grossAmount, vatRate: 0, earmarks: [{ earmarkId: binding.id, amount: grossAmount }] })
    }
    window.api.app.notifyDataChanged(['vouchers'])
  }, account)
  await expect(earmark.locator('[data-label="Zugewiesene Mittel"]')).toHaveText('1.100,00 €')
  await expect(earmark.locator('[data-label="Verwendet"]')).toHaveText('300,00 €')
  await expect(earmark.locator('[data-label="Verfügbar"]')).toHaveText('800,00 €')
  await earmark.getByRole('button', { name: 'Jugendcamp: Details anzeigen' }).click()
  await expect(page.getByRole('table', { name: /Monatswerte/ }).getByRole('cell')).toHaveText(['500,00 €', '300,00 €', '200,00 €'])
})

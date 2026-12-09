import { expect, test } from '@playwright/test'
import { build } from 'esbuild'
import { mkdir, readFile } from 'node:fs/promises'
let script: string
let styles: string

test.beforeAll(async () => {
  const result = await build({ stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import React, { useState } from 'react'
    import { createRoot } from 'react-dom/client'
    import SetupWizardModal from './src/renderer/components/modals/SetupWizardModal'
    window.writes = []; window.preferences = []; window.tagsSaved = []; window.folderChanges = []
    window.failKey = ''; window.failLoad = false; window.cancelPicker = false
    const settings = { 'org.name': 'Testverein', 'org.cashier': 'Alex', 'backup.auto': 'OFF', 'backup.intervalDays': 14 }
    window.accountWrites = []; window.aiWrites = []
    window.api = {
      ai: { settings: {
        get: async (provider = 'openai') => ({ provider, hasApiKey: provider === 'mittwald' }),
        set: async input => { window.aiWrites.push(input); return { ok: true } }
      } },
      budgets: { list: async () => ({ rows: [] }) }, bindings: { list: async () => ({ rows: [] }) },
      paymentAccounts: { list: async () => ({ rows: [{ id: 1, name: 'Bank', kind: 'BANK', sortOrder: 1, isActive: 1, openingDate: null, openingCents: null }] }), configureSetup: async changes => { window.accountWrites.push(changes); return { rows: [] } } },
      settings: { get: async ({key}) => { if (window.failLoad) throw new Error('Laden fehlgeschlagen'); return { value: settings[key] } }, set: async value => { if (value.key === window.failKey) throw new Error('Speichern fehlgeschlagen'); window.writes.push(value); settings[value.key] = value.value; return { ok: true } } },
      organizations: { active: async () => ({ organization: { id: 'org1', name: 'Testverein', profile: window.profile || 'NONPROFIT' } }), setAppearance: async value => { window.preferences.push(value); return { success: true } } },
      backup: { getDir: async () => ({ ok: true, dir: 'C:\\\\Backups' }), pickDir: async () => window.cancelPicker ? ({ ok: false, canceled: true }) : ({ ok: true, dir: 'D:\\\\VereinO' }), setDir: async ({dir}) => { window.folderChanges.push(dir); return { ok: true, dir, moved: 0 } } },
      tags: { list: async () => ({ rows: [{ name: 'Material' }, ...window.tagsSaved] }), upsert: async value => { window.tagsSaved.push(value); return { id: 1 } } }
    }
    localStorage.setItem('journalCols', 'existing-columns'); localStorage.setItem('journalColsOrder', 'existing-order'); localStorage.setItem('ui.quickAddAfterSave', 'new')
    function Harness() {
      const [open, setOpen] = useState(true)
      const [view, setView] = useState('plus')
      const [theme, setTheme] = useState('earthy-tones')
      return <><button onClick={() => setOpen(true)}>Setup öffnen</button><div data-testid="active-view">{view}</div><div data-testid="active-theme">{theme}</div>{open && <SetupWizardModal bookingView={view} setBookingView={setView} colorTheme={theme} setColorTheme={setTheme} existingTags={[{ name: 'Material' }]} onClose={() => setOpen(false)} notify={() => {}} />}</>
    }
    createRoot(document.getElementById('root')).render(<Harness />)
  ` }, bundle: true, write: false, platform: 'browser', jsx: 'automatic', loader: { '.css': 'empty', '.ico': 'dataurl' }, define: { 'process.env.NODE_ENV': '"production"' } })
  script = result.outputFiles[0].text
  styles = (await Promise.all(['src/renderer/styles.css', 'src/renderer/components/modalHeader.css', 'src/renderer/components/modals/setupBookingView.css', 'src/renderer/components/modals/setupWizard.css'].map(path => readFile(path, 'utf8')))).join('\n')
})

test.beforeEach(async ({ page }) => {
  await page.route('http://setup.test/', route => route.fulfill({ contentType: 'text/html', body: '<html data-theme="dark" data-color-theme="earthy-tones"><body><div id="root"></div></body></html>' }))
  await page.goto('http://setup.test/')
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.addStyleTag({ content: styles })
  await page.addScriptTag({ content: script })
  await expect(page.getByLabel(/Name der Organisation/)).toHaveValue('Testverein')
})

for (const view of ['plus', 'classic'] as const) {
  test(`six-step setup applies ${view} only at completion and preserves workflow and columns`, async ({ page }) => {
    await page.getByLabel(/Name der Organisation/).fill('Neuer Vereinsname')
    await page.getByRole('button', { name: 'Weiter', exact: true }).click()
    await page.getByRole('radio', { name: view === 'plus' ? 'Buchungen Plus' : 'Buchungen klassisch' }).check()
    await page.getByText('Farbschema anpassen').click()
    await page.getByRole('button', { name: 'Ocean Breeze', exact: true }).click()
    await expect(page.getByTestId('active-theme')).toHaveText('earthy-tones')
    await expect(page.getByTestId('active-view')).toHaveText('plus')
    await page.getByRole('button', { name: 'Weiter', exact: true }).click()
    await expect(page.getByRole('radio', { name: /Manuell sichern/ })).toBeChecked()
    await page.getByRole('radio', { name: /Automatisch sichern/ }).check()
    await page.getByLabel('Intervall', { exact: true }).selectOption('7')
    await page.getByRole('button', { name: 'Ordner wählen…' }).click()
    await expect(page.getByLabel('Sicherungsordner', { exact: true })).toHaveValue('D:\\VereinO')
    await expect.poll(() => page.evaluate(() => (window as any).folderChanges.length)).toBe(0)
    await page.getByRole('button', { name: 'Weiter', exact: true }).click()
    await page.getByRole('button', { name: 'Weiter', exact: true }).click()
    await page.getByRole('button', { name: 'Überspringen', exact: true }).click()
    await expect(page.locator('.setup-review')).toContainText('Neuer Vereinsname')
    await expect.poll(() => page.evaluate(() => (window as any).writes.length)).toBe(0)
    await page.getByText('Starter-Tags hinzufügen').click()
    await expect(page.getByRole('checkbox', { name: /Material/ })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: /Material/ })).toBeDisabled()
    await page.getByRole('checkbox', { name: 'Spende', exact: true }).check()
    await page.getByLabel('Eigener Tag', { exact: true }).fill('Sommerfest')
    await page.getByLabel('Eigener Tag', { exact: true }).press('Enter')
    await page.getByRole('button', { name: 'VereinO starten', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByTestId('active-view')).toHaveText(view)
    await expect(page.getByTestId('active-theme')).toHaveText('ocean-breeze')
    expect(await page.evaluate(() => (window as any).writes)).toEqual([{key:'org.name',value:'Neuer Vereinsname'},{key:'org.cashier',value:'Alex'},{key:'backup.auto',value:'SILENT'},{key:'backup.intervalDays',value:7},{key:'setup.completed',value:true}])
    expect(await page.evaluate(() => (window as any).tagsSaved)).toEqual([{name:'Spende',color:'#1565C0'},{name:'Sommerfest'}])
    expect(await page.evaluate(() => (window as any).preferences)).toEqual([{orgId:'org1',colorTheme:'ocean-breeze',bookingView:view}])
    expect(await page.evaluate(() => [localStorage.getItem('journalCols'),localStorage.getItem('journalColsOrder'),localStorage.getItem('ui.quickAddAfterSave')])).toEqual(['existing-columns','existing-order','new'])
  })
}

test('numbered steps open directly, preserve account drafts and validate them before saving', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Einrichtungsschritte' })
  const accounts = nav.getByRole('button', { name: 'Schritt 4: Konten' })
  const review = nav.getByRole('button', { name: 'Schritt 6: Startklar' })
  await accounts.locator('.setup-step-number').click()
  await expect(accounts).toHaveAttribute('aria-current', 'step')
  await page.getByRole('checkbox', { name: 'Bar', exact: true }).check()
  const bank = page.getByRole('group', { name: 'Bank', exact: true })
  const cash = page.getByRole('group', { name: 'Bar', exact: true })
  for (const card of [bank, cash]) await expect(card).toHaveCSS('border-top-style', 'solid')
  await bank.getByLabel('Anfangsbestand (€)').fill('1200')
  await page.getByLabel('Eigenes Konto').fill('Veranstaltungskasse')
  await page.getByLabel('Kontotyp').selectOption('CASH')
  await nav.getByRole('button', { name: 'Schritt 2: Deine Ansicht' }).click()
  await review.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'VereinO starten' }).click()
  await expect(accounts).toHaveAttribute('aria-current', 'step')
  await expect(page.getByRole('alert')).toContainText('Stichtag')
  await expect(bank.getByLabel('Anfangsbestand (€)')).toHaveValue('1.200')
  await expect(page.getByLabel('Eigenes Konto')).toHaveValue('Veranstaltungskasse')
  await expect(page.getByLabel('Kontotyp')).toHaveValue('CASH')
  expect(await page.evaluate(() => (window as any).writes)).toEqual([])
  await bank.getByLabel('Stichtag').fill('2026-01-01')
  await review.click()
  await page.getByRole('button', { name: 'VereinO starten' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('optional signed account openings need a date and are written only at completion', async ({ page }) => {
  for (let step = 0; step < 3; step++) await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByLabel('Anfangsbestand (€)').fill('-145,50')
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Stichtag')
  await page.getByLabel('Stichtag').fill('2026-01-01')
  await page.getByRole('checkbox', {name:'Bar',exact:true}).check()
  await page.getByLabel('Eigenes Konto').fill('Sommerkasse')
  await page.getByLabel('Kontotyp').selectOption('CASH')
  await page.getByRole('button', {name:'Hinzufügen',exact:true}).click()
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByRole('button', { name: 'Überspringen' }).click()
  expect(await page.evaluate(() => (window as any).accountWrites)).toEqual([])
  await page.getByRole('button', { name: 'VereinO starten', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).accountWrites)).toEqual([{ create: [{name:'Bar', kind:'CASH', opening:null}, {name:'Sommerkasse', kind:'CASH', opening:null}], activation: [], openings: [{ accountId: 1, previous: null, opening: { date: '2026-01-01', amountCents: -14550 } }] }])
})

test('postponing discards drafts, folder picking is non-mutating and back navigation preserves choices', async ({ page }) => {
  await page.getByLabel(/Name der Organisation/).fill('Unbestätigt')
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByRole('radio', { name: 'Buchungen klassisch' }).check()
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByRole('button', { name: 'Ordner wählen…' }).click()
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Buchungen klassisch' })).toBeChecked()
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByLabel('Sicherungsordner', { exact: true })).toHaveValue('D:\\VereinO')
  await page.getByRole('button', { name: 'Später einrichten', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => [(window as any).writes,(window as any).preferences,(window as any).folderChanges])).toEqual([[],[],[]])
  await page.getByRole('button', { name: 'Setup öffnen' }).click()
  await expect(page.getByLabel(/Name der Organisation/)).toHaveValue('Testverein')
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Buchungen Plus' })).toBeChecked()
})

test('save failure stays open, never marks completion, and supports retry', async ({ page }) => {
  for (let step = 0; step < 4; step++) await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByRole('button', { name: 'Überspringen' }).click()
  await page.getByText('Starter-Tags hinzufügen').click()
  await page.getByRole('checkbox', { name: 'Spende', exact: true }).check()
  await page.evaluate(() => { (window as any).failKey = 'setup.completed' })
  await page.getByRole('button', { name: 'VereinO starten', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Speichern fehlgeschlagen')
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await page.evaluate(() => (window as any).writes.some((entry: any) => entry.key === 'setup.completed'))).toBe(false)
  await page.evaluate(() => { (window as any).failKey = '' })
  await page.getByRole('button', { name: 'VereinO starten', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).tagsSaved)).toEqual([{name:'Spende',color:'#1565C0'}])
})

test('load failure blocks overwriting settings; empty name and canceled picker are handled', async ({ page }) => {
  await page.getByLabel(/Name der Organisation/).fill(' ')
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Namen')
  await page.getByLabel(/Name der Organisation/).fill('Test')
  for (let step = 0; step < 2; step++) await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.evaluate(() => { (window as any).cancelPicker = true })
  await page.getByRole('button', { name: 'Ordner wählen…' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByLabel('Sicherungsordner', { exact: true })).toHaveValue('C:\\Backups')
  await expect(page.getByRole('button', { name: 'Ordner wählen…' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.evaluate(() => { (window as any).failLoad = true })
  await page.getByRole('button', { name: 'Setup öffnen' }).click()
  await expect(page.getByRole('alert')).toContainText('Laden fehlgeschlagen')
  await expect(page.getByRole('button', { name: 'Weiter', exact: true })).toBeDisabled()
  await page.evaluate(() => { (window as any).failLoad = false })
  await page.getByRole('button', { name: 'Erneut laden' }).click()
  await expect(page.getByRole('button', { name: 'Weiter', exact: true })).toBeEnabled()
})

for (const theme of ['light','dark']) test(`all six steps fit small and large windows in ${theme}`, async ({page}) => {
  await page.evaluate(theme => { document.documentElement.dataset.theme = theme; document.documentElement.dataset.colorTheme = theme === 'light' ? 'professional-light' : 'earthy-tones' },theme)
  for (const width of [1200,390]) {
    await page.setViewportSize({width,height:width === 1200 ? 850 : 650})
    for(let step=0;step<6;step++) {
      const modal=page.locator('.setup-wizard')
      await expect.poll(() => modal.evaluate(el => {const r=el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight+1 && r.right <= innerWidth+1 && el.scrollWidth <= el.clientWidth+1})).toBe(true)
      await expect(page.locator('.setup-wizard-footer')).toBeInViewport()
      await expect(page.getByRole('button', {name: step === 4 ? 'Überspringen' : 'Später einrichten'})).toBeInViewport()
      if(process.env.CAPTURE_SETUP) { await mkdir('release/design/setup-new',{recursive:true}); await modal.screenshot({path:`release/design/setup-new/${theme}-${width}-${step}.png`}) }
      if(step===4) await page.getByRole('button',{name:'Überspringen'}).click()
      if(step<4) await page.getByRole('button',{name:'Weiter',exact:true}).click()
    }
    await page.getByRole('button',{name:/Willkommen/}).click()
  }
})


test('theme selection updates both miniatures using the app palette while leaving the app unchanged', async ({page}) => {
  await page.getByRole('button', {name:'Weiter',exact:true}).click()
  await page.getByText('Farbschema anpassen').click()
  const before = await page.locator('.setup-wizard').evaluate(el => ({color:getComputedStyle(el).color, background:getComputedStyle(el).backgroundColor}))
  for (const [name, key, background] of [['Ocean Breeze','ocean-breeze','rgb(9, 11, 22)'],['Professional','professional-light','rgb(244, 243, 241)'],['Standard','default','rgb(15, 17, 21)']]) {
    await page.getByRole('button',{name,exact:true}).click()
    const previews=page.locator('.setup-theme-preview')
    await expect(previews).toHaveCount(2)
    for(const preview of await previews.all()) {
      await expect(preview).toHaveAttribute('data-color-theme',key)
      await expect(preview).toHaveCSS('background-color',background)
    }
    expect(await page.locator('.setup-wizard').evaluate(el => ({color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor}))).toEqual(before)
    await expect(page.locator('html')).toHaveAttribute('data-color-theme','earthy-tones')
    await expect(page.getByTestId('active-theme')).toHaveText('earthy-tones')
    expect(await page.evaluate(() => (window as any).preferences)).toEqual([])
    if(process.env.CAPTURE_SETUP) await page.locator('.setup-wizard').screenshot({path:`release/design/setup-new/preview-${key}.png`})
  }
})

test('AI setup stores only the confirmed provider and key on completion', async ({ page }, info) => {
  const next = page.getByRole('button', { name: 'Weiter', exact: true })
  for (let i = 0; i < 4; i++) await next.click()
  const key = page.getByLabel('API-Schlüssel', { exact: true })
  await expect(key).toHaveAttribute('type', 'password')
  await expect(next).toBeDisabled()
  await page.locator('.setup-wizard').screenshot({ path: info.outputPath('ki-einrichten.png') })
  await key.fill('discarded-example')
  await page.getByLabel('KI-Anbieter').selectOption('anthropic')
  await expect(key).toHaveValue('')
  await key.fill('example-credential')
  await next.click()
  await expect(page.locator('.setup-review')).toContainText('Claude (Anthropic)')
  await expect(page.locator('.setup-review')).not.toContainText('example-credential')
  expect(await page.evaluate(() => (window as any).aiWrites)).toEqual([])
  await page.getByRole('button', { name: 'VereinO starten' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).aiWrites)).toEqual([{ provider: 'anthropic', apiKey: 'example-credential' }])
})

test('skipping discards entered secrets and preserves existing provider credentials', async ({ page }) => {
  const next = page.getByRole('button', { name: 'Weiter', exact: true })
  for (let i = 0; i < 4; i++) await next.click()
  await page.getByLabel('KI-Anbieter').selectOption('mittwald')
  await expect(page.getByText(/Ein Schlüssel ist bereits hinterlegt/)).toBeVisible()
  await expect(next).toBeEnabled()
  await page.getByLabel('API-Schlüssel', { exact: true }).fill('discarded-example')
  await page.getByRole('button', { name: 'Überspringen' }).click()
  await expect(page.locator('.setup-review')).toContainText('Übersprungen')
  await page.getByRole('button', { name: 'VereinO starten' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).aiWrites)).toEqual([])
})

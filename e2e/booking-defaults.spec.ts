import { expect, test } from '@playwright/test'
import { build } from 'esbuild'

let script: string

test.beforeAll(async () => {
  const result = await build({ jsx: 'automatic',
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import React from 'react'
      import { createRoot } from 'react-dom/client'
      import { useQuickAdd } from './src/renderer/hooks/useQuickAdd'
      function Harness() {
        const hook = useQuickAdd('2026-09-09', async () => window.failSave ? null : { id: 1 }, undefined, undefined, true)
        return <div>
          <output id="type">{hook.quickAdd ? hook.qa.type : 'closed'}</output>
          <output id="date">{hook.quickAdd ? hook.qa.date : 'closed'}</output>
          <output id="type-selected">{String(hook.qa.bookingTypeSelected)}</output>
          <output id="tabs">{hook.bookingDrafts.map(draft => draft.sequence).join(',')}</output>
          <output id="has-drafts">{String(hook.hasOpenDrafts)}</output>
          <button id="new" onClick={() => hook.openQuickAdd()}>Neu</button>
          <button id="detach" onClick={() => { window.detached = hook.openQuickAdd(undefined, { detached: true }) }}>Neues Fenster</button>
          <button id="sync" onClick={() => hook.updateDraft(window.detached.id, { qa: { ...window.detached.qa, bookingTypeSelected: true } })}>Synchronisieren</button>
          <button id="attach" onClick={() => hook.setFiles([new File(['test'], 'Beleg.pdf')])}>Anhang</button>
          <button id="configure" onClick={() => hook.setQa({ ...hook.qa, bookingTypeSelected: true, date: '2026-09-09', type: window.nextType, mode: 'GROSS', grossAmount: 350, paymentAccountId: 1, transferFromAccountId: 1, transferToAccountId: 2, budgets: window.nextType === 'INTERNAL' ? [{ budgetId: 1, amount: -350 }, { budgetId: 2, amount: 350 }] : [] })}>Ausfüllen</button>
          <button id="prefill" onClick={() => hook.openQuickAdd({ qa: { date: '2026-09-09', type: 'OUT', sphere: 'IDEELL', mode: 'GROSS', grossAmount: 75, vatRate: 0, description: 'Vorbelegt', paymentAccountId: 1 } })}>Vorbelegen</button>
          <button id="save" onClick={() => hook.onQuickSave()}>Speichern</button>
          <button id="save-new" onClick={() => hook.onQuickSave('new')}>Speichern und neu</button>
          <button id="cancel" onClick={hook.parkQuickAdd}>Abbrechen</button>
        </div>
      }
      createRoot(document.getElementById('root')).render(<Harness />)
    ` }, bundle: true, write: false, platform: 'browser', define: { 'process.env.NODE_ENV': '"production"' }
  })
  script = result.outputFiles[0].text
})

test.beforeEach(async ({ page }) => {
  await page.route('http://booking.test/**', route => route.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' }))
  await page.goto('http://booking.test/')
  await page.evaluate(() => localStorage.setItem('bookingHabits', JSON.stringify({ types: { IN: 100 }, paymentMethods: {}, modes: {} })))
  await page.addScriptTag({ content: script })
})

for (const type of ['IN', 'OUT', 'TRANSFER', 'INTERNAL']) {
  test(`a successful ${type} booking becomes the default, even after remount`, async ({ page }) => {
    await page.locator('#new').click()
    await expect(page.locator('#date')).toBeEmpty()
    await expect(page.locator('#type-selected')).toHaveText('false')
    await page.evaluate(value => { (window as any).nextType = value }, type)
    await page.locator('#configure').click()
    await page.locator('#save').click()
    await expect(page.locator('#type')).toHaveText('closed')
    await page.reload()
    await page.addScriptTag({ content: script })
    await page.locator('#new').click()
    await expect(page.locator('#type')).toHaveText(type)
    await expect(page.locator('#date')).toBeEmpty()
  })
}

test('only entered data and attachments count as open booking tabs', async ({ page }) => {
  await page.locator('#new').click()
  await page.locator('#cancel').click()
  await page.locator('#new').click()
  await expect(page.locator('#tabs')).toBeEmpty()
  await expect(page.locator('#has-drafts')).toHaveText('false')
  await page.locator('#attach').click()
  await expect(page.locator('#tabs')).toHaveText('1')
  await expect(page.locator('#has-drafts')).toHaveText('true')
  await page.locator('#new').click()
  await expect(page.locator('#tabs')).toHaveText('1')
  await page.locator('#prefill').click()
  await expect(page.locator('#tabs')).toHaveText('1,2')
})

test('a blank detached window only takes a number after its first input', async ({ page }) => {
  await page.locator('#detach').click()
  await expect(page.locator('#has-drafts')).toHaveText('false')
  await page.locator('#prefill').click()
  await expect(page.locator('#tabs')).toHaveText('1')
  await page.locator('#sync').click()
  await expect(page.locator('#tabs')).toHaveText('2,1')
})

test('a new draft requires an explicitly chosen date, including after saving', async ({ page }) => {
  await page.locator('#new').click()
  await expect(page.locator('#date')).toBeEmpty()
  await page.locator('#save').click()
  await expect(page.locator('#type')).toHaveText('IN')
  await page.evaluate(() => { (window as any).nextType = 'IN' })
  await page.locator('#configure').click()
  await page.locator('#save-new').click()
  await expect(page.locator('#has-drafts')).toHaveText('false')
  await expect(page.locator('#tabs')).toBeEmpty()
  await expect(page.locator('#type-selected')).toHaveText('false')
  await expect(page.locator('#type')).toHaveText('IN')
  await expect(page.locator('#date')).toBeEmpty()
})

test('a complete prefilled draft cannot save before its type is explicitly selected', async ({ page }) => {
  await page.locator('#prefill').click()
  await expect(page.locator('#type-selected')).toHaveText('false')
  await page.locator('#save').click()
  await expect(page.locator('#type')).toHaveText('OUT')
  await page.keyboard.press('Control+s')
  await expect(page.locator('#type')).toHaveText('OUT')
  await page.evaluate(() => { (window as any).nextType = 'OUT' })
  await page.locator('#configure').click()
  await expect(page.locator('#type-selected')).toHaveText('true')
  await page.locator('#save').click()
  await expect(page.locator('#type')).toHaveText('closed')
})

test('cancelled and failed bookings do not change the last saved type', async ({ page }) => {
  await page.locator('#new').click()
  await page.evaluate(() => { (window as any).nextType = 'OUT'; (window as any).failSave = true })
  await page.locator('#configure').click()
  await page.locator('#save').click()
  await expect(page.locator('#type')).toHaveText('OUT')
  await page.locator('#cancel').click()
  await page.locator('#new').click()
  await expect(page.locator('#type')).toHaveText('IN')
})

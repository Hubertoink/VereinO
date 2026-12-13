import { _electron as electron, expect, test } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { initializeExistingOrganization } from './fixtures/initializedOrganization'

test('Plus batch assignment respects account and category across pages', async ({}, info) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'vereino-batch-'))
  const env = { ...process.env, ELECTRON_RENDERER_URL: pathToFileURL(path.resolve('dist/index.html')).href }
  delete (env as NodeJS.ProcessEnv).ELECTRON_RUN_AS_NODE
  const app = await electron.launch({ args: [path.resolve('dist-electron/main/index.cjs'), `--user-data-dir=${dir}`], env })
  try {
    const page = await app.firstWindow()
    await initializeExistingOrganization(page)
    await page.evaluate(async () => {
      const { organization } = await window.api.organizations.active()
      await window.api.organizations.setAppearance({ orgId: organization!.id, bookingView: 'plus' })
      await window.api.classifications.profile.update({ profile: 'GENERAL' })
      const bank = await window.api.paymentAccounts.upsert({ name: 'Testbank', kind: 'BANK', color: '#6564a1' })
      const other = await window.api.paymentAccounts.upsert({ name: 'Zweitbank', kind: 'BANK' })
      const event = await window.api.classifications.primary.create({ name: 'Sommerfest' })
      const office = await window.api.classifications.primary.create({ name: 'Büro' })
      for (let i = 0; i < 23; i++) {
        await window.api.vouchers.create({
          type: 'OUT', sphere: 'IDEELL', description: 'Beleg ' + i, date: new Date().toISOString().slice(0, 10),
          paymentMethod: 'BANK', paymentAccountId: i === 22 ? other.id : bank.id,
          primaryClassificationValueId: i === 21 ? office.id : event.id, grossAmount: 10, vatRate: 0
        })
      }
    })
    await page.reload()
    await page.setViewportSize({ width: 800, height: 640 })
    await page.locator('[data-shortcut-nav="Buchungen"]').click()
    await page.getByRole('heading', { name: 'Alle Konten' }).click()
    await page.getByRole('option', { name: 'Testbank' }).click()
    await page.getByRole('button', { name: 'Buchungsfilter', exact: true }).click()
    const filters = page.getByRole('dialog', { name: 'Buchungsfilter' })
    await filters.getByRole('button', { name: 'Sommerfest', exact: true }).click()
    await filters.getByRole('button', { name: 'Batch zuweisen' }).click()
    await expect(filters.getByRole('status')).toContainText('21 Treffer')
    await expect(page.locator('.bp-row')).toHaveCount(20)
    await filters.getByRole('button', { name: 'Tags', exact: true }).click()
    await filters.getByLabel('Tags hinzufügen').fill('Geprüft')
    await filters.getByRole('button', { name: 'Übernehmen…' }).click()
    const tagged = () => page.evaluate(async () => (await window.api.vouchers.list({ tag: 'Geprüft', limit: 50 })).rows)
    expect(await tagged()).toHaveLength(0)
    await filters.getByRole('button', { name: 'Ja', exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('batch-confirm.png') })
    await filters.getByRole('button', { name: 'Ja', exact: true }).click()
    await expect(filters).toBeHidden()
    await expect(page.locator('.bp-row').first()).toContainText('Geprüft')
    const rows = await tagged()
    expect(rows).toHaveLength(21)
    expect(rows.map(row => row.description)).toEqual(expect.arrayContaining(Array.from({ length: 21 }, (_, i) => 'Beleg ' + i)))
    const repeat = await page.evaluate(() => window.api.vouchers.batchAssignTags({ tag: 'Geprüft', tags: ['Geprüft'] }))
    expect(repeat.updated).toBe(0)
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => undefined)
    await rm(dir, { recursive: true, force: true, maxRetries: 5 })
  }
})

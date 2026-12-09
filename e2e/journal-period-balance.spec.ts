import { expect, test } from '@playwright/test'
import { build } from 'esbuild'

test('classic journal separates the period saldo from the dated account balance', async ({ page }) => {
    const { outputFiles } = await build({
        stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
            import React from 'react'
            import { createRoot } from 'react-dom/client'
            import FilterTotals from './src/renderer/views/Journal/components/FilterTotals'
            const accounts = [
                { id: 1, kind: 'BANK', name: 'Bank', openingDate: '2026-01-01', openingCents: 100000 },
                { id: 2, kind: 'CASH', name: 'Kasse' }
            ]
            window.api = { reports: {
                summary: async ({ paymentAccountId }) => ({ byType: [
                    { key: 'IN', gross: paymentAccountId ? 1250 : 1368.58 },
                    { key: 'OUT', gross: paymentAccountId ? 973.87 : 2492.45 }
                ], bySphere: [{ key: 'IDEELL', gross: paymentAccountId ? 2223.87 : 3861.03 }],
                openingPurposes: [{ accountId: 1, accountName: 'Bank', type: 'position', earmarkId: 1, earmarkName: 'Jugend', cents: 85000 }],
                breakdown: [
                    [1, 'Bank', 'IN', 1, 'Jugend', 60000], [1, 'Bank', 'IN', null, null, 65000],
                    [1, 'Bank', 'OUT', 1, 'Jugend', 40000], [1, 'Bank', 'OUT', null, null, 57387],
                    [2, 'Kasse', 'IN', null, null, 11858], [2, 'Kasse', 'OUT', null, null, 151858]
                ].filter(([id]) => !paymentAccountId || paymentAccountId === id)
                .map(([accountId,accountName,type,earmarkId,earmarkName,cents]) => ({accountId,accountName,type,earmarkId,earmarkName,cents,sphere:'IDEELL'})),
                byPaymentAccount: paymentAccountId ? [{ accountId: 1, key: 'Bank', bookingNet: 276.13 }] : [
                    { accountId: 1, key: 'Bank', bookingNet: 276.13 }, { accountId: 2, key: 'Kasse', bookingNet: -1400 }
                ] }),
                cashBalance: async ({ from, to, includeOpenings }) => {
                    const include = includeOpenings !== false && (!from || from <= '2026-01-01') && to >= '2026-01-01'
                    const bank = include ? 1276.13 : 276.13
                    return { BANK: bank, BAR: -1400, accounts: accounts.map(a => ({ ...a, balance: a.id === 1 ? bank : -1400 })) }
                }
            } }
            const root = createRoot(document.getElementById('root'))
            window.filterJournal = props => root.render(<FilterTotals paymentAccounts={accounts} {...props} />)
            window.filterJournal({})
        ` },
        bundle: true, write: false, jsx: 'automatic'
    })
    await page.setContent('<div id="root"></div>')
    await page.addScriptTag({ content: outputFiles[0].text })
    const saldo = page.locator('.filter-totals-stat--diff')
    const balance = page.locator('.filter-totals-stat--balance')
    await expect(saldo).toHaveText(/Saldo-1.123,87/)
    await expect(balance).toHaveText(/Gesamtbestand-123,87/)
    for (const selector of ['.filter-totals-stat--in', '.filter-totals-stat--out', '.filter-totals-stat--diff', '.filter-totals-stat--balance', '.filter-totals-sphere-badge']) {
        const trigger = page.locator(selector)
        await trigger.hover()
        expect(await page.getByRole('tooltip').evaluateAll(tips => tips.map(tip => tip.id)))
            .toEqual([await trigger.getAttribute('aria-describedby')])
    }
    await page.locator('.filter-totals-stat--in').focus()
    await expect(page.getByRole('tooltip')).toContainText(/Bank2.100,00.*Jugend1.450,00.*Nicht zweckgebunden650,00/)
    await expect(page.getByRole('tooltip')).not.toContainText('Zweckgebundene Anfangsbestände und Einnahmen')
    await page.locator('.filter-totals-stat--out').focus()
    await expect(page.getByRole('tooltip')).toContainText(/Bank973,87.*Jugend400,00/)
    await page.locator('.filter-totals-sphere-badge').focus()
    await expect(page.getByRole('tooltip')).toContainText(/Ideeller Bereich.*Bank2.223,87.*Jugend1.000,00/)
    await saldo.focus()
    const tooltip = page.getByRole('tooltip')
    await expect(tooltip.getByRole('region', { name: 'Konten' })).toContainText(/Bank276,13/)
    await expect(tooltip).toContainText(/Jugend200,00/)
    await expect(tooltip).not.toContainText('Anfangsbestand')

    await page.evaluate(() => (window as any).filterJournal({ paymentAccountId: 1, from: '2026-11-01', to: '2026-11-30' }))
    await expect(saldo).toHaveText(/Saldo276,13/)
    await expect(balance).toHaveText(/Kontostand1.276,13/)
    await balance.focus()
    await expect(tooltip).toContainText(/Anfangsbestand \(Sockelbetrag\)1.000,00/)
    await expect(tooltip.getByRole('region', { name: 'Konten' })).toContainText(/Bank1.276,13/)
    await expect(tooltip).not.toContainText('Kasse')

    await page.evaluate(() => (window as any).filterJournal({ paymentAccountId: 1, q: 'Spende' }))
    await expect(saldo).toHaveText(/Saldo276,13/)
    await expect(balance).toHaveCount(0)
})

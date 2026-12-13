import { PDFDocument } from 'pdf-lib'

// Jest runs the TypeScript suite as CommonJS. Load the real ESM PDF.js reader through Node.
jest.mock('pdfjs-dist/legacy/build/pdf.mjs', () =>
  (require('node:process').getBuiltinModule('module') as typeof import('node:module')).createRequire(process.cwd() + '/package.json')('pdfjs-dist/legacy/build/pdf.mjs'))
const mockChatCreate = jest.fn()
const mockResponsesCreate = jest.fn()
const mockModelsList = jest.fn()
const mockNetworkFetch = jest.fn()

jest.mock('openai', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    chat: { completions: { create: mockChatCreate } },
    responses: { create: mockResponsesCreate },
    models: { list: mockModelsList }
  }))
}))
jest.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString: (value: string) => Buffer.from('fixture:' + value),
    decryptString: (value: Buffer) => value.toString().slice(8)
  },
  session: { fromPartition: () => ({ setProxy: async () => {}, resolveProxy: async () => 'DIRECT', fetch: mockNetworkFetch }) }
}))
jest.mock('../../electron/main/services/settings', () => ({ getSetting: jest.fn(), setSetting: jest.fn(), settingsScope: () => "fixture" }))

import { getSetting, setSetting } from '../../electron/main/services/settings'
import { analyzeInvoiceDocument, createAiResponse, generateAiText, getAiSettings, setAiSettings, normalizeUsage, reviewBankImportTransactions, testAiConnection } from '../../electron/main/services/ai'
import { AI_BOOKING_COMMENTS_SETTING } from '../../shared/aiBookingPolicy'
import { AI_MASTER_DATA_SETTING } from '../../shared/aiMasterDataPolicy'

function encryptedKey(value: string) { return { encrypted: true, value: Buffer.from('fixture:' + value).toString('base64') } }

const structuredRequest = {
  model: 'Qwen3.6-35B-A3B-FP8', input: 'Prüfe die Belege.',
  text: { format: { type: 'json_schema' as const, name: 'fixture', schema: { type: 'object' } } }
}
function completion(content: string, finish_reason = 'stop') {
  return { choices: [{ finish_reason, message: { content } }], usage: { prompt_tokens: 100, completion_tokens: 200, total_tokens: 300 } }
}

beforeEach(() => {
  jest.clearAllMocks()
  mockChatCreate.mockReset()
  jest.mocked(getSetting).mockImplementation(((key: string) => ({
    'ai.openai.provider': 'mittwald', 'ai.providers.mittwald.apiKey': encryptedKey('test-key')
  } as Record<string, unknown>)[key]) as any)
})

it('persists each master data permission independently without resetting other grants', () => {
  const store = new Map<string, unknown>()
  jest.mocked(getSetting).mockImplementation(((key: string) => store.get(key)) as any)
  jest.mocked(setSetting).mockImplementation((key, value) => { store.set(key, value) })
  expect(getAiSettings().masterDataCreation).toEqual({ tags: true, budgets: false, earmarks: false, suppliers: true, customers: true })
  setAiSettings({ masterDataCreation: { tags: true } })
  setAiSettings({ masterDataCreation: { customers: true } })
  setAiSettings({ masterDataCreation: { tags: false } })
  expect(store.get(AI_MASTER_DATA_SETTING)).toEqual({ tags: false, budgets: false, earmarks: false, suppliers: true, customers: true })
  expect(getAiSettings().masterDataCreation.customers).toBe(true)
})

it('honors a structured request budget instead of capping it at 2048 tokens', async () => {
  mockChatCreate.mockResolvedValue(completion('{"ok":true}'))
  expect((await createAiResponse({ ...structuredRequest, max_output_tokens: 8192 })).output_parsed).toEqual({ ok: true })
  expect(mockChatCreate.mock.calls[0][0]).toMatchObject({ max_tokens: 8192, chat_template_kwargs: { enable_thinking: false } })
})

it('answers tag questions directly and reserves the default member audience for correspondence', async () => {
  mockChatCreate.mockResolvedValue(completion(JSON.stringify({ title: 'Tags', body: 'Sport', notes: [] })))
  for (const type of ['CHAT', 'REPORT_TEXT', 'MEMBER_MESSAGE'] as const) {
    await generateAiText({ type, prompt: 'Welche Tags haben wir?', context: {} })
  }
  const [chat, report, message] = mockChatCreate.mock.calls.map(([request]) => JSON.stringify(request.messages))
  expect(chat).toContain('direkt in der Du-Form')
  expect(chat).not.toContain('Zielgruppe:')
  expect(chat).not.toContain('Verfasse den gewünschten Berichtstext')
  expect(report).toContain('ohne Briefanrede')
  expect(report).not.toContain('Zielgruppe:')
  expect(message).toContain('Zielgruppe: Vereinsmitglieder')
})

it('drafts an invitation from short instructions using the configured text model without a club data block', async () => {
  const prompt = 'Freitag um 17 Uhr gemeinsam trainieren, bitte kurz zusagen.'
  const result = { title: 'Training', body: 'Hallo zusammen,\n\ntrainiert am Freitag um 17 Uhr mit uns!', notes: [] }
  mockChatCreate.mockResolvedValue(completion(JSON.stringify(result)))
  expect((await generateAiText({ type: 'INVITATION', prompt })).result).toEqual(result)
  const [{ model, messages }] = mockChatCreate.mock.calls[0]
  expect(model).toBe(getAiSettings().textModel)
  expect(JSON.stringify(messages)).toContain(prompt)
  expect(JSON.stringify(messages)).not.toContain('VereinO-Datenkontext')
})

it('retries a truncated answer once with a larger budget and counts both responses', async () => {
  mockChatCreate.mockResolvedValueOnce(completion('{"ok":', 'length')).mockResolvedValueOnce(completion('{"ok":true}'))
  const result = await createAiResponse({ ...structuredRequest, max_output_tokens: 8192 })
  expect(mockChatCreate.mock.calls.map(([request]) => request.max_tokens)).toEqual([8192, 16384])
  expect(result.output_parsed).toEqual({ ok: true })
  expect(result.usage).toMatchObject({ total_tokens: 600 })
})

it('rejects even syntactically valid JSON when the provider reports truncation', async () => {
  mockChatCreate.mockResolvedValue(completion('{"ok":true}', 'length'))
  await expect(createAiResponse(structuredRequest)).rejects.toThrow('Ausgabelimits abgeschnitten')
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
})

it('requests a corrected format once without guessing at malformed content', async () => {
  mockChatCreate.mockResolvedValueOnce(completion('Hier sind die Ergebnisse.')).mockResolvedValueOnce(completion('```json\n{"ok":true}\n```'))
  expect((await createAiResponse(structuredRequest)).output_parsed).toEqual({ ok: true })
  expect(mockChatCreate.mock.calls[1][0].messages.at(-1).content).toContain('vollständigen JSON-Objekt')
})

it('distinguishes an invalid response from an unavailable connection after one retry', async () => {
  mockChatCreate.mockResolvedValue(completion('kein JSON'))
  await expect(createAiResponse(structuredRequest)).rejects.toThrow('Mittwald ist erreichbar')
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
})

it('does not parse plain text output as JSON or retry network failures', async () => {
  mockChatCreate.mockResolvedValueOnce(completion('OK'))
  expect((await createAiResponse({ ...structuredRequest, text: { format: { type: 'text' } } })).output_text).toBe('OK')
  mockChatCreate.mockRejectedValueOnce(new Error('HTTP 401'))
  await expect(createAiResponse(structuredRequest)).rejects.toThrow('HTTP 401')
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
})

it('reviews 34 transactions in seven complete batches and accepts a nullable summary', async () => {
  mockChatCreate.mockImplementation(async (request) => {
    const prompt = request.messages.find((message: any) => message.role === 'user').content[0].text
    const transactions = JSON.parse(prompt.split('Offene Bankbelege mit lokalen Treffern:\n')[1])
    expect(transactions.length).toBeLessThanOrEqual(5)
    return completion(JSON.stringify({
      summary: null, warnings: [], suggestions: transactions.map(({ id }: { id: number }) => ({
        transactionId: id, action: 'NEEDS_MANUAL_REVIEW', confidence: 0.5, reason: 'Bitte prüfen.',
        voucherId: null, voucherNo: null, recurringBookingId: null, recurringBookingName: null,
        occurrenceId: null, scheduledDate: null, bookingCandidate: null, warnings: [], evidence: []
      }))
    }))
  })
  const transactions = Array.from({ length: 34 }, (_, index) => ({ id: index + 1, bookingDate: '2026-09-24', amount: 50, direction: 'OUT' as const }))
  const result = await reviewBankImportTransactions({ transactions, context: {} })
  expect(result.result.suggestions.map(s => s.transactionId)).toEqual(transactions.map(t => t.id))
  expect(mockChatCreate).toHaveBeenCalledTimes(7)
  expect(result.usage?.totalTokens).toBe(2100)
})

it('gives bank reviews the payment participant and applicable booking rules', async () => {
  mockChatCreate.mockResolvedValue(completion(JSON.stringify({
    summary: 'Manuell prüfen.', warnings: [], suggestions: [{
      transactionId: 77, action: 'NEEDS_MANUAL_REVIEW', confidence: 0.5,
      reason: 'Bitte prüfen.', warnings: [], evidence: []
    }]
  })))
  await reviewBankImportTransactions({
    transactions: [{ id: 77, bookingDate: '2026-09-21', direction: 'OUT', amount: 441.11,
      counterparty: 'Getränke Fessler', counterpartyIban: 'DE123', purpose: '26N0773 SecureGo plus: GENODE61SPE' }],
    context: { aiRules: [
      { id: 1, name: 'Getränke', scope: 'ALL', instruction: 'Getränke Fessler als Getränke und Tickets behandeln.', enabled: 1 },
      { id: 2, name: 'Rechnungen', scope: 'INVOICES', instruction: 'Nur Rechnungen.', enabled: 1 }
    ] } as any
  })
  const prompt = mockChatCreate.mock.calls[0][0].messages.find((message: any) => message.role === 'user').content[0].text as string
  const context = JSON.parse(prompt.split('VereinO-Kontext:\n')[1].split('\n\nOffene Bankbelege')[0])
  const transactions = JSON.parse(prompt.split('Offene Bankbelege mit lokalen Treffern:\n')[1])
  expect(context.aiRules).toEqual([{ id: 1, name: 'Getränke', scope: 'ALL', instruction: 'Getränke Fessler als Getränke und Tickets behandeln.' }])
  expect(transactions[0]).toMatchObject({ counterparty: 'Getränke Fessler', counterpartyIban: 'DE123', purpose: '26N0773 SecureGo plus: GENODE61SPE' })
  expect(prompt).toContain('Pruefe ihre Bedingungen auch gegen counterparty')
})

it('sends another bank review with newly available unused tags and preserves the returned selection', async () => {
  const suggestion = (tags: string[]) => completion(JSON.stringify({ suggestions: [{
    transactionId: 77, action: 'CREATE_BOOKING', reason: 'Getränkeeinkauf für den Jugendtreff.',
    bookingCandidate: { date: '2026-08-03', type: 'OUT', sphere: 'IDEELL',
      description: 'Getränke Jugendtreff August · EDEKA Höchstädt', grossAmount: 86.4, tags }
  }] }))
  mockChatCreate.mockResolvedValueOnce(suggestion([])).mockResolvedValueOnce(suggestion(['Getränke']))
  const transactions = [{ id: 77, bookingDate: '2026-08-03', direction: 'OUT' as const, amount: 86.4,
    counterparty: 'EDEKA Höchstädt', purpose: 'Getränke Jugendtreff August', matches: [] }]
  const first = await reviewBankImportTransactions({ transactions, context: { tags: [] } })
  const tag = { id: 4, name: 'Getränke', usage: 0 }
  const second = await reviewBankImportTransactions({ transactions, context: { tags: [tag] } })

  expect(mockChatCreate).toHaveBeenCalledTimes(2)
  const contexts = mockChatCreate.mock.calls.map(([request]) => {
    const prompt = request.messages.find((message: any) => message.role === 'user').content[0].text as string
    return JSON.parse(prompt.split('VereinO-Kontext:\n')[1].split('\n\nOffene Bankbelege')[0])
  })
  expect(contexts[0].tags).toEqual([])
  expect(contexts[1].tags).toEqual([tag])
  expect(first.result.suggestions[0].bookingCandidate?.tags).toEqual([])
  expect(second.result.suggestions[0].bookingCandidate?.tags).toEqual(['Getränke'])
})

it('checks structured JSON during the Mittwald connection test', async () => {
  mockModelsList.mockResolvedValue({ data: [{ id: 'Qwen3.6-35B-A3B-FP8' }, { id: 'GLM-OCR' }] })
  mockChatCreate.mockResolvedValue(completion('{"ok":true}'))
  expect(await testAiConnection()).toMatchObject({ ok: true })
  expect(mockChatCreate.mock.calls[0][0].messages[0].content).toContain('JSON')
  mockChatCreate.mockResolvedValue(completion('{"ok":false}'))
  expect(await testAiConnection()).toMatchObject({ ok: false })
})

it('keeps legacy keys and explicit model choices with their provider across switches', () => {
  const store = new Map<string, unknown>([
    ['ai.providers.openai.apiKey', encryptedKey('legacy-key')], ['ai.openai.model', 'gpt-5.4'], ['ai.openai.textModel', 'gpt-5.4-mini']
  ])
  jest.mocked(getSetting).mockImplementation(((key: string) => store.get(key)) as any)
  jest.mocked(setSetting).mockImplementation((key, value) => { store.set(key, value) })
  expect(getAiSettings()).toMatchObject({ model: 'gpt-5.4', invoiceProfile: 'custom', textModel: 'gpt-6-luna', textProfile: 'auto' })
  expect(getAiSettings('anthropic').hasApiKey).toBe(false)
  expect(setAiSettings({ provider: 'anthropic' })).toMatchObject({ hasApiKey: false, textModel: 'claude-haiku-5-5' })
  setAiSettings({ apiKey: 'claude-key', textProfile: 'quality' })
  expect(setAiSettings({ provider: 'openai' })).toMatchObject({ hasApiKey: true, model: 'gpt-5.4' })
  expect(setAiSettings({ provider: 'anthropic' })).toMatchObject({ hasApiKey: true, textModel: 'claude-opus-5-5' })
  expect(store.get('ai.providers.openai.apiKey')).toEqual(encryptedKey('legacy-key'))
  expect(store.get('ai.providers.anthropic.apiKey')).toEqual(encryptedKey('claude-key'))
})

it('tests the available OpenAI profile models and excludes inapplicable catalog entries', async () => {
  const store = new Map<string, unknown>([['ai.providers.openai.apiKey', encryptedKey('key')]])
  jest.mocked(getSetting).mockImplementation(((key: string) => store.get(key)) as any)
  jest.mocked(setSetting).mockImplementation((key, value) => { store.set(key, value) })
  mockModelsList.mockResolvedValue({ data: ['gpt-6-luna', 'text-embedding-3-small'].map(id => ({ id })) })
  mockResponsesCreate.mockResolvedValue({ output_text: '{"ok":true}' })
  expect(await testAiConnection()).toMatchObject({ ok: true, availableModels: ['gpt-6-luna'] })
  expect(mockResponsesCreate.mock.calls.map(([request]) => request.model)).toEqual(['gpt-6-luna'])
  expect(getAiSettings().model).toBe('gpt-6-luna')
  setAiSettings({ model: 'gpt-6.2-sol', invoiceProfile: 'custom' })
  expect(await testAiConnection()).toMatchObject({ ok: false, error: expect.stringContaining('gpt-6.2-sol') })
})

it('estimates Luna cache writes and the long-context Haiku rate from provider usage', () => {
  expect(normalizeUsage({ usage: { input_tokens: 12000, output_tokens: 2000, input_tokens_details: {
    cached_tokens: 4000, cache_write_tokens: 7000, cache_write_tokens_details: { ttl_30m_tokens: 5000, ttl_12h_tokens: 2000 }
  } } }, 'gpt-6-luna')).toMatchObject({ totalTokens: 14000, estimatedCostUsd: 0.002265 })
  expect(normalizeUsage({ usage: { input_tokens: 90000, cache_read_input_tokens: 20000, output_tokens: 1000 } }, 'claude-haiku-5-5'))
    .toMatchObject({ inputTokens: 110000, totalTokens: 111000, cachedInputTokens: 20000, estimatedCostUsd: 0.0485 })
})

it('uses the native Anthropic SDK through the Electron network session for discovery and structured requests', async () => {
  const store = new Map<string, unknown>([['ai.openai.provider', 'anthropic'], ['ai.providers.anthropic.apiKey', encryptedKey('claude-test')]])
  jest.mocked(getSetting).mockImplementation(((key: string) => store.get(key)) as any)
  jest.mocked(setSetting).mockImplementation((key, value) => { store.set(key, value) })
  const models = ['claude-sonnet-5-5', 'claude-haiku-5-5']
  const tested: string[] = []
  mockNetworkFetch.mockImplementation(async (url, init) => {
    const request = new Request(url, init)
    expect(request.headers.get('authorization')).toBe('Bearer claude-test')
    expect(new Headers(request.headers).has('anthropic-version')).toBe(true)
    if (request.method === 'GET') {
      expect(new URL(request.url).pathname).toBe('/v1/models')
      return Response.json({ data: models.map(id => ({ id })), has_more: false })
    }
    expect(request.url).toBe('https://api.anthropic.com/v1/messages')
    const body = await request.json()
    tested.push(body.model)
    return Response.json({ id: 'msg-test', type: 'message', stop_reason: 'tool_use', usage: {},
      content: [{ type: 'tool_use', id: 'call-test', name: body.tools[0].name, input: { ok: true } }] })
  })
  const result = await testAiConnection()
  if (!result.ok) throw new Error(result.error)
  expect(result.availableModels).toEqual(models)
  expect(tested).toEqual(models)
  expect(mockResponsesCreate).not.toHaveBeenCalled()
})

it('completes the bank review when one provider suggestion contains a null required string', async () => {
  mockChatCreate.mockResolvedValue(completion(JSON.stringify({
    summary: null,
    suggestions: [
      { transactionId: 1, action: 'LINK_EXISTING', reason: 'Betrag passt.', voucherId: 42, warnings: null },
      { transactionId: 2, action: 'LINK_EXISTING', reason: null, voucherId: 43 }
    ]
  })))
  const result = await reviewBankImportTransactions({
    context: {},
    transactions: [1, 2].map(id => ({ id, bookingDate: '2026-09-24', direction: 'OUT', amount: 50 }))
  })
  expect(result.result.suggestions[0]).toMatchObject({ action: 'LINK_EXISTING', voucherId: 42 })
  expect(result.result.suggestions[1]).toMatchObject({ action: 'NEEDS_MANUAL_REVIEW', reason: expect.stringContaining('reason') })
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
})

it('repairs missing voucher IDs for bank closing fees without changing already valid suggestions', async () => {
  const valid = { transactionId: 72, action: 'LINK_EXISTING', reason: 'Passende Buchung fuer August.', voucherId: 42 }
  mockChatCreate
    .mockResolvedValueOnce(completion(JSON.stringify({ summary: 'Manuell prüfen.', suggestions: [
      { transactionId: 71, action: 'LINK_EXISTING', reason: 'Abschlussgebuehren.', voucherId: null }, valid
    ] })))
    .mockResolvedValueOnce(completion(JSON.stringify({ suggestions: [
      { transactionId: 71, action: 'CREATE_BOOKING', reason: 'Bankabschluss April ohne vorhandene Buchung.',
        bookingCandidate: { date: '2026-04-30', type: 'OUT', sphere: 'IDEELL', description: 'Bankgebühren – Abschluss per 30.04.2026',
          grossAmount: 8.85, paymentMethod: 'BANK', paymentAccountId: 1, counterparty: null } },
      // The provider must not be able to replace a previously valid row during repair.
      { ...valid, action: 'MARK_CHECKED', reason: 'Ignorieren.' }
    ] })))
  const result = await reviewBankImportTransactions({ context: {}, transactions: [
    { id: 71, bookingDate: '2026-04-30', direction: 'OUT', amount: 8.85, counterparty: null,
      purpose: 'Abschluss per 30.04.2026', paymentAccountId: 1, matches: [] },
    { id: 72, bookingDate: '2026-08-31', direction: 'OUT', amount: 4.9, counterparty: null,
      purpose: 'Abschluss per 31.08.2026', paymentAccountId: 1, matches: [{ id: 42, matchKind: 'VOUCHER' }] }
  ] })
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
  const prompt = mockChatCreate.mock.calls[0][0].messages.find((m: any) => m.role === 'user').content[0].text
  expect(prompt).toContain('Bankabschlussgebuehren')
  expect(prompt).toContain('der Bankbuchungstag kann vor dem genannten Monatsende liegen')
  expect(prompt).toContain('Eine fehlende Gegenpartei ist dabei normal')
  expect(prompt).toContain('Ein Eingang bleibt IN')
  const repairPrompt = mockChatCreate.mock.calls[1][0].messages.find((m: any) => m.role === 'user').content[0].text
  const corrections = JSON.parse(repairPrompt.split('Korrekturauftrag:')[1].split('\n')[1])
  expect(corrections).toEqual([{ transactionId: 71, reason: expect.stringContaining('voucherId') }])
  expect(result.result.suggestions[0]).toMatchObject({ action: 'CREATE_BOOKING', bookingCandidate: {
    type: 'OUT', grossAmount: 8.85, date: '2026-04-30', description: 'Bankgebühren – Abschluss per 30.04.2026', counterparty: null
  } })
  expect(result.result.suggestions[1]).toMatchObject(valid)
  expect(result.result.summary).toBe('2 Bankbelege geprüft.')
  expect(result.usage?.totalTokens).toBe(600)
})

it('leaves repeated invalid fee links open after exactly one correction attempt', async () => {
  mockChatCreate.mockResolvedValue(completion(JSON.stringify({ suggestions: [
    { transactionId: 71, action: 'LINK_EXISTING', reason: 'Abschlussgebuehren.', voucherId: 999 }
  ] })))
  const result = await reviewBankImportTransactions({ context: {}, transactions: [
    { id: 71, bookingDate: '2026-05-29', direction: 'OUT', amount: 4.9, purpose: 'Abschluss per 31.05.2026', matches: [] }
  ] })
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
  expect(result.result.suggestions[0]).toMatchObject({ action: 'NEEDS_MANUAL_REVIEW', reason: expect.stringContaining('voucherId') })
  expect(result.result.suggestions[0].voucherId).toBeUndefined()
  expect(result.result.suggestions[0].bookingCandidate).toBeUndefined()
})

it('repairs a cross-account link while allowing the member payment on its actual account', async () => {
  mockChatCreate.mockResolvedValueOnce(completion(JSON.stringify({ suggestions: [{
    transactionId: 86, action: 'LINK_EXISTING', voucherId: 126, reason: 'Ähnliche Beitragszahlung.'
  }] }))).mockResolvedValueOnce(completion(JSON.stringify({ suggestions: [{
    transactionId: 86, action: 'NEEDS_MANUAL_REVIEW', reason: 'Buchung auf Bank, Beleg auf Volksbank: Konto oder separate Zahlung prüfen.'
  }] })))
  const result = await reviewBankImportTransactions({ context: {}, transactions: [{
    id: 86, bookingDate: '2026-11-11', direction: 'IN', amount: 20, purpose: 'Mitgliedsbeitrag 0004 ab 2026-12',
    paymentAccountId: 3, paymentAccountName: 'Volksbank',
    matches: [{ id: 126, matchKind: 'VOUCHER', paymentAccountMismatch: true, paymentAccountName: 'Bank', paymentAccountId: 2 }]
  }] })
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
  const prompt = mockChatCreate.mock.calls[0][0].messages.find((m: any) => m.role === 'user').content[0].text
  expect(prompt).toContain('Ein Mitglied darf von einem anderen Konto und auf ein anderes Vereinskonto zahlen')
  expect(prompt).toContain('LINK_EXISTING ist nur auf demselben Vereinskonto möglich')
  expect(prompt).toContain('nicht den Zuordnungsstatus dieses offenen Bankbelegs')
  expect(result.result.suggestions[0]).toMatchObject({ action: 'NEEDS_MANUAL_REVIEW', reason: expect.stringContaining('separate Zahlung') })
})

it('preserves valid results and the safe fallback when the correction request fails', async () => {
  mockChatCreate.mockResolvedValueOnce(completion(JSON.stringify({ suggestions: [
    { transactionId: 71, action: 'LINK_EXISTING', reason: 'Abschlussgebuehren.', voucherId: null },
    { transactionId: 72, action: 'NEEDS_MANUAL_REVIEW', reason: 'Abrechnung enthaelt unklare Einzelposten.' }
  ] }))).mockRejectedValueOnce(new Error('Provider offline'))
  const result = await reviewBankImportTransactions({ context: {}, transactions: [71, 72].map(id => ({
    id, bookingDate: '2026-04-30', direction: 'OUT', amount: 8.85, purpose: 'Abschluss per 30.04.2026', matches: []
  })) })
  expect(mockChatCreate).toHaveBeenCalledTimes(2)
  expect(result.result.suggestions.map(s => s.action)).toEqual(['NEEDS_MANUAL_REVIEW', 'NEEDS_MANUAL_REVIEW'])
  expect(result.result.suggestions[1].reason).toBe('Abrechnung enthaelt unklare Einzelposten.')
  expect(result.result.warnings).toContainEqual(expect.stringContaining('Nachprüfung'))
  expect(result.usage?.totalTokens).toBe(300)
})

it.each([false, true])('passes comment rules into bank analysis and gates note output with opt-in %s', async enabled => {
  const original = jest.mocked(getSetting).getMockImplementation()!
  jest.mocked(getSetting).mockImplementation(((key: string) => key === AI_BOOKING_COMMENTS_SETTING ? enabled : original(key)) as any)
  mockChatCreate.mockResolvedValue(completion(JSON.stringify({ suggestions: [{
    transactionId: 77, action: 'CREATE_BOOKING', reason: 'Keine vorhandene Buchung.', warnings: ['Kein Budget zugeordnet.'],
    bookingCandidate: { date: '2026-08-13', type: 'OUT', sphere: 'IDEELL', description: 'Software', grossAmount: 29.99,
      note: 'Referenz BREF-123', warnings: ['Kein Budget zugeordnet.'] }
  }] })))
  const result = await reviewBankImportTransactions({
    transactions: [{ id: 77, bookingDate: '2026-08-13', direction: 'OUT', amount: 29.99 }],
    context: { aiRules: [{ id: 1, name: 'Kommentare', scope: 'BOOKINGS', instruction: 'Im Kommentar nur die Bankreferenz nennen.', enabled: 1 }] }
  })
  const suggestion = result.result.suggestions[0]
  expect(suggestion.bookingCandidate?.note).toBe(enabled ? 'Referenz BREF-123' : '')
  expect(suggestion.warnings).toEqual([])
  expect(suggestion.bookingCandidate?.warnings).toEqual([])
  const prompt = mockChatCreate.mock.calls[0][0].messages.find((message: any) => message.role === 'user').content[0].text as string
  expect(prompt).toContain('Im Kommentar nur die Bankreferenz nennen.')
  expect(prompt).toContain(enabled ? 'KI-Kommentare sind aktiviert' : 'KI-Kommentare sind deaktiviert')
  expect(prompt).toContain('Kategorie/Sphäre und Budget sind getrennte Konzepte')
})

it('defaults comments on and preserves explicit preferences across provider updates', () => {
  const settings = new Map<string, unknown>()
  jest.mocked(getSetting).mockImplementation(((key: string) => settings.get(key)) as any)
  jest.mocked(setSetting).mockImplementation((key, value) => { settings.set(key, value) })
  expect(getAiSettings().bookingCommentsEnabled).toBe(true)
  expect(setAiSettings({ bookingCommentsEnabled: true }).bookingCommentsEnabled).toBe(true)
  expect(setAiSettings({ provider: 'mittwald' }).bookingCommentsEnabled).toBe(true)
  expect(setAiSettings({ bookingCommentsEnabled: false }).bookingCommentsEnabled).toBe(false)
  expect(setAiSettings({ provider: 'openai' }).bookingCommentsEnabled).toBe(false)
})

it('reports only real completed analysis batches, keeping a failed batch unfinished', async () => {
  const progress = jest.fn()
  mockChatCreate.mockImplementation(async request => {
    const prompt = request.messages.find((message: any) => message.role === 'user').content[0].text
    const transactions = JSON.parse(prompt.split('Offene Bankbelege mit lokalen Treffern:\n')[1])
    if (transactions[0].id === 6) throw new Error('Provider offline')
    expect(progress).toHaveBeenLastCalledWith({ activeIds: [1, 2, 3, 4, 5], completedIds: [] })
    return completion(JSON.stringify({ suggestions: transactions.map((t: any) => ({ transactionId: t.id, action: 'NEEDS_MANUAL_REVIEW', reason: 'Bitte prüfen.' })) }))
  })
  await expect(reviewBankImportTransactions({ context: {}, onProgress: progress,
    transactions: Array.from({ length: 7 }, (_, i) => ({ id: i + 1, bookingDate: '2026-08-13', direction: 'OUT', amount: 10 }))
  })).rejects.toThrow('Provider offline')
  expect(progress.mock.calls.map(([value]) => value)).toEqual([
    { activeIds: [1, 2, 3, 4, 5], completedIds: [] },
    { activeIds: [], completedIds: [1, 2, 3, 4, 5] },
    { activeIds: [6, 7], completedIds: [1, 2, 3, 4, 5] }
  ])
})

it.each(['GENERAL', 'NONPROFIT'] as const)('passes profile-specific classification and language instructions for %s', async profile => {
  mockChatCreate.mockResolvedValue(completion(JSON.stringify({ suggestions: [{ transactionId: 77, action: 'NEEDS_MANUAL_REVIEW', reason: 'Bitte prüfen.' }] })))
  await reviewBankImportTransactions({ context: { organization: { profile }, primaryClassifications: [{ id: 6, name: 'Sonstiges', stableKey: 'OTHER' }] },
    transactions: [{ id: 77, bookingDate: '2026-08-13', direction: 'IN', amount: 350, counterparty: 'Stadt Höchstädt', purpose: 'Zuschuss Jugendarbeit' }] })
  const prompt = mockChatCreate.mock.calls[0][0].messages.find((message: any) => message.role === 'user').content[0].text
  if (profile === 'GENERAL') {
    expect(prompt).toContain('Es gibt fachlich keine steuerlichen Sphären')
    expect(prompt).toContain('nicht in reason, evidence, warnings, note')
    expect(prompt).toContain('keine Gemeinnützigkeit')
    expect(prompt).not.toContain('Profil NONPROFIT und verwendet steuerliche Sphären')
  } else expect(prompt).toContain('Profil NONPROFIT und verwendet steuerliche Sphären')
  expect(prompt).toContain('"stableKey":"OTHER"')
})

it('retains newly discovered Mittwald models when inference fails and resolves them without a local preset', async () => {
  const store = new Map<string, unknown>([
    ['ai.openai.provider', 'mittwald'], ['ai.providers.mittwald.apiKey', encryptedKey('key')]
  ])
  jest.mocked(getSetting).mockImplementation(((key: string) => store.get(key)) as typeof getSetting)
  jest.mocked(setSetting).mockImplementation((key, value) => { store.set(key, value) })
  mockModelsList.mockResolvedValue({ data: ['GLM-OCR', 'new-generation-model'].map(id => ({ id })) })
  mockChatCreate.mockRejectedValueOnce(new Error('Provider offline'))
  expect(await testAiConnection()).toMatchObject({ ok: false, availableModels: ['GLM-OCR', 'new-generation-model'] })
  expect(getAiSettings()).toMatchObject({ model: 'new-generation-model', textModel: 'new-generation-model' })
})

it('includes a digital invoice total from page 21 even when the scanner supplies a partial text layer', async () => {
  const pdf = await PDFDocument.create()
  for (let pageNo = 1; pageNo <= 21; pageNo++) {
    const page = pdf.addPage()
    page.drawText(pageNo === 21 ? 'Rechnungssumme 479,95 EUR' : 'Position ' + pageNo)
  }
  mockChatCreate.mockResolvedValueOnce(completion('OCR ohne Betragszeile'))
    .mockRejectedValueOnce(new Error('fixture: input captured'))
  await expect(analyzeInvoiceDocument({
    file: { fileName: 'Rechnung.pdf', dataBase64: await pdf.saveAsBase64() },
    context: {}, localDocumentText: 'Positionen von den ersten zwanzig Seiten', embeddedPdfPagesRead: 20
  })).rejects.toThrow('fixture: input captured')
  const prompt = mockChatCreate.mock.calls[1][0].messages.at(-1).content[0].text
  expect(prompt).toContain('Rechnungssumme 479,95 EUR')
  expect(prompt).toContain('OCR ohne Betragszeile')
})

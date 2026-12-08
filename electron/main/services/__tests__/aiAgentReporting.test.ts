jest.mock('../ai', () => ({
  createClient: () => ({ responses: { create: mockCreate }, chat: { completions: { create: mockChat } } }),
  getAiSettings: () => ({ provider: mockProvider, textModel: mockProvider === 'mittwald' ? 'Qwen3.8-27B-NVFP4' : 'test-model', defaultReasoningEffort: 'low' }),
  compactContext: () => ({}), extractOutputText: (response: any) => jest.requireActual('../../../../shared/aiVisibleText').visibleAiText(response.output_text || ''),
  normalizeUsage: () => ({ inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, reasoningTokens: 0, totalTokens: 2, estimatedCostUsd: 0, pricingNote: 'test' })
}))
jest.mock('../aiMcp', () => ({ VereinoMcpHost: { create: async () => mockHost } }))
jest.mock('../../repositories/aiAgentSessions', () => ({ appendAiAgentEvent: jest.fn(), getOrCreateAiAgentSession: () => ({ id: 'session', title: 'Finanzfrage' }), listAiAgentEvents: () => [], updateAiAgentSession: jest.fn() }))
jest.mock('../../repositories/aiAgentKnowledge', () => ({ listAiAgentAutoRules: () => [], listAiAgentMemory: () => [], matchingAiAgentAutoRules: () => [] }))

import { runAiAgent } from '../aiAgent'
import { buildReportFinance } from '../../../../shared/aiReporting'

const mockCreate = jest.fn()
const mockChat = jest.fn()
let mockProvider = 'openai'
const mockCallTool = jest.fn()
const mockHost = {
  listTools: async () => [{ name: 'reports_answer', description: 'Finanzauswertung', annotations: { readOnlyHint: true } }, { name: 'reports_summary', annotations: { readOnlyHint: true } }],
  readResource: async () => ({ contents: [] }), getAgentInstructions: async () => '',
  providerToolDefinitions: async (): Promise<Array<{ name: string; parameters: Record<string, unknown> }>> => [],
  callTool: mockCallTool, close: jest.fn(async () => {})
}
const call = (name = 'reports_answer') => ({ id: 'response', output: [{ type: 'function_call', name, arguments: JSON.stringify({ question: 'Wie läuft es finanziell?', from: '2026-08-01', to: '2026-08-31' }), call_id: 'call' }] })
const report = { title: 'Finanzen', summary: 'Die Ausgaben übersteigen die Einnahmen.', notes: [], blocks: [{ type: 'metrics' as const, data: 'finance' as const }],
  datasets: { finance: buildReportFinance({ from: '2026-08-01', to: '2026-08-31' }, [], [{ month: '2026-08', gross: -119 }], 0) } }

beforeEach(() => { mockProvider = 'openai'; jest.clearAllMocks() })

test('one standard report retains its PDF if the provider also tries to export the chat answer', async () => {
  const names = ['reports_export', 'content_pdf_export']
  const catalog = jest.spyOn(mockHost, 'listTools').mockResolvedValue(names.map(name => ({
    name, description: name, annotations: { readOnlyHint: false }, _meta: { vereino: { safety: 'EXPORT' } }
  })))
  const provider = jest.spyOn(mockHost, 'providerToolDefinitions').mockResolvedValue(names.map(name => ({ name, parameters: {} })))
  try {
    mockCreate.mockResolvedValueOnce(call('reports_export')).mockResolvedValueOnce(call('content_pdf_export'))
      .mockResolvedValueOnce({ output_text: 'Gesamtvolumen: 28.387,64 €' })
    const draft = { kind: 'reportExport', title: 'Controllingbericht 2026', payload: { filePath: '/exports/Controlling.pdf' } }
    mockCallTool.mockResolvedValueOnce({ agentResult: { ok: true, draft }, mcpResult: {} })
    const result = await runAiAgent({ prompt: 'Exportiere einen Controllingbericht für das Jahr 2026 als PDF.', context: {} })
    expect(mockCreate.mock.calls[0][0].tools.map((tool: { name: string }) => tool.name)).toEqual(['reports_export'])
    expect(mockCallTool.mock.calls.map(([name]) => name)).toEqual(['reports_export'])
    expect(result.drafts).toEqual([expect.objectContaining(draft)])
    expect(result.answer).toContain('28.387,64 €')
  } finally {
    catalog.mockRestore()
    provider.mockRestore()
  }
})

test('a PDF request enables exports for that turn only, including attempted calls from the provider', async () => {
  const exports = ['content_pdf_export', 'reports_export', 'reports_export_treasurer', 'reports_export_fiscal']
  const names = ['master_data_list', ...exports]
  const catalog = jest.spyOn(mockHost, 'listTools').mockResolvedValue(names.map(name => ({
    name, description: name, annotations: { readOnlyHint: !exports.includes(name) },
    _meta: { vereino: { safety: exports.includes(name) ? 'EXPORT' : 'READ_ONLY' } }
  })))
  const provider = jest.spyOn(mockHost, 'providerToolDefinitions').mockResolvedValue(names.map(name => ({ name, parameters: {} })))
  try {
    mockCreate.mockResolvedValueOnce(call('content_pdf_export')).mockResolvedValueOnce({ output_text: 'PDF erstellt.' })
    mockCallTool.mockResolvedValueOnce({ agentResult: { ok: true }, mcpResult: {} })
    const first = await runAiAgent({ prompt: 'Diese Liste bitte als PDF.', context: {} })
    expect(mockCreate.mock.calls[0][0].tools.map((tool: { name: string }) => tool.name)).toEqual(names)

    const ranking = 'Der häufigste Tag ist Spende (4 Buchungen).'
    mockCreate.mockResolvedValueOnce(call('content_pdf_export')).mockResolvedValueOnce(call('master_data_list'))
      .mockResolvedValueOnce({ output_text: ranking })
    mockCallTool.mockResolvedValueOnce({ agentResult: { ok: true, answerText: ranking }, mcpResult: {} })
    const second = await runAiAgent({ sessionId: first.sessionId, prompt: 'Welche Tags verwenden wir am häufigsten?', context: {} })
    expect(mockCreate.mock.calls[2][0].tools.map((tool: { name: string }) => tool.name)).toEqual(['master_data_list'])
    expect(mockCallTool.mock.calls.map(([name]) => name)).toEqual(['content_pdf_export', 'master_data_list'])
    expect(second.drafts).toEqual([])
    expect(second.answer).toBe(ranking)
  } finally {
    catalog.mockRestore()
    provider.mockRestore()
  }
})

test.each(['Dashboard', 'AI'])('organization rules reach the central agent from %s', async activeArea => {
  mockCreate.mockResolvedValueOnce({ output_text: 'Antwort nach Vereinsregel.' })
  await runAiAgent({ prompt: 'Wie stehen wir da?', uiContext: { activeArea }, context: { aiRules: [
    { id: 7, name: 'Vorstandsbericht', scope: 'ALL', instruction: 'Fasse Berichte in einfacher Sprache zusammen.' }
  ] } })
  expect(JSON.stringify(mockCreate.mock.calls[0][0].input)).toContain('Fasse Berichte in einfacher Sprache zusammen.')
})

test('an unfinished thinking block requests a clean final answer instead of leaking provider reasoning', async () => {
  mockCreate.mockResolvedValueOnce({ id: 'reasoning', output_text: '<think>Interne Überlegung' })
    .mockResolvedValueOnce({ output_text: 'Bitte wähle einen der beiden Bankbelege aus.' })
  const result = await runAiAgent({ prompt: 'Bereite den Bankimport als Buchung vor.', context: {} })
  expect(result.answer).toBe('Bitte wähle einen der beiden Bankbelege aus.')
  expect(mockCreate.mock.calls[1][0].tool_choice).toBe('none')
})

test('structured report survives an empty final response and repeated read calls run only once', async () => {
  mockCreate.mockResolvedValueOnce(call()).mockResolvedValueOnce(call()).mockResolvedValueOnce({ output_text: '' })
  mockCallTool.mockResolvedValue({ agentResult: { ok: true, report }, mcpResult: {} })
  const result = await runAiAgent({ prompt: 'Wie läuft es finanziell?', context: {} })
  expect(result.reports).toEqual([report])
  expect(result.answer).toBe(report.summary)
  expect(mockCallTool).toHaveBeenCalledTimes(1)
  // Only the compact explanation is sent back to the model, not the entire chart dataset.
  const feedback = JSON.parse(mockCreate.mock.calls[1][0].input[0].output)
  expect(feedback.report.scope).toEqual(report.datasets.finance.scope)
  expect(feedback.report.datasets).toBeUndefined()
})

test('rules can be read first and the full tool catalog remains available after a duplicate', async () => {
  const names = ['memory_list', 'master_data_list']
  const catalog = jest.spyOn(mockHost, 'listTools').mockResolvedValue(names.map(name => ({ name, description: name, annotations: { readOnlyHint: true } })))
  const provider = jest.spyOn(mockHost, 'providerToolDefinitions').mockResolvedValue(names.map(name => ({ name, parameters: {} })))
  const lookup = (name: string, id: number) => ({ id: String(id), output: [{ type: 'function_call', name, arguments: '{}', call_id: String(id) }] })
  const ranking = 'Buchungs-Tags nach Anzahl zugeordneter Buchungen\n- Spende (4)'
  try {
    mockCreate.mockResolvedValueOnce(lookup('memory_list', 1)).mockResolvedValueOnce(lookup('memory_list', 2))
      .mockResolvedValueOnce(lookup('master_data_list', 3)).mockResolvedValueOnce({ output_text: '' })
      .mockResolvedValueOnce({ output_text: '' })
    mockCallTool.mockResolvedValueOnce({ agentResult: { ok: true, data: { rows: [] } }, mcpResult: {} })
      .mockResolvedValueOnce({ agentResult: { ok: true, answerText: ranking }, mcpResult: {} })
    const result = await runAiAgent({ prompt: 'Welche Tags haben die häufigste Zuordnung?', context: {} })
    expect(mockCallTool.mock.calls.map(([name]) => name)).toEqual(names)
    expect(mockCreate.mock.calls[2][0].tools.map((tool: { name: string }) => tool.name)).toEqual(names)
    expect(mockCreate.mock.calls[3][0].tools.map((tool: { name: string }) => tool.name)).toEqual(names)
    expect(result.answer).toEqual(ranking)
  } finally {
    catalog.mockRestore()
    provider.mockRestore()
  }
})

test('a read with different filters still runs after a repeat, and only consecutive identical retries end early', async () => {
  const read = (id: number, month: string) => ({
    id: String(id), output: [{ type: 'function_call', name: 'reports_summary', arguments: JSON.stringify({ month }), call_id: String(id) }]
  })
  for (const [id, month] of ['Jan', 'Jan', 'Feb', 'Feb', 'Feb'].entries()) mockCreate.mockResolvedValueOnce(read(id, month))
  mockCreate.mockResolvedValueOnce({ output_text: 'Beide Monate ausgewertet.' })
  mockCallTool.mockResolvedValue({ agentResult: { ok: true, data: { income: 12 } }, mcpResult: {} })
  const result = await runAiAgent({ prompt: 'Vergleiche Januar und Februar.', context: {}, maxSteps: 8 })
  expect(mockCallTool.mock.calls.map(([, args]) => args)).toEqual([{ month: 'Jan' }, { month: 'Feb' }])
  expect(mockCreate.mock.calls[5][0]).toMatchObject({ tool_choice: 'none', input: [expect.objectContaining({ call_id: '4' }), expect.anything()] })
  expect(result.answer).toBe('Beide Monate ausgewertet.')
})

test('a tool call at the step limit receives an explicit finalization with tools disabled', async () => {
  mockCreate.mockResolvedValueOnce(call('reports_summary')).mockResolvedValueOnce(call('reports_summary')).mockResolvedValueOnce({ output_text: 'Die Ausgaben betragen 119 €.' })
  mockCallTool.mockResolvedValue({ agentResult: { ok: true, data: { expense: 119 } }, mcpResult: {} })
  const result = await runAiAgent({ prompt: 'Was wurde ausgegeben?', context: {}, maxSteps: 1 })
  expect(mockCreate.mock.calls[2][0].tool_choice).toBe('none')
  expect(mockCreate.mock.calls[2][0].input[0]).toMatchObject({ type: 'function_call_output', call_id: 'call' })
  expect(mockCallTool).toHaveBeenCalledTimes(1)
  expect(result.answer).toBe('Die Ausgaben betragen 119 €.')
  expect(result.answer).not.toContain('Daten geprüft')
})

test('alternating already answered queries trigger one recovery opportunity before finalization', async () => {
  for (const name of ['reports_summary', 'reports_answer', 'reports_summary', 'reports_answer']) {
    mockCreate.mockResolvedValueOnce(call(name))
  }
  mockCreate.mockResolvedValueOnce({ output_text: 'Auswertung abgeschlossen.' })
  mockCallTool.mockResolvedValue({ agentResult: { ok: true, data: {} }, mcpResult: {} })
  await runAiAgent({ prompt: 'Vergleiche die Berichte.', context: {}, maxSteps: 8 })
  expect(mockCallTool).toHaveBeenCalledTimes(2)
  expect(mockCreate.mock.calls[3][0].input.at(-1)).toMatchObject({ content: expect.stringContaining('Welche Information fehlt') })
  expect(mockCreate.mock.calls[4][0].tool_choice).toBe('none')
})

test('a graphical report does not swallow the answer to additional parts of a free-form request', async () => {
  mockCreate.mockResolvedValueOnce(call()).mockResolvedValueOnce({ output_text: 'Zusätzlich sind zwei Mitgliedsbeiträge offen.' })
  mockCallTool.mockResolvedValue({ agentResult: { ok: true, report }, mcpResult: {} })
  const result = await runAiAgent({ prompt: 'Ordne unsere Finanzen ein und prüfe offene Beiträge.', context: {} })
  expect(result.reports).toEqual([report])
  expect(result.answer).toBe('Zusätzlich sind zwei Mitgliedsbeiträge offen.')
})

test('Mittwald agent retains tool results and uses conversational reasoning on follow-up requests', async () => {
  mockProvider = 'mittwald'
  const tool = { id: 'tool-1', type: 'function', function: { name: 'reports_summary', arguments: '{}' } }
  mockChat.mockResolvedValueOnce({ choices: [{ message: { role: 'assistant', content: '', tool_calls: [tool] } }] })
    .mockResolvedValueOnce({ choices: [{ message: { role: 'assistant', content: 'Zusammenfassung.' } }] })
  mockCallTool.mockResolvedValue({ agentResult: { ok: true, data: { amount: 10 } }, mcpResult: {} })
  const result = await runAiAgent({ prompt: 'Fasse die Buchungen zusammen.', context: {} })
  expect(result.answer).toBe('Zusammenfassung.')
  expect(mockCreate).not.toHaveBeenCalled()
  expect(mockChat.mock.calls[1][0]).toMatchObject({
    chat_template_kwargs: { reasoning_effort: 'low' },
    messages: expect.arrayContaining([{ role: 'tool', tool_call_id: 'tool-1', content: expect.stringContaining('10') }])
  })
})

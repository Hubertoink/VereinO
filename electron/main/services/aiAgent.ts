import type { AiAgentDraft, AiAgentToolResult } from './aiAgentTools'
import type { ReportAnswer } from '../../../shared/aiReporting'
import { requestsSingleStandardReport, wantsReportExport } from '../../../shared/aiExportIntent'
import { AiReportAnswerSchema } from '../ipc/schemas/aiReporting'
import {
  createClient,
  createClaudeConversation,
  extractOutputText,
  getAiSettings,
  normalizeUsage,
  type AiContext,
  type AiSettings,
  type AiUsage
} from './ai'
import {
  mittwaldThinkingOptions
} from '../../../shared/aiModelProfiles'
import { selectAiProtocol, type AiConversationRequest, type AiResponse, type AiToolResult } from './aiProviderProtocol'
import type OpenAI from 'openai'
import { buildAgentInstructions } from './aiAgentInstructions'
import { VereinoMcpHost } from './aiMcp'
import {
  appendAiAgentEvent,
  getOrCreateAiAgentSession,
  listAiAgentEvents,
  updateAiAgentSession,
  type AiAgentEventRow
} from '../repositories/aiAgentSessions'
import {
  listAiAgentAutoRules,
  listAiAgentMemory,
  matchingAiAgentAutoRules
} from '../repositories/aiAgentKnowledge'

export type AiAgentToolTrace = {
  name: string
  args: unknown
  ok: boolean
  summary?: string | null
}

export type AiAgentTraceEvent = {
  id: string
  kind: 'tool_call' | 'tool_result' | 'draft' | 'memory' | 'rule' | 'message'
  title: string
  detail?: string | null
  ok?: boolean
  payload?: unknown
}

export type AiAgentRunResult = {
  sessionId: string
  title?: string | null
  answer: string
  model: string
  toolCalls: AiAgentToolTrace[]
  trace: AiAgentTraceEvent[]
  drafts: AiAgentDraft[]
  reports?: ReportAnswer[]
  usage: AiUsage
}

function emptyUsage(model: string): AiUsage {
  return {
    inputTokens: 0,
    cachedInputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    pricingNote: `Keine KI-Nutzung fuer Modell ${model}.`
  }
}

function mergeUsage(current: AiUsage, next: AiUsage): AiUsage {
  const estimatedCostUsd =
    current.estimatedCostUsd == null || next.estimatedCostUsd == null
      ? null
      : Math.round((current.estimatedCostUsd + next.estimatedCostUsd) * 1_000_000) / 1_000_000
  return {
    inputTokens: current.inputTokens + next.inputTokens,
    cachedInputTokens: current.cachedInputTokens + next.cachedInputTokens,
    outputTokens: current.outputTokens + next.outputTokens,
    reasoningTokens: current.reasoningTokens + next.reasoningTokens,
    totalTokens: current.totalTokens + next.totalTokens,
    estimatedCostUsd,
    pricingNote: next.pricingNote || current.pricingNote
  }
}

function eventForPrompt(event: AiAgentEventRow) {
  if (event.toolName === 'donation_receipt_draft_prepare' && event.kind === 'call') {
    return `Bisherige Angaben zur Spendenbescheinigung: ${JSON.stringify((event.payload as { args?: unknown } | null)?.args)}`
  }
  const label =
    event.role === 'tool'
      ? `Tool ${event.toolName || event.kind}`
      : event.role === 'assistant'
        ? 'VereinO KI'
        : event.role === 'system'
          ? 'System'
          : 'Nutzer'
  const reports = (event.payload as { reports?: { scope?: unknown }[] } | null)?.reports
  const scopes = reports?.map(report => report.scope).filter(Boolean)
  const dates = scopes?.length ? `\nBerichtszeiträume: ${JSON.stringify(scopes)}` : ''
  return `${label}: ${(event.content || '').slice(0, 1600)}${dates}`
}

function parseToolArguments(value: unknown) {
  if (typeof value !== 'string') return value || {}
  if (!value.trim()) return {}
  return JSON.parse(value)
}

function summarizeToolResult(value: unknown) {
  const text = JSON.stringify(value)
  return text.length > 800 ? `${text.slice(0, 800)}...` : text
}

function stableToolArguments(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableToolArguments).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableToolArguments(item)}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

function collectDrafts(result: any) {
  const drafts: AiAgentDraft[] = []
  if (result?.draft) drafts.push(result.draft)
  if (Array.isArray(result?.drafts)) drafts.push(...result.drafts)
  return drafts
}

function draftAutoApprovalPayload(draft: AiAgentDraft) {
  const payload = draft.payload as any
  return {
    ...payload,
    title: draft.title,
    kind: draft.kind,
    changeCount: Array.isArray(payload?.changes) ? payload.changes.length : undefined,
    reason: payload?.reason
  }
}

function applyAutoApproval(draft: AiAgentDraft): AiAgentDraft {
  const rules = matchingAiAgentAutoRules(draft.kind, draftAutoApprovalPayload(draft))
  if (!rules.length) return draft
  return {
    ...draft,
    autoApproval: {
      action: rules.some((rule) => rule.action === 'AUTO_APPLY_SAFE')
        ? 'AUTO_APPLY_SAFE'
        : 'AUTO_PRESELECT',
      ruleIds: rules.map((rule) => rule.id),
      ruleNames: rules.map((rule) => rule.name)
    }
  }
}

function responseFunctionCalls(response: any) {
  return (response?.output || []).filter((item: any) => item?.type === 'function_call')
}

function mittwaldToolDefinitions(tools: NonNullable<AiConversationRequest['tools']>) {
  return tools.map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters
    }
  }))
}

async function createMittwaldAgentResponse(input: {
  client: ReturnType<typeof createClient>
  model: string
  messages: any[]
  tools: NonNullable<AiConversationRequest['tools']>
  reasoningEffort: 'low' | 'medium' | 'high'
  toolChoice?: 'auto' | 'none'
}) {
  const chatTemplateKwargs = mittwaldThinkingOptions(input.model, input.reasoningEffort)
  const completion = await input.client.chat.completions.create({
    model: input.model,
    messages: input.messages,
    tools: mittwaldToolDefinitions(input.tools),
    tool_choice: input.toolChoice || 'auto',
    temperature: 0.2,
    ...(chatTemplateKwargs ? { chat_template_kwargs: chatTemplateKwargs } : {})
  } as any)
  const message = completion.choices[0]?.message
  return {
    output_text: message?.content || '',
    output: (message?.tool_calls || []).map((call: any) => ({
      type: 'function_call',
      name: call.function?.name,
      arguments: call.function?.arguments || '{}',
      call_id: call.id
    })),
    usage: completion.usage,
    mittwaldMessage: message
  }
}

function createAgentResponder(settings: AiSettings) {
  type Respond = (request: AiConversationRequest) => Promise<AiResponse>
  return selectAiProtocol<Respond>(settings.provider, {
    messages: () => createClaudeConversation(settings),
    responses: () => {
      const client = createClient(settings)
      return request => client.responses.create(request as OpenAI.Responses.ResponseCreateParamsNonStreaming)
    },
    chat: () => createMittwaldAgentConversation(createClient(settings))
  })
}

function createMittwaldAgentConversation(client: OpenAI) {
  const messages: any[] = []
  return async (request: AiConversationRequest) => {
    if (!messages.length) messages.push({ role: 'system', content: request.instructions })
    const items = typeof request.input === 'string' ? [{ role: 'user' as const, content: request.input }] : request.input
    for (const item of items) {
      if ('type' in item) {
        messages.push({ role: 'tool', tool_call_id: item.call_id, content: item.output })
      } else {
        messages.push({ role: item.role, content: typeof item.content === 'string' ? item.content : item.content.map(part => {
          if (part.type !== 'input_text') throw new Error('Agentenaufrufe erwarten Text.')
          return part.text
        }).join('\n') })
      }
    }
    const response = await createMittwaldAgentResponse({
      client, model: request.model, messages, tools: request.tools ?? [],
      reasoningEffort: request.reasoning?.effort ?? 'medium', toolChoice: request.tool_choice
    })
    messages.push(response.mittwaldMessage)
    return response
  }
}

export async function runAiAgent(input: {
  sessionId?: string | null
  prompt: string
  context: AiContext
  readOverview?: () => AiContext
  uiContext?: unknown
  model?: string | null
  maxSteps?: number
}): Promise<AiAgentRunResult> {
  const settings = getAiSettings()
  const model = input.model || settings.textModel
  const session = getOrCreateAiAgentSession({
    sessionId: input.sessionId || null,
    title: input.prompt.slice(0, 80)
  })
  if (!session.title)
    updateAiAgentSession({ sessionId: session.id, title: input.prompt.slice(0, 80) })

  const history = listAiAgentEvents(session.id, 60)
    .filter(event => event.role === 'user' || event.role === 'assistant' ||
      (event.toolName === 'donation_receipt_draft_prepare' && event.kind === 'call'))
    .slice(-8)
  appendAiAgentEvent(session.id, {
    role: 'user',
    kind: 'message',
    content: input.prompt,
    payload: input.uiContext ? { uiContext: input.uiContext } : undefined
  })

  const mcpHost = await VereinoMcpHost.create({ context: input.context, sessionId: session.id, readOverview: input.readOverview })
  try {
    const exportRequested = wantsReportExport(input.prompt)
    const tools = await mcpHost.listTools()
    const disabledExports = new Set(tools.filter(tool => !exportRequested && tool._meta?.vereino?.safety === 'EXPORT').map(tool => tool.name))
    if (exportRequested && requestsSingleStandardReport(input.prompt)) disabledExports.add('content_pdf_export')
    const toolByName = new Map(tools.map((tool) => [tool.name, tool]))
    const memory = listAiAgentMemory({ activeOnly: true, limit: 80 })
    const autoRules = listAiAgentAutoRules({ enabledOnly: true, limit: 80 })
    const instructions = await mcpHost.getAgentInstructions()
    const providerTools = (await mcpHost.providerToolDefinitions()).filter(tool => !disabledExports.has(tool.name))
    const prompt = [
      'VereinO-Basiskontext:',
      JSON.stringify(input.context.organization || {}),
      '',
      'Persistentes VereinO-Agent-Memory:',
      JSON.stringify(
        memory
          .map((item) => ({
            scope: item.scope,
            key: item.key,
            value: item.value,
            confidence: item.confidence
          }))
          .slice(0, 80)
      ),
      '',
      'Organisationweite KI-Regeln (verbindlich anwenden, sofern Bedingung und Geltungsbereich passen):',
      JSON.stringify(input.context.aiRules || []),
      '',
      'Aktive Auto-Approve-Regeln:',
      JSON.stringify(
        autoRules
          .map((rule) => ({
            id: rule.id,
            name: rule.name,
            draftKind: rule.draftKind,
            action: rule.action,
            conditions: rule.conditions
          }))
          .slice(0, 80)
      ),
      '',
      `Heutiges lokales Datum: ${new Date().toISOString().slice(0, 10)}`,
      '',
      input.uiContext ? `Aktueller UI-Kontext:\n${JSON.stringify(input.uiContext)}` : '',
      '',
      'Persistente Sitzung bisher:',
      history.map(eventForPrompt).join('\n\n') || '-',
      '',
      'Aktuelle Nutzernachricht:',
      input.prompt
    ]
      .filter(Boolean)
      .join('\n')

    let usage = emptyUsage(model)
    const drafts: AiAgentDraft[] = []
    const reports: ReportAnswer[] = []
    const toolCalls: AiAgentToolTrace[] = []
    const completedWriteTools = new Map<string, any>()
    const completedReadTools = new Map<string, AiAgentToolResult>()
    const trace: AiAgentTraceEvent[] = [
      {
        id: `memory-${Date.now()}`,
        kind: 'memory',
        title: 'Memory geladen',
        detail: `${memory.length} Memory-Eintrag(e), ${autoRules.length} Auto-Regel(n)`,
        ok: true,
        payload: { memory, autoRules }
      }
    ]
    const respond = createAgentResponder(settings)
    const baseRequest = {
      model,
      instructions: instructions || buildAgentInstructions(settings.bookingCommentsEnabled, input.context.organization?.profile, settings.masterDataCreation),
      tools: providerTools,
      reasoning: { effort: settings.defaultReasoningEffort },
      text: { verbosity: 'medium' as const }
    }

    let response: any = await respond({
      ...baseRequest,
      input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }] }]
    })
    usage = mergeUsage(usage, normalizeUsage(response, model))

    const maxSteps = Math.max(1, Math.min(8, Number(input.maxSteps || 5)))
    for (let step = 0; step < maxSteps; step += 1) {
      const calls = responseFunctionCalls(response)
      if (!calls.length) break

      const outputs: AiToolResult[] = []
      let cachedCalls = 0
      for (const call of calls) {
        const tool = toolByName.get(call.name)
        const args = parseToolArguments(call.arguments)
        if (!tool || disabledExports.has(tool.name)) {
          const error = !tool ? `Unbekanntes Tool: ${call.name}`
            : exportRequested ? 'Für diesen Auftrag genügt der Standardbericht. Verwende den passenden Berichtsexport oder dessen bereits erzeugte Datei.'
            : 'Für diese Nachricht wurde kein Export angefordert. Nutze bei Bedarf die Lesewerkzeuge und beantworte die Frage direkt im Chat.'
          const missing = { ok: false, error }
          outputs.push({
            type: 'function_call_output',
            call_id: call.call_id,
            output: JSON.stringify(missing)
          })
          toolCalls.push({ name: call.name, args, ok: false, summary: missing.error })
          continue
        }

        const isReadOnly = !!tool.annotations?.readOnlyHint
        const executionKey = `${tool.name}:${stableToolArguments(args)}`
        const completed = isReadOnly ? completedReadTools.get(executionKey) : completedWriteTools.get(executionKey)
        if (completed) {
          cachedCalls++
          const result = isReadOnly ? {
            ok: true,
            message: 'Dieser identische Schritt wurde bereits ausgeführt. Nutze das frühere Ergebnis. Fehlen andere Daten, wähle das dafür zuständige Werkzeug.'
          } : {
            ...completed, draft: undefined, drafts: undefined, report: undefined, usage: undefined,
            data: { ...completed.data, message: 'Dieser identische Schritt wurde bereits ausgeführt. Verwende das vorhandene Ergebnis.' }
          }
          outputs.push({
            type: 'function_call_output',
            call_id: call.call_id,
            output: JSON.stringify(result)
          })
          toolCalls.push({
            name: tool.name,
            args,
            ok: true,
            summary: 'Identischer Tool-Aufruf übersprungen.'
          })
          trace.push({
            id: `tool-result-${step}-${toolCalls.length}-${Date.now()}`,
            kind: 'tool_result',
            title: tool.name,
            detail: 'Identischer Schritt wurde nicht wiederholt.',
            ok: true,
            payload: { result, skippedDuplicate: true }
          })
          continue
        }

        appendAiAgentEvent(session.id, {
          role: 'tool',
          kind: 'call',
          toolName: tool.name,
          content: tool.description,
          payload: { args, readOnly: !!tool.annotations?.readOnlyHint }
        })
        trace.push({
          id: `tool-call-${step}-${toolCalls.length}-${Date.now()}`,
          kind: 'tool_call',
          title: tool.name,
          detail: tool.description,
          ok: true,
          payload: { args, readOnly: !!tool.annotations?.readOnlyHint }
        })

        try {
          const { agentResult: result, mcpResult } = await mcpHost.callTool(tool.name, args)
          if (!isReadOnly && result.ok) completedWriteTools.set(executionKey, result)
          if (isReadOnly && result.ok) completedReadTools.set(executionKey, result)
          // A write invalidates earlier reads; identical reads are cached only within a stable step sequence.
          if (!isReadOnly && result.ok) completedReadTools.clear()
          if (result.report && result.ok) {
            reports.push(AiReportAnswerSchema.parse(result.report))
            if (result.usage) usage = mergeUsage(usage, result.usage)
          }
          const nextDrafts = collectDrafts(result).map(applyAutoApproval)
          drafts.push(...nextDrafts)
          for (const draft of nextDrafts) {
            trace.push({
              id: `draft-${draft.kind}-${drafts.length}-${Date.now()}`,
              kind: 'draft',
              title: draft.title,
              detail: draft.autoApproval
                ? `Auto-Regel: ${draft.autoApproval.ruleNames.join(', ')}`
                : draft.kind,
              ok: true,
              payload: { kind: draft.kind, autoApproval: draft.autoApproval || null }
            })
          }
          const modelResult = result.answerText && result.data ? { ...result, answerText: undefined } : result
          outputs.push({
            type: 'function_call_output',
            call_id: call.call_id,
            output: JSON.stringify(result.report ? { ok: result.ok, report: {
              title: result.report.title, summary: result.report.summary, notes: result.report.notes,
              scope: result.report.datasets.finance.scope
            }, message: 'Die vollständigen Kennzahlen, Diagramme und Quellen werden dem Nutzer bereits angezeigt. Keine erneute Abfrage nötig.' } : modelResult)
          })
          toolCalls.push({
            name: tool.name,
            args,
            ok: !!result.ok,
            summary: summarizeToolResult(result)
          })
          trace.push({
            id: `tool-result-${step}-${toolCalls.length}-${Date.now()}`,
            kind: 'tool_result',
            title: tool.name,
            detail: result.ok
              ? 'Tool erfolgreich ausgeführt.'
              : result.warning || 'Tool mit Hinweis beendet.',
            ok: !!result.ok,
            payload: { mcp: mcpResult, result }
          })
          appendAiAgentEvent(session.id, {
            role: 'tool',
            kind: 'result',
            toolName: tool.name,
            content: result.ok
              ? 'Tool erfolgreich ausgeführt.'
              : result.warning || 'Tool mit Hinweis beendet.',
            payload: result
          })
        } catch (error: any) {
          const result = { ok: false, error: error?.message || String(error) }
          outputs.push({
            type: 'function_call_output',
            call_id: call.call_id,
            output: JSON.stringify(result)
          })
          toolCalls.push({ name: tool.name, args, ok: false, summary: result.error })
          trace.push({
            id: `tool-error-${step}-${toolCalls.length}-${Date.now()}`,
            kind: 'tool_result',
            title: tool.name,
            detail: result.error,
            ok: false,
            payload: result
          })
          appendAiAgentEvent(session.id, {
            role: 'tool',
            kind: 'error',
            toolName: tool.name,
            content: result.error,
            payload: { args }
          })
        }
      }

      const stalled = cachedCalls === calls.length
      const nextInput: AiConversationRequest['input'] = [...outputs]
      if (stalled) nextInput.push({ role: 'user', content: 'Diese Runde hat keine neuen Daten geliefert. Welche Information fehlt für die ursprüngliche Frage? Nutze eine passende Datenquelle oder einen anderen Filter, falls diese Information fehlt. Andernfalls antworte mit den vorliegenden Ergebnissen.' })
      response = await respond({ ...baseRequest, previous_response_id: response.id, input: nextInput })
      usage = mergeUsage(usage, normalizeUsage(response, model))
      // A repeat gets feedback and the full catalog. Stop only if, after an entire
      // round without progress, the model requests those same cached reads again.
      const nextCalls = responseFunctionCalls(response)
      if (stalled && nextCalls.length && nextCalls.every((call: { name: string; arguments: unknown }) => {
        const key = `${call.name}:${stableToolArguments(parseToolArguments(call.arguments))}`
        return completedReadTools.has(key) || completedWriteTools.has(key)
      })) break
    }

    // A tool call at the step limit has not been executed. Always ask for a final
    // answer without tools instead of silently replacing results with a success placeholder.
    if ((!reports.length && !extractOutputText(response)) || responseFunctionCalls(response).length > 0) {
      try {
        const finalPrompt = 'Formuliere jetzt eine knappe, konkrete Antwort für den Nutzer auf Basis der bereits vorliegenden Tool-Ergebnisse. Rufe keine weiteren Tools auf.'
        const unfinishedCalls: AiToolResult[] = responseFunctionCalls(response).map((call: { name: string; call_id: string; arguments: unknown }) => {
          const key = `${call.name}:${stableToolArguments(parseToolArguments(call.arguments))}`
          const known = completedReadTools.has(key) || completedWriteTools.has(key)
          const result = known
            ? { ok: true, message: 'Die Daten zu dieser Abfrage stehen bereits im Verlauf.' }
            : { ok: false, error: 'Die Werkzeugphase ist beendet. Dieser Aufruf wurde nicht ausgeführt. Benenne verbleibende Lücken.' }
          return { type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(result) }
        })
        response = await respond({
          ...baseRequest,
          tool_choice: 'none',
          previous_response_id: response.id,
          input: [...unfinishedCalls, { role: 'user', content: [{ type: 'input_text', text: finalPrompt }] }]
        })
        usage = mergeUsage(usage, normalizeUsage(response, model))
      } catch {
        // A concise fallback below is preferable to dropping a completed tool result.
      }
    }

    const readAnswers = Array.from(completedReadTools.values(), result => result.answerText).filter(Boolean)
    const exportAnswers = drafts.filter(draft => draft.kind === 'reportExport').map(draft => `${draft.title} wurde exportiert.`)
    const factualAnswer = [...reports.map(report => report.summary), ...readAnswers, ...exportAnswers].join('\n\n')
    const answer = extractOutputText(response) || factualAnswer || (drafts.length
      ? 'Ich habe den passenden Review vorbereitet. Bitte prüfe die Vorschau und bestätige sie bei Bedarf.'
      : toolCalls.length
        ? 'Die KI hat auf Basis der Werkzeugaufrufe keine abschließende Antwort geliefert. Die einzelnen Abfragen und ihre Ergebnisse stehen im Agentenverlauf.'
        : 'Ich konnte für diese Anfrage noch keine passenden VereinO-Daten ermitteln.')
    trace.push({
      id: `message-${Date.now()}`,
      kind: 'message',
      title: 'Agent-Antwort',
      detail: answer.slice(0, 300),
      ok: true
    })
    appendAiAgentEvent(session.id, {
      role: 'assistant',
      kind: 'message',
      content: answer,
      payload: {
        toolCalls: toolCalls.map((call) => ({ name: call.name, ok: call.ok })),
        drafts: drafts.map((draft) => ({ kind: draft.kind, title: draft.title })),
        reports: reports.map(report => ({ title: report.title, summary: report.summary, scope: report.datasets.finance.scope }))
      }
    })

    return {
      sessionId: session.id,
      title: session.title,
      answer,
      model,
      toolCalls,
      trace,
      drafts,
      reports,
      usage
    }
  } finally {
    await mcpHost.close().catch(() => {})
  }
}

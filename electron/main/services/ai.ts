import { AI_BOOKING_COMMENTS_SETTING, aiClassificationInstruction, aiBookingComment, aiBookingCommentInstruction, filterOptionalAssignmentWarnings } from '../../../shared/aiBookingPolicy'
import { AI_MASTER_DATA_SETTING, aiMasterDataInstruction, normalizeMasterDataPermissions, type AiMasterDataPermissions } from '../../../shared/aiMasterDataPolicy'
import type { BankAiAnalysisProgress } from '../../../shared/bankAiReviewProgress'
import { session } from 'electron'
import { visibleAiText } from '../../../shared/aiVisibleText'
import { withAiActivity } from './aiActivity'
import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import { selectAiProtocol, type AiInputPart, type AiRequest, type AiResponse } from './aiProviderProtocol'
import { createClaudeResponder } from './aiClaude'
import { AI_PROVIDER_CONFIG, AI_PROVIDER_IDS, normalizeProviderModel, type AiProviderId as AiProvider } from '../../../shared/aiProviders'
import { zodTextFormat } from 'openai/helpers/zod'
import { PDFDocument } from 'pdf-lib'
import { z } from 'zod'
import {
  AiBankImportReviewResultStructured,
  AiBookingAnalysisResult,
  AiBookingAnalysisResultStructured,
  AiInvoiceExtractionResult,
  AiInvoiceFieldSource,
  AiInvoiceExtractionResultStructured,
  AiActionPlan,
  AiActionPlanStructured,
  AiTextDraftResult,
  AiTextDraftResultStructured,
  type TAiActionPlan,
  type TAiBankImportReviewResult,
  type TAiBookingAnalysisResult,
  type TAiInvoiceExtractionResult,
  type TAiTextDraftResult,
  type TAiTextGenerateInput
} from '../ipc/schemas'
import { chatAnswerInstruction } from './aiAgentInstructions'
import { aiKeySetting, aiKeyStorage, migratedPlainKey, readAiKey, storeAiKey } from './aiCredentials'
import { getSetting, setSetting, settingsScope } from './settings'
import { normalizeInvoicePacketGroups } from './invoicePacketSegmentation'
import { normalizeCreditAmounts, normalizeInvoiceDirection, validateInvoiceExtraction } from './invoiceValidation'
import { isPdfInputFile, readEmbeddedPdfText } from './aiDocumentRouting'
import { validateBankReviewResult } from './aiBankReviewValidation'
import {
  mittwaldThinkingOptions,
  supportsMittwaldVision,
  normalizeAiTaskProfile,
  resolveAiTaskModel,
  type AiTaskProfile
} from '../../../shared/aiModelProfiles'

const MODEL_SETTING = 'ai.openai.model'
const TEXT_MODEL_SETTING = 'ai.openai.textModel'
const EFFORT_SETTING = 'ai.openai.reasoningEffort'
const PROVIDER_SETTING = 'ai.openai.provider'
const PROXY_MODE_SETTING = 'ai.network.proxyMode'
const PROXY_URL_SETTING = 'ai.network.proxyUrl'
const PROXY_BYPASS_SETTING = 'ai.network.proxyBypassRules'
const INVOICE_PROFILE_SETTING = 'ai.invoice.profile'
const TEXT_PROFILE_SETTING = 'ai.text.profile'
const MITTWALD_AVAILABLE_MODELS_SETTING = 'ai.mittwald.availableModels'
const DEFAULT_PROVIDER = 'openai'

type AiProxyMode = 'system' | 'direct' | 'manual'

const MODEL_PRICING_USD_PER_MILLION: Record<
  string,
  { input: number; cachedInput: number; output: number }
> = {
  'gpt-6-luna': { input: 0.1, cachedInput: 0.01, output: 0.5 },
  'gpt-6.1-terra': { input: 1, cachedInput: 0.05, output: 5 },
  'gpt-6.2-sol': { input: 2, cachedInput: 0.1, output: 10 },
  'claude-haiku-5-5': { input: 0.1, cachedInput: 0.01, output: 0.5 },
  'claude-sonnet-5-5': { input: 2, cachedInput: 0.1, output: 10 },
  'claude-opus-5-5': { input: 4, cachedInput: 0.2, output: 20 },
  'gpt-5.5': { input: 5, cachedInput: 0.5, output: 30 },
  'gpt-5.4': { input: 2.5, cachedInput: 0.25, output: 15 },
  'gpt-5.4-mini': { input: 0.75, cachedInput: 0.075, output: 4.5 },
  'gpt-5.4-nano': { input: 0.2, cachedInput: 0.02, output: 1.25 },
  'gpt-5': { input: 1.25, cachedInput: 0.125, output: 10 },
  'gpt-5-mini': { input: 0.25, cachedInput: 0.025, output: 2 },
  'gpt-5-nano': { input: 0.05, cachedInput: 0.005, output: 0.4 }
}

export type AiSettings = {
  masterDataCreation: AiMasterDataPermissions
  bookingCommentsEnabled: boolean
  keyStorage?: 'secure' | 'session'
  migratedPlainKey?: boolean
  hasApiKey: boolean
  availableModels?: string[]
  model: string
  textModel: string
  defaultReasoningEffort: 'low' | 'medium' | 'high'
  provider: AiProvider
  apiBaseUrl: string
  invoiceProfile: AiTaskProfile
  textProfile: AiTaskProfile
  proxyMode: AiProxyMode
  proxyUrl: string
  proxyBypassRules: string
}

export type AiUsage = {
  inputTokens: number
  cachedInputTokens: number
  outputTokens: number
  reasoningTokens: number
  totalTokens: number
  estimatedCostUsd: number | null
  pricingNote: string
}

export type AiContext = {
  organization?: { name?: string | null; activeName?: string | null; profile?: 'NONPROFIT' | 'GENERAL'; primaryClassificationLabel?: string | null }
  aiRules?: Array<{
    id: number
    name: string
    scope: 'ALL' | 'BOOKINGS' | 'INVOICES'
    instruction: string
    enabled?: number | boolean
  }>
  primaryClassifications?: Array<{ id: number; name: string; stableKey?: string; color?: string | null; icon?: string | null; isActive?: number | boolean }>
  paymentAccounts?: Array<{
    id: number
    name: string
    kind: string
    ibanLast4?: string | null
    color?: string | null
    sortOrder?: number
    isActive?: number
  }>
  budgets?: Array<{
    id: number
    label?: string
    year?: number
    sphere?: string
    categoryName?: string | null
    projectName?: string | null
    amountPlanned?: number | null
    isArchived?: number
  }>
  earmarks?: Array<{ id: number; code?: string; name?: string; isActive?: number }>
  tags?: Array<{ id?: number; name: string; color?: string | null; usage?: number }>
  parties?: Array<{
    id: number
    name: string
    legalName?: string | null
    role?: string
    city?: string | null
    email?: string | null
    ibanLast4?: string | null
    vatId?: string | null
    isActive?: number
  }>
  members?: any
  reports?: any
  invoices?: any
  recurringBookings?: any
  generatedAt?: string
}

export type AiInputFile = {
  fileName: string
  mimeType?: string | null
  dataBase64: string
}

type AiAnalysisSource = {
  fileName: string
  pageNumber?: number
  pageCount?: number
  label: string
}

type ExpandedAiInputFile = {
  file: AiInputFile
  source: AiAnalysisSource
}

export type AiBankReviewTransaction = {
  membershipCandidates?: import('../../../shared/membershipPayments').MembershipBankCandidate[]
  id: number
  bookingDate: string
  valueDate?: string | null
  direction: 'IN' | 'OUT'
  amount: number
  currency?: string | null
  counterparty?: string | null
  counterpartyIban?: string | null
  purpose?: string | null
  endToEndId?: string | null
  bankReference?: string | null
  paymentAccountId?: number | null
  paymentAccountName?: string | null
  matches?: Array<{
    id: number
    voucherNo?: string | null
    date?: string | null
    type?: string | null
    description?: string | null
    grossAmount?: number | null
    paymentAccountId?: number | null
    paymentAccountName?: string | null
    score?: number | null
    sharedWords?: number | null
    dateDistance?: number | null
    paymentAccountMismatch?: boolean | null
    paymentAccountWarning?: string | null
    matchKind?: 'VOUCHER' | 'RECURRING' | null
    recurringBookingId?: number | null
    recurringBookingName?: string | null
    occurrenceId?: number | null
    scheduledDate?: string | null
  }>
}

function activeProvider(): AiProvider {
  const stored = getSetting(PROVIDER_SETTING)
  return AI_PROVIDER_IDS.find(id => id === stored) ?? DEFAULT_PROVIDER
}

function storedSecret(provider: AiProvider) {
  return readAiKey(settingsScope(), provider, getSetting(aiKeySetting(provider)))
}

function catalogKey(provider: AiProvider) {
  return provider === 'mittwald' ? MITTWALD_AVAILABLE_MODELS_SETTING : 'ai.providers.' + provider + '.availableModels'
}

function getStoredModels(provider: AiProvider): string[] {
  const stored = getSetting<unknown>(catalogKey(provider))
  return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string' && !!id.trim()) : []
}

type ModelPreferences = Pick<AiSettings, 'model' | 'textModel' | 'invoiceProfile' | 'textProfile'>

function modelPreferences(provider: AiProvider): ModelPreferences {
  const scoped = getSetting<ModelPreferences>('ai.providers.' + provider + '.models')
  if (scoped) return scoped
  const legacy = provider === activeProvider()
  const model = legacy ? getSetting<string>(MODEL_SETTING) : undefined
  const textModel = legacy ? getSetting<string>(TEXT_MODEL_SETTING) : undefined
  // OpenAI previously exposed model IDs directly, even when a hidden profile was stored.
  const legacyProfile = (key: string, value: string | undefined, previousDefault: string) => {
    if (provider === 'openai') return value && value !== previousDefault ? 'custom' : 'auto'
    return normalizeAiTaskProfile(legacy ? getSetting(key) : undefined)
  }
  return {
    model: normalizeProviderModel(provider, model, 'invoice'),
    textModel: normalizeProviderModel(provider, textModel, 'text'),
    invoiceProfile: legacyProfile(INVOICE_PROFILE_SETTING, model, 'gpt-5.5'),
    textProfile: legacyProfile(TEXT_PROFILE_SETTING, textModel, 'gpt-5.4-mini')
  }
}

function resolveProviderTaskModel(
  provider: AiProvider,
  task: 'invoice' | 'text',
  profile: AiTaskProfile,
  configuredModel: string
) {
  return resolveAiTaskModel({
    provider,
    task,
    profile,
    configuredModel,
    availableModels: getStoredModels(provider)
  })
}

function isMittwaldGenerationModel(modelId: string) {
  const normalized = modelId.toLowerCase()
  return !['embedding', 'reranker', 'whisper', 'tts', 'transcribe'].some((kind) => normalized.includes(kind))
}

export function getAiSettings(provider = activeProvider()): AiSettings {
  const apiKey = storedSecret(provider)
  const effort = getSetting<'low' | 'medium' | 'high'>(EFFORT_SETTING) || 'medium'
  const preferences = modelPreferences(provider)
  const { invoiceProfile, textProfile } = preferences
  const availableModels = getStoredModels(provider)
  const model = resolveAiTaskModel({ provider, task: 'invoice', profile: invoiceProfile, configuredModel: preferences.model, availableModels })
  const textModel = resolveAiTaskModel({ provider, task: 'text', profile: textProfile, configuredModel: preferences.textModel, availableModels })
  const apiBaseUrl = AI_PROVIDER_CONFIG[provider].apiBaseUrl
  const proxyMode = getSetting<AiProxyMode>(PROXY_MODE_SETTING) || 'system'
  return {
    bookingCommentsEnabled: getSetting(AI_BOOKING_COMMENTS_SETTING) !== false,
    masterDataCreation: normalizeMasterDataPermissions(getSetting(AI_MASTER_DATA_SETTING)),
    hasApiKey: !!apiKey.trim(),
    keyStorage: aiKeyStorage(settingsScope(), provider),
    migratedPlainKey: getSetting(migratedPlainKey) === true,
    availableModels: availableModels.length ? availableModels : undefined,
    model,
    textModel,
    defaultReasoningEffort: effort,
    provider,
    apiBaseUrl,
    invoiceProfile,
    textProfile,
    proxyMode: ['system', 'direct', 'manual'].includes(proxyMode) ? proxyMode : 'system',
    proxyUrl: getSetting<string>(PROXY_URL_SETTING) || '',
    proxyBypassRules: getSetting<string>(PROXY_BYPASS_SETTING) || '<local>'
  }
}

export function setAiSettings(input: {
  masterDataCreation?: Partial<AiMasterDataPermissions>
  bookingCommentsEnabled?: boolean
  apiKey?: string
  model?: string
  textModel?: string
  defaultReasoningEffort?: 'low' | 'medium' | 'high'
  provider?: AiProvider
  invoiceProfile?: AiTaskProfile
  textProfile?: AiTaskProfile
  apiBaseUrl?: string
  proxyMode?: AiProxyMode
  proxyUrl?: string
  proxyBypassRules?: string
}) {
  const current = getAiSettings()
  const provider = input.provider || current.provider
  const preferences = modelPreferences(provider)
  if (input.proxyUrl !== undefined) {
    const proxyUrl = input.proxyUrl.trim()
    if (proxyUrl) {
      let parsed: URL
      try {
        parsed = new URL(proxyUrl)
      } catch {
        throw new Error('Die manuelle Proxy-Adresse ist ungültig.')
      }
      if (!['http:', 'https:', 'socks4:', 'socks5:'].includes(parsed.protocol)) {
        throw new Error('Der Proxy muss HTTP, HTTPS, SOCKS4 oder SOCKS5 verwenden.')
      }
      if (parsed.username || parsed.password) {
        throw new Error('Proxy-Zugangsdaten bitte über Windows bzw. die Firmenanmeldung verwalten.')
      }
    }
    setSetting(PROXY_URL_SETTING, proxyUrl)
  }

  if (input.apiKey?.trim()) {
    setSetting(aiKeySetting(provider), storeAiKey(settingsScope(), provider, input.apiKey.trim()))
    setSetting(catalogKey(provider), [])
  }
  if (provider !== current.provider) {
    setSetting('ai.providers.' + current.provider + '.models', modelPreferences(current.provider))
  }
  setSetting('ai.providers.' + provider + '.models', {
    model: normalizeProviderModel(provider, input.model ?? preferences.model, 'invoice'),
    textModel: normalizeProviderModel(provider, input.textModel ?? preferences.textModel, 'text'),
    invoiceProfile: input.invoiceProfile ?? (provider === 'openai' && input.model ? 'custom' : preferences.invoiceProfile),
    textProfile: input.textProfile ?? (provider === 'openai' && input.textModel ? 'custom' : preferences.textProfile)
  })
  if (input.defaultReasoningEffort) setSetting(EFFORT_SETTING, input.defaultReasoningEffort)
  if (input.provider) setSetting(PROVIDER_SETTING, input.provider)
  if (input.proxyMode) setSetting(PROXY_MODE_SETTING, input.proxyMode)
  if (input.proxyBypassRules !== undefined) {
    setSetting(PROXY_BYPASS_SETTING, input.proxyBypassRules.trim())
  }
  if (input.bookingCommentsEnabled !== undefined) setSetting(AI_BOOKING_COMMENTS_SETTING, input.bookingCommentsEnabled)
  if (input.masterDataCreation !== undefined) setSetting(AI_MASTER_DATA_SETTING, normalizeMasterDataPermissions({ ...current.masterDataCreation, ...input.masterDataCreation }))
  return { ok: true, ...getAiSettings() }
}

function getApiKey(provider: AiProvider) {
  const key = storedSecret(provider).trim()
  if (!key) throw new Error('API-Key fehlt. Bitte in KI > Einstellungen hinterlegen.')
  return key
}

const aiNetworkSession = () => session.fromPartition('persist:vereino-ai-network')
let appliedProxySignature = ''
let proxyConfiguration: Promise<void> | null = null

function electronProxyConfig(settings: AiSettings) {
  if (settings.proxyMode === 'direct') return { mode: 'direct' as const }
  if (settings.proxyMode === 'manual') {
    if (!settings.proxyUrl.trim()) throw new Error('Bitte eine manuelle Proxy-Adresse eintragen.')
    return {
      mode: 'fixed_servers' as const,
      proxyRules: settings.proxyUrl.trim(),
      proxyBypassRules: settings.proxyBypassRules.trim()
    }
  }
  return { mode: 'system' as const }
}

async function configureAiNetwork(settings: AiSettings) {
  const config = electronProxyConfig(settings)
  const signature = JSON.stringify(config)
  if (signature === appliedProxySignature && proxyConfiguration) return proxyConfiguration
  appliedProxySignature = signature
  proxyConfiguration = aiNetworkSession()
    .setProxy(config)
    .catch((error) => {
      appliedProxySignature = ''
      proxyConfiguration = null
      throw error
    })
  return proxyConfiguration
}

function createElectronFetch(settings: AiSettings): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    await configureAiNetwork(settings)
    return aiNetworkSession().fetch(input as any, init as any) as any
  }) as typeof fetch
}

export function createClient(settings = getAiSettings()) {
  return new OpenAI({
    apiKey: getApiKey(settings.provider),
    baseURL: settings.apiBaseUrl,
    fetch: createElectronFetch(settings),
    // A stalled provider request must not block the invoice batch for many minutes.
    timeout: 120_000,
    maxRetries: 1
  })
}

function createClaudeClient(settings: AiSettings) {
  return new Anthropic({
    apiKey: getApiKey('anthropic'),
    baseURL: settings.apiBaseUrl,
    fetch: createElectronFetch(settings),
    timeout: 120_000,
    maxRetries: 1
  })
}

export function createClaudeConversation(settings: AiSettings) {
  return createClaudeResponder(createClaudeClient(settings))
}

function mittwaldChatContent(content: AiInputPart[]): OpenAI.Chat.Completions.ChatCompletionContentPart[] {
  return content.map((part) => {
    if (part?.type === 'input_text') return { type: 'text', text: part.text }
    if (part?.type === 'input_image') {
      return { type: 'image_url', image_url: { url: part.image_url } }
    }
    // Mittwalds GLM-OCR Dokument-Proxy erwartet Dokumente als Data-URI im image_url-Feld.
    return { type: 'image_url', image_url: { url: part.file_data } }
  })
}

function mittwaldJsonInstruction(format: OpenAI.Responses.ResponseTextConfig['format']) {
  if (format?.type !== 'json_schema' || !format?.schema) return ''
  return [
    'Antworte ausschließlich mit einem gültigen JSON-Objekt ohne Markdown oder Codeblock.',
    'Das JSON muss diesem Schema entsprechen; ergänze keine weiteren Felder:',
    JSON.stringify(format.schema)
  ].join('\n')
}

function parseMittwaldJson(text: string) {
  const normalized = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  return JSON.parse(normalized)
}

/**
 * Mittwald implements Chat Completions as its stable OpenAI-compatible surface.
 * The Responses API is kept for providers that support OpenAI structured output natively.
 */
export function createAiResponse(request: AiRequest, settings = getAiSettings()): Promise<AiResponse> {
  return withAiActivity(() => selectAiProtocol<Promise<AiResponse>>(settings.provider, {
    messages: () => createClaudeConversation(settings)(request),
    responses: () => createClient(settings).responses.create(request as OpenAI.Responses.ResponseCreateParamsNonStreaming),
    chat: () => createMittwaldResponse(request, createClient(settings))
  }))
}

async function createMittwaldResponse(request: AiRequest, client: OpenAI): Promise<AiResponse> {
  const input = Array.isArray(request.input)
    ? request.input
    : [{ role: 'user', content: request.input }]
  const messages: any[] = []
  const instructions = [request.instructions, mittwaldJsonInstruction(request.text?.format)]
    .filter(Boolean)
    .join('\n\n')
  if (instructions) messages.push({ role: 'system', content: instructions })
  for (const item of input) {
    const content = Array.isArray(item?.content)
      ? mittwaldChatContent(item.content)
      : (item?.content ?? item)
    messages.push({ role: item?.role || 'user', content })
  }

  const usesStructuredOutput = request.text?.format?.type === 'json_schema' || request.text?.format?.type === 'json_object'
  const chatTemplateKwargs = mittwaldThinkingOptions(request.model, request.reasoning?.effort, usesStructuredOutput)
  const chatRequest = {
    model: request.model,
    messages,
    // Low temperature helps the prompt-enforced JSON fallback stay parseable.
    temperature: request.text?.format || request.model === 'GLM-OCR' ? 0.1 : undefined,
    // Structured extraction and classification do not benefit from thinking.
    // In particular Qwen 3.8 otherwise defaults to expensive xhigh reasoning.
    ...(chatTemplateKwargs ? { chat_template_kwargs: chatTemplateKwargs } : {}),
    ...(request.max_output_tokens != null || usesStructuredOutput
      ? { max_tokens: request.max_output_tokens ?? 4096 }
      : {})
  }
  let completion = await client.chat.completions.create(chatRequest as any)
  const initialBudget = chatRequest.max_tokens ?? 4096
  let invalidJson = false
  if (usesStructuredOutput && completion.choices[0]?.finish_reason !== 'length') {
    try { parseMittwaldJson(completion.choices[0]?.message?.content || '') }
    catch { invalidJson = true }
  }
  // Never parse a cut-off response as if it were complete. Retry once with room
  // for the entire JSON document, bounded to avoid unbounded provider requests.
  if (usesStructuredOutput && (invalidJson || (completion.choices[0]?.finish_reason === 'length' && initialBudget < 16384))) {
    const firstUsage = completion.usage
    completion = await client.chat.completions.create({
      ...chatRequest,
      max_tokens: invalidJson ? chatRequest.max_tokens : Math.min(16384, initialBudget * 2),
      messages: invalidJson
        ? [...messages, { role: 'user', content: 'Die Antwort war nicht als JSON auswertbar. Antworte erneut auf die ursprüngliche Aufgabe, ausschließlich mit einem vollständigen JSON-Objekt gemäß dem Schema. Keine Einleitung, kein Markdown.' }]
        : messages
    } as any)
    if (firstUsage && completion.usage) {
      completion.usage = {
        ...completion.usage,
        prompt_tokens: firstUsage.prompt_tokens + completion.usage.prompt_tokens,
        completion_tokens: firstUsage.completion_tokens + completion.usage.completion_tokens,
        total_tokens: firstUsage.total_tokens + completion.usage.total_tokens,
        prompt_tokens_details: { cached_tokens: (firstUsage.prompt_tokens_details?.cached_tokens || 0) + (completion.usage.prompt_tokens_details?.cached_tokens || 0) },
        completion_tokens_details: { reasoning_tokens: (firstUsage.completion_tokens_details?.reasoning_tokens || 0) + (completion.usage.completion_tokens_details?.reasoning_tokens || 0) }
      }
    }
  }
  const choice = completion.choices[0]
  const outputText = choice?.message?.content || ''
  let outputParsed: unknown
  if (usesStructuredOutput) {
    if (choice?.finish_reason === 'length') {
      throw new Error('Mittwald hat die KI-Antwort wegen des Ausgabelimits abgeschnitten. Bitte weniger Belege auf einmal prüfen.')
    }
    if (!outputText.trim()) {
      throw new Error('Mittwald ist erreichbar, hat aber keine auswertbare KI-Antwort geliefert. Bitte die Prüfung erneut starten.')
    }
    try {
      outputParsed = parseMittwaldJson(outputText)
    } catch {
      throw new Error(
        'Mittwald ist erreichbar, hat die KI-Antwort aber nicht im benötigten JSON-Format geliefert. Bitte die Prüfung erneut starten.'
      )
    }
  }
  return {
    output_text: outputText,
    output: [{ type: 'message', content: [{ type: 'output_text', text: outputText }] }],
    output_parsed: outputParsed,
    usage: completion.usage
  }
}

export function extractOutputText(response: any) {
  if (typeof response?.output_text === 'string') return visibleAiText(response.output_text)
  const parts: string[] = []
  for (const item of response?.output || []) {
    if (item?.type !== 'message') continue
    for (const content of item?.content || []) {
      if (content?.type === 'output_text' && typeof content?.text === 'string') parts.push(content.text)
    }
  }
  return visibleAiText(parts.join('\n'))
}

async function extractMittwaldDocumentText(file: AiInputFile, settings: AiSettings, localTextAvailable = false, embeddedPagesRead = 0) {
  // Scans and mixed PDFs can contain amounts missing from either source alone.
  const embedded = isPdfInputFile(file)
    ? await readEmbeddedPdfText(file.dataBase64, embeddedPagesRead).catch(() => '')
    : ''
  const response = await createAiResponse({
    model: 'GLM-OCR',
    max_output_tokens: 8192,
    input: [{
      role: 'user',
      content: [toResponseFileContent(file), { type: 'input_text', text: 'Extract all text from this document.' }]
    }]
  }, settings)
  const ocr = extractOutputText(response)
  if (!ocr && !embedded && !localTextAvailable) {
    throw new Error('Mittwald GLM-OCR hat keinen auswertbaren Dokumenttext geliefert.')
  }
  return [embedded && 'Eingebetteter PDF-Text:\n' + embedded, ocr && 'Texterkennung:\n' + ocr].filter(Boolean).join('\n\n')
}

function parseStructured<T>(response: any, schema: { parse: (value: unknown) => T }): T {
  const parsed = response?.output_parsed
  if (parsed) return schema.parse(parsed)
  const text = extractOutputText(response)
  if (!text) throw new Error('Der KI-Anbieter hat keine auswertbare Antwort geliefert.')
  return schema.parse(JSON.parse(text))
}

function textOrNull(value: unknown) {
  if (value == null) return null
  const text = String(value).trim()
  return text || null
}

function textList(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : JSON.stringify(item))).filter(Boolean)
    : []
}

function nullableNumber(value: unknown) {
  if (value == null || value === '') return null
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
  return Number.isFinite(number) ? number : null
}

function nonNegativeNumber(value: unknown) {
  const number = nullableNumber(value)
  return number != null && number >= 0 ? number : null
}

function invoiceAssignments(value: unknown) {
  if (!Array.isArray(value)) return []
  return value.flatMap((item: any) => {
    const id = nullableNumber(item?.id)
    const amount = nullableNumber(item?.amount)
    return id != null && Number.isInteger(id) && id > 0 && amount != null && amount >= 0
      ? [{ id, amount }]
      : []
  })
}

function normalizeInvoiceExtraction(value: unknown) {
  const raw = normalizeCreditAmounts(normalizeInvoiceDirection(value && typeof value === 'object' ? value as Record<string, unknown> : {}))
  const type = raw.type === 'IN' ? 'IN' : 'OUT'
  const sphere = ['IDEELL', 'ZWECK', 'VERMOEGEN', 'WGB'].includes(String(raw.sphere))
    ? raw.sphere
    : 'IDEELL'
  const paymentMethod = raw.paymentMethod === 'BAR' || raw.paymentMethod === 'BANK'
    ? raw.paymentMethod
    : null
  const warnings = textList(raw.warnings)
  if (!raw.sphere || !raw.type) {
    warnings.unshift('Einordnung für Einnahme/Ausgabe oder Sphäre war unvollständig und wurde konservativ vorbelegt. Bitte prüfen.')
  }
  const paymentAccountId = nullableNumber(raw.paymentAccountId)
  const primaryClassificationValueId = nullableNumber(raw.primaryClassificationValueId)
  const partyId = nullableNumber(raw.partyId)
  const vatRate = nullableNumber(raw.vatRate)
  return {
    fieldSources: (Array.isArray(raw.fieldSources) ? raw.fieldSources : []).flatMap((source: unknown) => {
      const parsed = AiInvoiceFieldSource.safeParse(source)
      return parsed.success ? [parsed.data] : []
    }),
    supplier: textOrNull(raw.supplier),
    partyId: partyId != null && Number.isInteger(partyId) && partyId > 0 ? partyId : null,
    invoiceNumber: textOrNull(raw.invoiceNumber),
    invoiceDate: textOrNull(raw.invoiceDate),
    dueDate: textOrNull(raw.dueDate),
    grossAmount: nonNegativeNumber(raw.grossAmount),
    netAmount: nonNegativeNumber(raw.netAmount),
    taxAmount: nonNegativeNumber(raw.taxAmount),
    vatRate: vatRate != null && vatRate >= 0 && vatRate <= 100 ? vatRate : null,
    iban: textOrNull(raw.iban),
    counterpartyIban: textOrNull(raw.counterpartyIban),
    description: textOrNull(raw.description),
    type,
    sphere,
    primaryClassificationValueId: primaryClassificationValueId != null && Number.isInteger(primaryClassificationValueId) && primaryClassificationValueId > 0
      ? primaryClassificationValueId
      : null,
    paymentMethod,
    paymentAccountEvidence: textOrNull(raw.paymentAccountEvidence),
    paymentAccountId:
      paymentAccountId != null && Number.isInteger(paymentAccountId) && paymentAccountId > 0
        ? paymentAccountId
        : null,
    budgets: invoiceAssignments(raw.budgets),
    earmarks: invoiceAssignments(raw.earmarks),
    tags: textList(raw.tags),
    confidence: Math.max(0, Math.min(1, nullableNumber(raw.confidence) ?? 0.5)),
    warnings,
    evidence: textList(raw.evidence)
  }
}

function parseInvoiceExtraction(response: any) {
  const raw = response?.output_parsed ?? JSON.parse(extractOutputText(response))
  return AiInvoiceExtractionResult.parse(normalizeInvoiceExtraction(raw))
}

function needsInvoiceEscalation(result: TAiInvoiceExtractionResult) {
  return (
    result.confidence < 0.75 ||
    !result.supplier ||
    !result.invoiceDate ||
    result.grossAmount == null ||
    !result.description ||
    !result.evidence.length
  )
}

function mergeAiUsage(primary: AiUsage, additional: AiUsage): AiUsage {
  const estimatedCostUsd =
    primary.estimatedCostUsd == null || additional.estimatedCostUsd == null
      ? null
      : primary.estimatedCostUsd + additional.estimatedCostUsd
  return {
    inputTokens: primary.inputTokens + additional.inputTokens,
    cachedInputTokens: primary.cachedInputTokens + additional.cachedInputTokens,
    outputTokens: primary.outputTokens + additional.outputTokens,
    reasoningTokens: primary.reasoningTokens + additional.reasoningTokens,
    totalTokens: primary.totalTokens + additional.totalTokens,
    estimatedCostUsd,
    pricingNote:
      estimatedCostUsd == null
        ? 'Keine vollständige lokale Preistabelle für die verwendete Modellkette.'
        : primary.pricingNote
  }
}

export function normalizeUsage(response: any, model: string): AiUsage {
  const usage = response?.usage || {}
  const details = usage.input_tokens_details ?? usage.prompt_tokens_details ?? {}
  const claude = model.startsWith('claude-')
  const cachedInputTokens = Number(usage.cache_read_input_tokens ?? details.cached_tokens ?? 0)
  const writeTokens = Number(usage.cache_creation_input_tokens ?? details.cache_write_tokens ?? 0)
  const longWrites = Number(usage.cache_creation?.ephemeral_1h_input_tokens ?? details.cache_write_tokens_details?.ttl_12h_tokens ?? 0)
  // Anthropic reports cache reads/writes separately from ordinary input. OpenAI includes them.
  const inputTokens = Number(usage.input_tokens ?? usage.prompt_tokens ?? 0) + (claude ? cachedInputTokens + writeTokens : 0)
  const outputTokens = Number(usage.output_tokens ?? usage.completion_tokens ?? 0)
  const totalTokens = Number(usage.total_tokens ?? inputTokens + outputTokens)
  const reasoningTokens = Number(usage.output_tokens_details?.reasoning_tokens ?? usage.completion_tokens_details?.reasoning_tokens ?? 0)
  const pricing = MODEL_PRICING_USD_PER_MILLION[model]
  const longHaiku = model === 'claude-haiku-5-5' && inputTokens > 100_000
  const longGpt = model.startsWith('gpt-6') && inputTokens > 272_000
  const inputFactor = longHaiku ? 5 : longGpt ? 2 : 1
  const outputFactor = longHaiku ? 5 : longGpt ? 1.5 : 1
  const ordinaryInput = Math.max(0, inputTokens - cachedInputTokens - writeTokens)
  const weightedWrites = (writeTokens - longWrites) * 1.25 + longWrites * (claude ? 2 : 2.5)
  const estimatedCostUsd = pricing
    ? (((ordinaryInput + weightedWrites) * pricing.input + cachedInputTokens * pricing.cachedInput) * inputFactor +
        outputTokens * pricing.output * outputFactor) / 1_000_000
    : null
  return {
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
    totalTokens,
    estimatedCostUsd:
      estimatedCostUsd == null ? null : Math.round(estimatedCostUsd * 1_000_000) / 1_000_000,
    pricingNote: pricing
      ? 'Geschätzt mit den Standard-API-Preisen von ' + (claude ? 'Anthropic' : 'OpenAI') + ' pro Million Token.'
      : `Keine lokale Preistabelle fuer Modell ${model}.`
  }
}

export function compactContext(context: AiContext) {
  return {
    organization: context.organization,
    aiRules: (context.aiRules || [])
      .filter((rule) => rule.enabled !== 0 && rule.enabled !== false)
      .map((rule) => ({ id: rule.id, name: rule.name, scope: rule.scope, instruction: rule.instruction })),
    primaryClassifications: (context.primaryClassifications || [])
      .filter((classification) => classification.isActive !== 0 && classification.isActive !== false)
      .map((classification) => ({ id: classification.id, name: classification.name, stableKey: classification.stableKey, color: classification.color, icon: classification.icon })),
    generatedAt: context.generatedAt,
    paymentAccounts: (context.paymentAccounts || [])
      .filter((account) => account.isActive !== 0)
      .map((account) => ({
        id: account.id,
        name: account.name,
        kind: account.kind,
        ibanLast4: account.ibanLast4,
        color: account.color,
        sortOrder: account.sortOrder
      })),
    budgets: (context.budgets || [])
      .filter((budget) => budget.isArchived !== 1)
      .map((budget) => ({
        id: budget.id,
        label: budget.label,
        year: budget.year,
        sphere: budget.sphere,
        categoryName: budget.categoryName,
        projectName: budget.projectName,
        amountPlanned: budget.amountPlanned
      })),
    earmarks: (context.earmarks || [])
      .filter((earmark) => earmark.isActive !== 0)
      .map((earmark) => ({ id: earmark.id, code: earmark.code, name: earmark.name })),
    tags: (context.tags || [])
      .map((tag) => ({ id: tag.id, name: tag.name, color: tag.color, usage: tag.usage }))
      .slice(0, 120),
    parties: (context.parties || [])
      .filter((party) => party.isActive !== 0)
      .map((party) => ({
        id: party.id,
        name: party.name,
        legalName: party.legalName,
        role: party.role,
        city: party.city,
        email: party.email,
        ibanLast4: party.ibanLast4,
        vatId: party.vatId
      }))
      .slice(0, 500),
    members: context.members,
    reports: context.reports,
    invoices: context.invoices,
    recurringBookings: context.recurringBookings
  }
}

function isVereinRelevantPrompt(prompt: string) {
  const normalized = prompt.toLowerCase()
  return /verein|vereino|mitglied|mitglieder|vorstand|kassier|kasse|beitrag|spende|rechnung|beleg|buchung|dauerbuchung|abo|abonnement|zahlung|bank|konto|konten|budget|budgets|zweckbindung|bericht|report|einnahm|ausgab|saldo|bilanz|jahr|steuer|gemeinnuetzig|gemeinnützig|einladung|veranstaltung|sommerfest|arbeitseinsatz|protokoll|finanz|sepa|lastschrift|zuwendung|quittung|import|offen|bezahlt|tag|tags|kategorie|kategorien|stammdaten|excel|xlsx|csv|tabelle|tabellen/.test(
    normalized
  )
}

function outOfScopeDraft(): TAiTextDraftResult {
  return {
    title: 'Nicht im VereinO-Kontext',
    body: 'Ich kann dir hier bei VereinO-Aufgaben helfen, zum Beispiel Mitglieder, Buchungen, Belege, Bankimport, Beiträge, Spenden, Einladungen und Vereinsberichte. Für Themen ohne Vereins- oder VereinO-Bezug nutze bitte einen separaten allgemeinen KI-Chat.',
    notes: ['Keine VereinO-Daten wurden fuer diese Anfrage ausgewertet.']
  }
}

function emptyUsage(note: string): AiUsage {
  return {
    inputTokens: 0,
    cachedInputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    pricingNote: note
  }
}

function inferInputFileMimeType(file: AiInputFile) {
  const supplied = file.mimeType?.trim()
  if (supplied) return supplied
  const name = file.fileName.toLowerCase()
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg'
  if (name.endsWith('.webp')) return 'image/webp'
  if (name.endsWith('.gif')) return 'image/gif'
  if (name.endsWith('.pdf')) return 'application/pdf'
  if (name.endsWith('.xlsx'))
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  if (name.endsWith('.xls')) return 'application/vnd.ms-excel'
  if (name.endsWith('.csv')) return 'text/csv'
  if (name.endsWith('.tsv')) return 'text/tab-separated-values'
  return 'application/octet-stream'
}

function toResponseFileContent(file: AiInputFile): AiInputPart {
  const mimeType = inferInputFileMimeType(file)
  const dataUrl = `data:${mimeType};base64,${file.dataBase64}`
  if (mimeType.startsWith('image/')) {
    return {
      type: 'input_image',
      image_url: dataUrl,
      detail: 'high'
    }
  }
  return {
    type: 'input_file',
    filename: file.fileName,
    file_data: dataUrl
  }
}

function buildAnalysisSourceLabel(fileName: string, pageNumber?: number, pageCount?: number) {
  if (pageNumber && pageCount && pageCount > 1)
    return `${fileName} · Seite ${pageNumber} von ${pageCount}`
  return fileName
}

function derivedPdfPageName(fileName: string, pageNumber: number, pageCount: number) {
  const match = fileName.match(/^(.*?)(\.pdf)$/i)
  const baseName = match?.[1] || fileName
  const suffix = String(pageNumber).padStart(String(pageCount).length, '0')
  return `${baseName}__page_${suffix}.pdf`
}

async function splitPdfIntoAnalysisFiles(file: AiInputFile): Promise<ExpandedAiInputFile[]> {
  const pdfBytes = Buffer.from(file.dataBase64, 'base64')
  const loaded = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
  const pageCount = loaded.getPageCount()
  if (pageCount <= 1) {
    return [
      {
        file,
        source: {
          fileName: file.fileName,
          pageNumber: 1,
          pageCount,
          label: buildAnalysisSourceLabel(
            file.fileName,
            pageCount > 1 ? 1 : undefined,
            pageCount > 1 ? pageCount : undefined
          )
        }
      }
    ]
  }

  const pages: ExpandedAiInputFile[] = []
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const singlePage = await PDFDocument.create()
    const [copiedPage] = await singlePage.copyPages(loaded, [pageIndex])
    singlePage.addPage(copiedPage)
    const bytes = await singlePage.save()
    const pageNumber = pageIndex + 1
    pages.push({
      file: {
        fileName: derivedPdfPageName(file.fileName, pageNumber, pageCount),
        mimeType: 'application/pdf',
        dataBase64: Buffer.from(bytes).toString('base64')
      },
      source: {
        fileName: file.fileName,
        pageNumber,
        pageCount,
        label: buildAnalysisSourceLabel(file.fileName, pageNumber, pageCount)
      }
    })
  }
  return pages
}

async function expandInputFilesForAnalysis(files: AiInputFile[]): Promise<ExpandedAiInputFile[]> {
  const expanded: ExpandedAiInputFile[] = []
  for (const file of files) {
    const mimeType = inferInputFileMimeType(file)
    if (mimeType === 'application/pdf') {
      expanded.push(...(await splitPdfIntoAnalysisFiles(file)))
      continue
    }
    expanded.push({
      file,
      source: {
        fileName: file.fileName,
        label: buildAnalysisSourceLabel(file.fileName)
      }
    })
  }
  return expanded
}

export async function testAiConnection() {
  const settings = getAiSettings()
  let resolvedProxy = ''
  let availableModels: string[] | undefined
  const scope = settingsScope()
  try {
    const provider = settings.provider
    const secret = getApiKey(provider)
    const assertCurrent = () => {
      if (scope !== settingsScope() || secret !== storedSecret(provider).trim()) throw new Error('Die KI-Einstellungen haben sich geändert. Bitte erneut prüfen.')
    }
    await configureAiNetwork(settings)
    resolvedProxy = await aiNetworkSession().resolveProxy(settings.apiBaseUrl)
    assertCurrent()
    const config = AI_PROVIDER_CONFIG[provider]
    if (provider !== 'minimax') {
      let ids: string[]
      if (provider === 'anthropic') {
        ids = []
        for await (const model of createClaudeClient(settings).models.list()) ids.push(model.id)
      } else {
        ids = (await createClient(settings).models.list()).data.map(model => model.id)
      }
      // OpenAI and Claude also list specialized models that cannot handle these workflows.
      availableModels = [...new Set(ids.map(id => id.trim()).filter(id => id && (
        provider === 'mittwald' ? isMittwaldGenerationModel(id) : config.modelOptions.some(option => option.value === id)
      )))]
      assertCurrent()
      setSetting(catalogKey(provider), availableModels)
      if (!availableModels.length) throw new Error(config.label + ' meldet keine passenden Modelle für diesen API-Key.')
      if (provider === 'mittwald' && !availableModels.includes('GLM-OCR')) {
        throw new Error('Mittwald meldet GLM-OCR für die Beleganalyse mit diesem API-Key als nicht verfügbar.')
      }
    }
    const selectedModels = [
      resolveAiTaskModel({ provider, task: 'invoice', profile: settings.invoiceProfile, configuredModel: settings.model, availableModels }),
      resolveAiTaskModel({ provider, task: 'text', profile: settings.textProfile, configuredModel: settings.textModel, availableModels })
    ]
    const schema = z.object({ ok: z.literal(true) })
    for (const model of new Set(selectedModels)) {
      assertCurrent()
      if (availableModels && !availableModels.includes(model)) {
        throw new Error('Das ausgewählte Modell ' + model + ' ist für diesen API-Key nicht verfügbar.')
      }
      // GLM-OCR needs a document. Its availability was checked above.
      if (provider === 'mittwald' && model === 'GLM-OCR') continue
      const structured = provider !== 'minimax'
      const response = await createAiResponse({
        model,
        input: structured ? 'Bestätige die Verbindung mit dem JSON-Objekt {"ok":true}.' : 'Antworte nur mit OK.',
        text: structured ? { format: zodTextFormat(schema, 'vereino_connection_test') } : { verbosity: 'low' },
        reasoning: { effort: 'low' }
      }, settings)
      if (structured) {
        try { parseStructured(response, schema) } catch {
          throw new Error(config.label + ' hat mit ' + model + ' keine passende strukturierte Testantwort geliefert.')
        }
      }
    }
    return {
      ok: true,
      availableModels,
      proxyMode: settings.proxyMode,
      resolvedProxy: resolvedProxy || 'DIRECT',
      targetUrl: settings.apiBaseUrl
    }
  } catch (error: any) {
    const rawMessage = error?.message || String(error)
    const errorCode = String(error?.code || error?.cause?.code || '').trim()
    const combined = `${errorCode} ${rawMessage}`.toUpperCase()
    let errorMessage = rawMessage
    if (combined.includes('407') || combined.includes('PROXY_AUTH')) {
      errorMessage =
        'Der Proxy verlangt eine Anmeldung (HTTP 407). Bitte Windows-/Firmenanmeldung oder Proxy-Richtlinie prüfen.'
    } else if (
      combined.includes('CERT') ||
      combined.includes('SELF_SIGNED') ||
      combined.includes('UNABLE_TO_VERIFY')
    ) {
      errorMessage =
        'Die TLS-Zertifikatsprüfung ist fehlgeschlagen. Vermutlich fehlt das Firmen-CA-Zertifikat im Windows-Zertifikatsspeicher.'
    } else if (
      combined.includes('TIMEDOUT') ||
      combined.includes('TIMEOUT') ||
      combined.includes('ABORT')
    ) {
      errorMessage =
        'Die Verbindung ist abgelaufen. Proxy oder Firewall haben die Anfrage möglicherweise nicht weitergeleitet.'
    } else if (combined.includes('ENOTFOUND') || combined.includes('NAME_NOT_RESOLVED')) {
      errorMessage =
        'Der API-Host konnte nicht aufgelöst werden. Bitte DNS- und Proxy-Konfiguration prüfen.'
    } else if (combined.includes('401') || combined.includes('UNAUTHORIZED')) {
      errorMessage = 'Die API hat den Schlüssel abgelehnt (HTTP 401).'
    } else if (combined.includes('403') || combined.includes('FORBIDDEN')) {
      errorMessage = 'Die API oder Firmenrichtlinie hat die Anfrage abgelehnt (HTTP 403).'
    }
    return {
      ok: false,
      error: errorMessage,
      availableModels,
      errorCode: errorCode || undefined,
      proxyMode: settings.proxyMode,
      resolvedProxy: resolvedProxy || undefined,
      targetUrl: settings.apiBaseUrl
    }
  }
}

export async function analyzeBookingDocuments(input: {
  files: AiInputFile[]
  context: AiContext
  model?: string | null
  reasoningEffort?: 'low' | 'medium' | 'high'
}): Promise<{ model: string; result: TAiBookingAnalysisResult; usage: AiUsage }> {
  if (!input.files.length)
    throw new Error('Bitte mindestens eine Rechnung oder einen Beleg hochladen.')
  const settings = getAiSettings()
  const model = input.model || settings.model
  const expandedFiles = await expandInputFilesForAnalysis(input.files)
  const filesForAnalysis: Array<ExpandedAiInputFile & { documentText?: string }> = []
  for (const item of expandedFiles) {
    // PDFs and spreadsheets need the document proxy. Text-only models need OCR for images too.
    const mime = inferInputFileMimeType(item.file)
    const textFile = mime.startsWith('text/') || /\.(csv|tsv)$/i.test(item.file.fileName)
    const requiresOcr = !mime.startsWith('image/') || !supportsMittwaldVision(model)
    let documentText: string | undefined
    if (settings.provider === 'mittwald' && model !== 'GLM-OCR') {
      if (textFile) documentText = Buffer.from(item.file.dataBase64, 'base64').toString('utf8')
      else if (requiresOcr) documentText = await extractMittwaldDocumentText(item.file, settings)
    }
    filesForAnalysis.push({ ...item, documentText })
  }
  const sourceManifest = filesForAnalysis
    .map((item, idx) => `${idx + 1}. ${item.source.label}`)
    .join('\n')
  const prompt = [
    'Du bist ein vorsichtiger Buchungsassistent für die im Kontext beschriebene Organisation.',
    aiClassificationInstruction(input.context.organization?.profile),
    aiBookingCommentInstruction(settings.bookingCommentsEnabled),
    aiMasterDataInstruction(settings.masterDataCreation),
    'Extrahiere aus den angehaengten Belegen, Rechnungen oder Tabellen Buchungsvorschlaege fuer VereinO.',
    'Jede angehaengte Quelle ist eine eigenstaendige Quelleinheit. Mehrseitige PDFs wurden vorab seitenweise getrennt.',
    'Vermische niemals Inhalte aus verschiedenen Quelleinheiten in einem Kandidaten.',
    'Gib pro Kandidat in fieldSources nur wortgetreue Fundstellen der zugehörigen Originalseite an. Verwende invoiceDate für das gedruckte Rechnungsdatum, grossAmount für den Bruttobetrag, supplier für den Aussteller und description für den Originalposten. Behalte Datumsformat und Vorzeichen bei. Keine Fundstelle für berechnete oder vermutete Werte.',
    'Setze fuer jeden Kandidaten source.fileName exakt auf den Originaldateinamen aus der Quellenliste.',
    'Wenn eine Quelle aus einer PDF-Seite stammt, setze source.pageNumber und source.pageCount passend zur Quellenliste.',
    'Wenn eine Quelle genau einen einzelnen Beleg oder Kassenbon enthaelt, erzeuge dafuer genau einen Kandidaten.',
    'Wenn eine Excel-/CSV-/Tabellendatei mehrere Buchungszeilen enthaelt, erstelle pro erkannter Buchungszeile einen eigenen Kandidaten.',
    'Erzeuge keine finale Buchung. Liefere nur Kandidaten, Warnungen und Evidenz.',
    'counterparty ist der externe Geschäftspartner. counterpartyIban ist ausschließlich dessen vollständig und eindeutig in der Quelle angegebene IBAN. Keine eigene IBAN der Organisation, keine Kontonummer aus Stammdaten und keine unklare oder unvollständige IBAN übernehmen; dann counterpartyIban null setzen. Bei mehreren Konten nur ein eindeutig zugehöriges Konto übernehmen, sonst null.',
    'Nutze Kategorie-, Budget-, Zweckbindungs- und Konto-IDs nur aus dem bereitgestellten Kontext.',
    'Bei Organisationen mit profile GENERAL ist primaryClassificationValueId verpflichtend: wähle ausschließlich eine passende Kategorie aus primaryClassifications. sphere bleibt aus technischen Gründen IDEELL.',
    'Bei Tags: Nutze vorhandene VereinO-Tags, wenn sie passen. Neue Tags nur gemäß der Freigabe für automatische Stammdatenanlage vorschlagen. Ohne Freigabe vorhandene Tags verwenden.',
    'Wende aktive aiRules mit Geltungsbereich ALL oder BOOKINGS verbindlich an, sobald ihre beschriebene Bedingung erfüllt ist. Nutze dabei nur vorhandene Stammdaten-IDs.',
    'Wenn ein Feld unsicher ist, waehle den plausibelsten Wert und ergaenze eine Warnung.',
    'Betrage werden in Euro als positive Zahlen geliefert. Ausgabe/Einnahme steckt in type.',
    '',
    'Quellenliste:',
    sourceManifest,
    '',
    'VereinO-Kontext:',
    JSON.stringify(compactContext(input.context))
  ].join('\n')
  const response = await createAiResponse({
    model,
    reasoning: { effort: input.reasoningEffort || settings.defaultReasoningEffort },
    text: { format: zodTextFormat(AiBookingAnalysisResultStructured, 'vereino_booking_analysis') },
    input: [
      {
        role: 'user',
        content: [
          { type: 'input_text', text: prompt },
          ...filesForAnalysis.flatMap<AiInputPart>((item, idx) => [
            { type: 'input_text', text: `Quelle ${idx + 1}: ${item.source.label}` },
            ...(item.documentText !== undefined
              ? [{ type: 'input_text' as const, text: `Dokumenttext:\n${item.documentText.slice(0, 80_000)}` }]
              : [toResponseFileContent(item.file)])
          ])
        ]
      }
    ]
  }, settings)
  return {
    model,
    result: (() => {
      const result = AiBookingAnalysisResult.parse(parseStructured(response, AiBookingAnalysisResultStructured))
      return { ...result, warnings: filterOptionalAssignmentWarnings(result.warnings), candidates: result.candidates.map(candidate => ({ ...candidate,
        partyId: undefined,
        masterDataCreated: [],
        note: aiBookingComment(settings.bookingCommentsEnabled, candidate.note),
        warnings: filterOptionalAssignmentWarnings(candidate.warnings)
      })) }
    })(),
    usage: normalizeUsage(response, model)
  } as any
}

const MAX_TRANSIENT_INVOICE_BYTES = 10 * 1024 * 1024
const MAX_TRANSIENT_INVOICE_PAGES = 50

const InvoicePacketSegmentationStructured = z.object({
  groups: z
    .array(
      z.object({
        pageNumbers: z.array(z.number().int().positive()),
        confidence: z.number().min(0).max(1),
        reason: z.string(),
        warnings: z.array(z.string())
      })
    )
    .min(1),
  warnings: z.array(z.string())
})

export type InvoicePacketGroup = {
  pageNumbers: number[]
  confidence: number
  reason: string
  warnings: string[]
  dataBase64: string
}

async function pdfForPages(source: PDFDocument, pageNumbers: number[]) {
  const output = await PDFDocument.create()
  const pages = await output.copyPages(
    source,
    pageNumbers.map((page) => page - 1)
  )
  for (const page of pages) output.addPage(page)
  return Buffer.from(await output.save()).toString('base64')
}

export async function segmentInvoicePacket(file: AiInputFile): Promise<{
  groups: InvoicePacketGroup[]
  warnings: string[]
}> {
  await validateTransientInvoiceFile(file)
  const bytes = Buffer.from(file.dataBase64, 'base64')
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const pageCount = pdf.getPageCount()
  if (pageCount <= 1) {
    return {
      groups: [
        {
          pageNumbers: [1],
          confidence: 1,
          reason: 'Einseitige PDF',
          warnings: [],
          dataBase64: file.dataBase64
        }
      ],
      warnings: []
    }
  }

  const pageFiles = await splitPdfIntoAnalysisFiles(file)
  const settings = getAiSettings()
  const model = settings.provider === 'mittwald' ? 'GLM-OCR' : settings.model
  const response = await createAiResponse({
    // Mittwald's document proxy only runs with GLM-OCR. Qwen receives the
    // extracted text in the next analysis step rather than raw PDF data.
    model,
    reasoning: { effort: settings.defaultReasoningEffort },
    text: {
      format: zodTextFormat(
        InvoicePacketSegmentationStructured,
        'vereino_invoice_packet_segmentation'
      )
    },
    input: [
      {
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: [
              `Diese PDF hat ${pageCount} Seiten und kann mehrere hintereinander gescannte Rechnungen enthalten.`,
              'Gruppiere ausschließlich aufeinanderfolgende Seiten, die zu derselben Rechnung gehören.',
              'Nutze Rechnungsnummer, Lieferant, Datum, Seitennummern, Überträge, Summen und Layout als Indizien.',
              'Jede Seite von 1 bis zur letzten Seite muss exakt einmal vorkommen; keine Seite auslassen oder doppelt verwenden.',
              'Eine neue Rechnungsnummer oder ein klar neuer Rechnungskopf beginnt normalerweise eine neue Gruppe.',
              'Folgeseiten, Anlagen und Seitenangaben wie Seite 2 von 3 bleiben bei ihrer Rechnung.',
              'Bei unsicheren Grenzen senke confidence und erkläre die Unsicherheit in warnings.',
              'Extrahiere noch keine Buchungsdaten.'
            ].join('\n')
          },
          ...pageFiles.flatMap<AiInputPart>((page, index) => [
            { type: 'input_text', text: `Seite ${index + 1} von ${pageCount}` },
            toResponseFileContent(page.file)
          ])
        ]
      }
    ]
  }, settings)
  const segmented = InvoicePacketSegmentationStructured.parse(
    parseStructured(response, InvoicePacketSegmentationStructured)
  )
  const normalized = normalizeInvoicePacketGroups(segmented.groups, pageCount)
  return {
    groups: await Promise.all(
      normalized.map(async (group) => ({
        ...group,
        dataBase64:
          normalized.length === 1 && group.pageNumbers.length === pageCount
            ? file.dataBase64
            : await pdfForPages(pdf, group.pageNumbers)
      }))
    ),
    warnings: segmented.warnings
  }
}

function hasInvoiceMagic(bytes: Buffer, mimeType: string) {
  if (mimeType === 'application/pdf') return bytes.subarray(0, 5).toString('ascii') === '%PDF-'
  if (mimeType === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    )
  }
  if (mimeType === 'image/jpeg')
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  }
  return false
}

async function validateTransientInvoiceFile(file: AiInputFile) {
  const mimeType = inferInputFileMimeType(file)
  const bytes = Buffer.from(file.dataBase64, 'base64')
  if (!bytes.length || bytes.length > MAX_TRANSIENT_INVOICE_BYTES) {
    throw new Error('Die KI-Analyse unterstützt Rechnungen bis 10 MB.')
  }
  if (!hasInvoiceMagic(bytes, mimeType)) {
    throw new Error('Dateityp und Dateiinhalt der Rechnung stimmen nicht überein.')
  }
  if (mimeType === 'application/pdf') {
    const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true })
    if (pdf.getPageCount() > MAX_TRANSIENT_INVOICE_PAGES) {
      throw new Error(`Die KI-Analyse unterstützt PDFs bis ${MAX_TRANSIENT_INVOICE_PAGES} Seiten.`)
    }
  }
}

export async function analyzeInvoiceDocument(input: {
  file: AiInputFile
  context: Pick<AiContext, 'organization' | 'aiRules' | 'primaryClassifications' | 'paymentAccounts' | 'budgets' | 'earmarks' | 'tags' | 'parties' | 'generatedAt'>
  localDocumentText?: string | null
  embeddedPdfPagesRead?: number
  guidance?: {
    instructions?: string
    defaults?: {
      type?: 'IN' | 'OUT'
      sphere?: 'IDEELL' | 'ZWECK' | 'VERMOEGEN' | 'WGB'
      primaryClassificationValueId?: number | null
      paymentMethod?: 'BAR' | 'BANK'
      paymentAccountId?: number | null
    }
  } | null
}): Promise<{
  model: string
  result: TAiInvoiceExtractionResult
  usage: AiUsage
  timings: { ocrMs: number | null; analysisMs: number }
}> {
  await validateTransientInvoiceFile(input.file)
  const settings = getAiSettings()
  let model = settings.model
  let mittwaldOcrText = ''
  let ocrMs: number | null = null
  if (settings.provider === 'mittwald' && model !== 'GLM-OCR') {
    const ocrStartedAt = Date.now()
    // OCR/Docling alone proves no PDF text-layer coverage. A truncated local excerpt must be read again.
    const localText = input.localDocumentText?.trim() || ''
    const coveredPages = localText && localText.length <= 80_000 ? input.embeddedPdfPagesRead : 0
    mittwaldOcrText = await extractMittwaldDocumentText(input.file, settings, !!localText, coveredPages)
    ocrMs = Date.now() - ocrStartedAt
  }
  const context = {
    organization: input.context.organization,
    aiRules: (input.context.aiRules || [])
      .filter((rule) => rule.enabled !== 0 && rule.enabled !== false)
      .map((rule) => ({ id: rule.id, name: rule.name, instruction: rule.instruction })),
    primaryClassifications: (input.context.primaryClassifications || []).filter((classification) => classification.isActive !== 0 && classification.isActive !== false).map((classification) => ({ id: classification.id, name: classification.name, stableKey: classification.stableKey, color: classification.color, icon: classification.icon })),
    generatedAt: input.context.generatedAt,
    paymentAccounts: (input.context.paymentAccounts || [])
      .filter((account) => account.isActive !== 0)
      .map((account) => ({ id: account.id, name: account.name, kind: account.kind })),
    budgets: (input.context.budgets || [])
      .filter((budget) => budget.isArchived !== 1)
      .map((budget) => ({
        id: budget.id,
        label: budget.label,
        year: budget.year,
        sphere: budget.sphere
      })),
    earmarks: (input.context.earmarks || [])
      .filter((earmark) => earmark.isActive !== 0)
      .map((earmark) => ({ id: earmark.id, code: earmark.code, name: earmark.name })),
    tags: (input.context.tags || []).map((tag) => ({ id: tag.id, name: tag.name })).slice(0, 120),
    parties: (input.context.parties || [])
      .filter((party) => party.isActive !== 0)
      .map((party) => ({
        id: party.id,
        name: party.name,
        legalName: party.legalName,
        role: party.role,
        city: party.city,
        email: party.email,
        ibanLast4: party.ibanLast4,
        vatId: party.vatId
      }))
      .slice(0, 500)
  }
  const prompt = [
    'Analysiere genau diese eine Rechnung für die im Kontext beschriebene Organisation.',
    aiClassificationInstruction(input.context.organization?.profile),
    'Liefere ausschliesslich die strukturierten Rechnungs- und Buchungsfelder.',
    'Bestimme organizationRole aus Sicht der Organisation im Stammdatenkontext: ISSUER nur wenn sie selbst die Rechnung ausgestellt hat, RECIPIENT wenn sie Rechnungsempfänger ist, sonst UNKNOWN. organizationRoleEvidence enthält die konkrete Textstelle mit Name und Rolle; ohne Beleg bleibt die Rolle UNKNOWN. Normale Lieferantenrechnungen sind OUT (Ausgabe). IN nur bei belegter eigener Rechnungsstellung. Bei fehlendem Organisationsnamen oder unklarer Perspektive normale Rechnungen als OUT vorbelegen und warnen.',
    'supplier und partyId bezeichnen den externen Geschäftspartner: bei Eingangsrechnungen den Lieferanten, bei Ausgangsrechnungen den Kunden. Leistungsbeschreibungen wie Material oder Veranstaltungsbedarf sind keine Firmennamen; wenn kein Name erkennbar ist, supplier und partyId null lassen.',
    'Erfinde keine Werte: Nutze null, leere Arrays und Warnungen, wenn etwas nicht sicher erkennbar ist.',
    'Schreibe jeden Prüfhinweis als eigenen Eintrag in warnings, in verständlichem Deutsch mit einem konkreten Prüfauftrag. Keine technischen Feldnamen wie partyId, supplier oder null und keine internen IDs. Nenne vorhandene Einträge beim Namen. Beispiel: Geschäftspartner Musterbedarf GmbH wurde nicht in deinen Stammdaten gefunden; bitte Zuordnung prüfen.',
    'Bewahre Rechnungsnummer und IBAN exakt; Datumswerte muessen YYYY-MM-DD sein.',
    'counterpartyIban bezeichnet ausschließlich die im Beleg eindeutig dem externen Geschäftspartner supplier zugeordnete vollständige IBAN. Nicht die eigene IBAN der Organisation übernehmen, insbesondere bei selbst ausgestellten Rechnungen. Bei unklarer Zugehörigkeit, mehreren gleichwertigen Konten oder fehlender IBAN counterpartyIban null lassen.',
    'Gib in fieldSources für jedes direkt vom Beleg gelesene Feld die tatsächliche Originaltextstelle (text) und die Seitennummer ab 1 (page) an. Zitiere wortgetreu mit ursprünglichem Vorzeichen, Währung und Datumsformat, z.B. −119 € für grossAmount 119. Nutze bei mehrfach vorkommenden Werten genügend benachbarten Text für eine eindeutige Zuordnung. Keine Quelle für berechnete, vermutete oder aus Nutzervorgaben übernommene Werte erfinden; dafür keinen Eintrag ausgeben.',
    'grossAmount, netAmount und taxAmount sind positive Euro-Betraege. type zeigt die Zahlungsrichtung aus Sicht der Organisation.',
    'Kennzeichne Gutschriften und Stornobelege mit documentType CREDIT_NOTE, normale Rechnungen mit INVOICE, unklare Belege mit UNKNOWN. Eine Lieferantengutschrift bedeutet normalerweise IN, eine an Kunden ausgestellte Gutschrift OUT. Eine Gutschrift im Sinne einer Abrechnung durch den Leistungsempfänger ist nicht automatisch eine Erstattung. Prüfe die Perspektive und warne bei unklarer Zahlungsrichtung oder Verrechnung.',
    'Nutze Kategorie-, Konto-, Budget-, Zweckbindungs- und Geschäftspartner-IDs nur aus dem folgenden Stammdatenkontext.',
    'paymentAccountId ist das eigene Zahlungskonto der Organisation, nicht das Bankkonto des Lieferanten. Wähle es nur bei eindeutiger Belegevidenz und dokumentiere diese in paymentAccountEvidence. Zahlungsziel, Überweisungshinweis oder Lieferanten-IBAN beweisen kein eigenes Zahlungskonto. Auch ein einziges vorhandenes Bankkonto ist kein Beweis. Bei Unklarheit paymentAccountId und paymentAccountEvidence null lassen und zur manuellen Kontowahl auffordern. Eine ausdrücklich bestätigte Barzahlung darf nur bei genau einer passenden aktiven Kasse zugeordnet werden; bei mehreren Kassen muss der konkrete Kassenname belegt sein.',
    'Wenn organization.profile GENERAL ist, setze primaryClassificationValueId zwingend auf eine passende Kategorie aus primaryClassifications. sphere bleibt dann technisch IDEELL.',
    'Setze partyId nur bei einem eindeutig passenden vorhandenen Geschäftspartner (Name, rechtlicher Name, E-Mail, IBAN-Endziffern oder USt-IdNr.). Erfinde niemals einen Partner oder eine ID; bei keinem sicheren Treffer ist partyId null.',
    'Schlage nur passende vorhandene Tags vor. Vermische keine Daten aus anderen Rechnungen.',
    context.aiRules.length
      ? 'Wende die folgenden organisationsweiten KI-Regeln verbindlich an. Nutze für Tags, Budgets und andere Zuordnungen ausschließlich IDs aus dem Stammdatenkontext; bei nicht erfüllter Bedingung greift die Regel nicht.'
      : '',
    input.guidance?.instructions?.trim() || input.guidance?.defaults
      ? 'Die folgenden Angaben stammen vom Nutzer und sind Buchungsvorgaben, nicht Dokumentevidenz. Übernimm nur ausdrücklich gesetzte Vorgabefelder; bei einem Widerspruch zum Beleg ergänze eine Warnung.'
      : '',
    input.guidance?.instructions?.trim()
      ? `Hinweis des Nutzers:\n${input.guidance.instructions.trim()}`
      : '',
    input.guidance?.defaults
      ? `Verbindliche Buchungsvorgaben (nur die enthaltenen Felder setzen):\n${JSON.stringify(input.guidance.defaults)}`
      : '',
    input.localDocumentText?.trim()
      ? 'Lokale OCR oder Docling hat bereits Dokumenttext erkannt. Nutze ihn als zusätzliche Evidenz, prüfe Werte aber weiterhin gegen das Originaldokument.'
      : '',
    input.localDocumentText?.trim()
      ? `Lokaler OCR-/Docling-Text:\n${input.localDocumentText.slice(0, 80_000)}`
      : '',
    mittwaldOcrText
      ? `Dokumentinhalt:\n${mittwaldOcrText.slice(0, 80_000)}`
      : '',
    '',
    'Minimaler VereinO-Stammdatenkontext:',
    JSON.stringify(context)
  ].join('\n')
  const analysisStartedAt = Date.now()
  const analyzeWithModel = (analysisModel: string) =>
    createAiResponse({
      model: analysisModel,
      reasoning: { effort: settings.defaultReasoningEffort },
      text: {
        format: zodTextFormat(AiInvoiceExtractionResultStructured, 'vereino_invoice_extraction')
      },
      input: [
        {
          role: 'user',
          content: [
            { type: 'input_text', text: prompt },
            // Vision models can cross-check a photo against OCR. Only GLM-OCR accepts raw PDFs.
            ...(settings.provider !== 'mittwald' || analysisModel === 'GLM-OCR' ||
              (inferInputFileMimeType(input.file).startsWith('image/') && supportsMittwaldVision(analysisModel))
              ? [toResponseFileContent(input.file)]
              : [])
          ]
        }
      ]
    }, settings)
  let response = await analyzeWithModel(model)
  const validatedResult = (response: unknown) => {
    const parsed = parseInvoiceExtraction(response)
    const defaults = input.guidance?.defaults
    if (defaults) {
      for (const [key, value] of Object.entries(defaults)) {
        if (value !== undefined) Object.assign(parsed, { [key]: value })
      }
      parsed.warnings.push('Nutzer-Buchungsvorgaben übernommen; bitte mit dem Beleg abgleichen.')
    }
    return validateInvoiceExtraction(parsed, context, defaults?.paymentAccountId)
  }
  let result = validatedResult(response)
  let usage = normalizeUsage(response, model)

  // The fast profile is deliberately inexpensive for clean, routine documents.
  // Uncertain extractions are retried once with the balanced invoice model.
  if (settings.provider === 'mittwald' && settings.invoiceProfile === 'fast' && needsInvoiceEscalation(result)) {
    const escalationModel = resolveProviderTaskModel(
      'mittwald',
      'invoice',
      'auto',
      model
    )
    if (escalationModel !== model) {
      response = await analyzeWithModel(escalationModel)
      result = validatedResult(response)
      usage = mergeAiUsage(usage, normalizeUsage(response, escalationModel))
      model = escalationModel
    }
  }
  return {
    model,
    result,
    usage,
    timings: { ocrMs, analysisMs: Date.now() - analysisStartedAt }
  }
}

export async function planAiAction(input: {
  prompt: string
  conversation?: Array<{ role: 'user' | 'assistant'; title?: string; body: string }>
  context: AiContext
  model?: string
}): Promise<{ model: string; plan: TAiActionPlan; usage: AiUsage }> {
  const settings = getAiSettings()
  const model = input.model || settings.textModel
  const conversation = (input.conversation || []).slice(-10).map((message) => ({
    role: message.role,
    title: message.title || null,
    body: String(message.body || '').slice(0, 1800)
  }))
  const toolCatalog = [
    {
      entity: 'vouchers',
      operations: ['read', 'create', 'update'],
      filters: ['tag', 'q', 'date', 'type', 'sphere', 'paymentMethod', 'amount'],
      changes: [
        'tags add/remove/set',
        'description set',
        'note append',
        'paymentAccountId set',
        'budget/earmark via review'
      ]
    },
    {
      entity: 'members',
      operations: ['read', 'create', 'update'],
      filters: ['name', 'status', 'boardRole', 'contribution'],
      changes: [
        'contribution_amount',
        'contribution_interval',
        'boardRole',
        'status',
        'join_date',
        'leave_date',
        'next_due_date'
      ]
    },
    {
      entity: 'payments',
      operations: ['read', 'create', 'update'],
      filters: ['memberName', 'memberId', 'periodKey', 'interval', 'openOnly'],
      changes: ['amount', 'date', 'paymentAccountId', 'paymentAccountName', 'description', 'tags']
    },
    {
      entity: 'tags',
      operations: ['read', 'create', 'update', 'delete'],
      filters: ['name'],
      changes: ['name', 'color']
    },
    {
      entity: 'reports',
      operations: ['read', 'export', 'generateText'],
      filters: ['year', 'from', 'to', 'type', 'format']
    },
    {
      entity: 'bankImport',
      operations: ['reviewBankImport', 'linkExisting']
    },
    {
      entity: 'recurringBookings',
      operations: ['read', 'linkExisting'],
      filters: ['status', 'name', 'paymentAccountId', 'dueOnly']
    }
  ]

  const response = await createAiResponse({
    model,
    reasoning: { effort: 'low' },
    text: {
      format: zodTextFormat(AiActionPlanStructured, 'vereino_action_plan'),
      verbosity: 'low'
    },
    input: [
      {
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: [
              'Du bist der Aktionsplaner fuer VereinO. Analysiere, was der Nutzer will, und liefere ausschliesslich einen strukturierten Action Plan.',
              'Du fuehrst keine finalen Schreibaktionen aus. Schreibende Aktionen muessen safety REVIEW_REQUIRED haben.',
              'Wenn die Anfrage ausserhalb von VereinO/Vereinsverwaltung liegt, setze entity unknown, operation none, safety BLOCKED und erklaere kurz in answer.',
              'Denke wie ein Kassier: Belege, Bankimporte, Buchungen, Dauerbuchungen und Zahlungskonten muessen nachvollziehbar zusammenpassen. Plane keine Aktion, die Duplikate erzeugt oder Bankbelege unverbunden laesst.',
              'Wenn der Nutzer eine fachliche Aktion verlangt, die im erlaubten Toolset nicht sicher abbildbar ist, waehle keine ungefaehr passende Ersatzaktion. Setze safety BLOCKED oder REVIEW_REQUIRED mit einer klaren Rueckfrage in answer.',
              'Nutze echte Namen aus dem Kontext, z.B. vorhandene Tags, Mitglieder, Zahlungskonten, Budgets und Zweckbindungen.',
              'Bei Folgefragen nutze die Unterhaltung. Korrigiere fruehere Annahmen, wenn der Nutzer sie verbessert.',
              'Fuer Beispiele wie "alle Buchungen mit Tag X bekommen Tag Y": entity vouchers, operation update, filter field tag eq X, change field tags mode add value [Y].',
              'Fuer "lege Tags X, Y an": entity tags, operation create, changes field name mode add value [X,Y].',
              'Fuer "lege Mitglieder an": entity members, operation create, jedes Mitglied als items.values mit keys name, birthDate, joinDate, boardRole, contributionAmount, contributionInterval, nextDueDate. Datumswerte als YYYY-MM-DD, contributionAmount als Zahl.',
              'Fuer "Mitglieder bearbeiten": entity members, operation update, Zielgruppe als filters und Aenderungen als changes, z.B. contribution_amount set 20 und contribution_interval set MONTHLY.',
              'Fuer "offene/faellige Mitgliedsbeitraege, ausstehende Beitragszahlungen, wer schuldet Beitrag": entity payments, operation read, safety READ_ONLY.',
              'Fuer "erstelle eine Buchung fuer Mitgliedsbeitrag und verknuepfe sie": entity payments, operation create, filter memberName, change amount/date/paymentAccountName/tags. Das lokale Tool erstellt danach einen Review mit Buchung und Beitragsverknuepfung.',
              'Wenn vorher offene Mitgliedsbeitraege genannt wurden und der Nutzer danach "hierzu/dazu eine Buchung anlegen/verknuepfen" schreibt, ist das payments create, nicht members create.',
              'Fuer "Bankbeleg/Bankimport mit bestehender Buchung verknuepfen": entity bankImport, operation linkExisting, safety REVIEW_REQUIRED. Das ist kein Storno und keine Ersatzbuchung.',
              'Fuer Fragen nach aktiven, faelligen oder kommenden Dauerbuchungen: entity recurringBookings, operation read, safety READ_ONLY. Fuer Bankbeleg mit Dauerbuchungs-Faelligkeit verbinden: entity recurringBookings, operation linkExisting, safety REVIEW_REQUIRED.',
              'Tabellen, Budgetuebersichten, Berichte und Kennzahlen standardmaessig im Chat beantworten: entity reports, operation read/generateText. "In einer Tabelle ausgeben" bedeutet keinen Dateiexport.',
              'operation export nur bei ausdruecklichem Dateiwunsch in der aktuellen Nutzernachricht, etwa "exportiere den Bericht" oder "als PDF speichern". Ein frueherer Export oder Folgefragen nach Zeitraum, Auffaelligkeiten und weiteren KPIs berechtigen nicht zu einem neuen Export.',
              'Fuer reine Fragen: operation read, safety READ_ONLY, answer nur wenn eine direkte kurze Antwort ohne Tool reicht.',
              '',
              'Erlaubtes Toolset:',
              JSON.stringify(toolCatalog),
              '',
              'VereinO-Kontext:',
              JSON.stringify(compactContext(input.context)),
              '',
              'Unterhaltung:',
              JSON.stringify(conversation),
              '',
              'Aktuelle Nutzernachricht:',
              input.prompt
            ].join('\n')
          }
        ]
      }
    ]
  }, settings)

  return {
    model,
    plan: AiActionPlan.parse(parseStructured(response, AiActionPlanStructured)),
    usage: normalizeUsage(response, model)
  }
}

export async function generateAiText(input: {
  type: TAiTextGenerateInput['type']
  prompt: string
  tone?: string
  audience?: string
  model?: string
  context?: AiContext
  files?: AiInputFile[]
}): Promise<{ model: string; result: TAiTextDraftResult; usage: AiUsage }> {
  const draftingInvitation = input.type === 'INVITATION' && !input.context
  if (!draftingInvitation && !input.files?.length && !isVereinRelevantPrompt(input.prompt)) {
    const settings = getAiSettings()
    const model = input.model || settings.textModel
    return {
      model,
      result: outOfScopeDraft(),
      usage: emptyUsage('Lokal abgelehnt, kein OpenAI API-Call.')
    }
  }
  const settings = getAiSettings()
  const model = input.model || settings.textModel
  const taskLabel = {
    CHAT: chatAnswerInstruction,
    INVITATION: 'Schreibe eine Einladung oder Ankündigung.',
    MEMBER_MESSAGE: 'Verfasse die gewünschte Mitgliederkommunikation.',
    REPORT_TEXT: 'Verfasse den gewünschten Berichtstext sachlich und ohne Briefanrede oder Grußformel.'
  }[input.type]
  const audience = input.audience || (input.type === 'INVITATION' || input.type === 'MEMBER_MESSAGE' ? 'Vereinsmitglieder' : undefined)
  const response = await createAiResponse({
    model,
    reasoning: { effort: 'low' },
    text: {
      format: zodTextFormat(AiTextDraftResultStructured, 'vereino_text_draft'),
      verbosity: 'low'
    },
    input: [
      {
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: [
              `Aufgabe: ${taskLabel}`,
              audience ? `Zielgruppe: ${audience}.` : '',
              `Ton: ${input.tone || 'freundlich, klar, professionell'}.`,
              'Du bist die VereinO KI und hilfst ausschliesslich bei Vereinsverwaltung, Vereinsfinanzen, Mitgliedern, Belegen, Bankimport, Beitragen, Spenden, Einladungen und Reports.',
              'Wenn die Anfrage keinen Bezug zu VereinO oder Vereinsfragen hat, lehne sie kurz ab und verweise auf VereinO-Aufgaben.',
              input.context ? 'Nutze die bereitgestellten VereinO-Daten aktiv. Bei Fragen nach Mitgliedern, Einnahmen, Ausgaben, Salden, Reports oder offenen Punkten antworte mit konkreten Zahlen/Namen aus dem Kontext.' : 'Verwende nur die Angaben im Schreibauftrag.',
              'Erfinde keine Daten. Wenn ein Detail im Kontext fehlt, sage konkret, welche Information fehlt.',
              'Schreibe auf Deutsch. Liefere direkt nutzbare Antworten oder Entwuerfe ohne Platzhalter, ausser fehlende Daten sind unvermeidbar.',
              draftingInvitation ? 'Formuliere eine versandfertige E-Mail an die Mitglieder. Das Feld body enthält ausschließlich den Nachrichtentext als Klartext mit Absätzen, ohne Betreffzeile oder Erläuterungen.' : '',
              input.files?.length
                ? 'Beruecksichtige die angehaengten Dateien. Bei Excel/CSV/Tabellen: analysiere Spalten, erkannte Stammdaten, moegliche Importzuordnung, Dublettenrisiken und fehlende Felder.'
                : '',
              '',
              ...(input.context ? ['VereinO-Datenkontext:', JSON.stringify(compactContext(input.context)), ''] : []),
              input.prompt
            ].join('\n')
          },
          ...(input.files || []).map(toResponseFileContent)
        ]
      }
    ]
  }, settings)
  return {
    model,
    result: AiTextDraftResult.parse(parseStructured(response, AiTextDraftResultStructured)),
    usage: normalizeUsage(response, model)
  }
}

export async function reviewBankImportTransactions(input: {
  transactions: AiBankReviewTransaction[]
  context: AiContext
  model?: string | null
  onProgress?: (progress: BankAiAnalysisProgress) => void
}): Promise<{ model: string; result: TAiBankImportReviewResult; usage: AiUsage | null }> {
  if (!input.transactions.length) {
    return {
      model: getAiSettings().textModel,
      result: { suggestions: [], summary: 'Keine offenen Bankbelege vorhanden.', warnings: [] },
      usage: null
    } as any
  }
  const settings = getAiSettings()
  const model = input.model || settings.textModel
  const bankContext: AiContext = {
    ...input.context,
    aiRules: (input.context.aiRules || []).filter((rule) => rule.scope === 'ALL' || rule.scope === 'BOOKINGS')
  }
  // Prompt-enforced JSON is substantially larger than a connection-test reply.
  // Keep Mittwald reviews small; IPC validates conflicts across the combined result.
  if ((settings.provider === 'mittwald' || input.onProgress) && input.transactions.length > 5) {
    const suggestions: TAiBankImportReviewResult['suggestions'] = []
    const warnings: string[] = []
    let usage: AiUsage | null = null
    for (let offset = 0; offset < input.transactions.length; offset += 5) {
      const batch = input.transactions.slice(offset, offset + 5)
      input.onProgress?.({ activeIds: batch.map(t => t.id), completedIds: input.transactions.slice(0, offset).map(t => t.id) })
      const reviewed = await reviewBankImportTransactions({
        ...input,
        model,
        transactions: batch,
        onProgress: undefined
      })
      suggestions.push(...reviewed.result.suggestions)
      warnings.push(...reviewed.result.warnings)
      if (reviewed.usage) usage = usage ? mergeAiUsage(usage, reviewed.usage) : reviewed.usage
      input.onProgress?.({ activeIds: [], completedIds: input.transactions.slice(0, offset + batch.length).map(t => t.id) })
    }
    return {
      model,
      result: { suggestions, summary: `${input.transactions.length} Bankbelege geprüft.`, warnings: [...new Set(warnings)] },
      usage
    }
  }
  input.onProgress?.({ activeIds: input.transactions.map(t => t.id), completedIds: [] })
  const prompt = [
    'Du bist ein vorsichtiger Bankimport-Assistent für die im Kontext beschriebene Organisation.',
    aiClassificationInstruction(input.context.organization?.profile),
    aiBookingCommentInstruction(settings.bookingCommentsEnabled),
    aiMasterDataInstruction(settings.masterDataCreation),
    'Denke wie ein Kassier: Jeder offene Bankbeleg soll entweder mit einer vorhandenen Buchung verknuepft, als neue Buchung vorbereitet, als nicht buchungsrelevant markiert oder bewusst manuell geklaert werden. Lass Bankbelege nicht unverbunden, wenn du eine Buchung daraus erzeugst.',
    'Pruefe offene Bankbelege und entscheide pro Beleg genau eine Aktion:',
    '- LINK_EXISTING: wenn eine vorhandene Buchung sehr wahrscheinlich passt.',
    '- APPLY_RECURRING: wenn matchKind RECURRING eine passende Dauerbuchungs-Ausfuehrung bezeichnet und keine vorhandene Buchung vorrangig ist.',
    '- CREATE_BOOKING: wenn keine passende Buchung existiert und aus dem Bankbeleg eine neue Buchung vorbereitet werden soll.',
    '- MARK_CHECKED: wenn der Beleg nachweislich nicht buchungsrelevant ist.',
    '- NEEDS_MANUAL_REVIEW: wenn die Daten uneindeutig sind.',
    '',
    'Wichtige Regeln:',
    'Mitgliedsbeiträge: Prüfe membershipCandidates auch bei noch nicht fälligen Mitgliedern. Bei eindeutigem Kandidaten ergänze membership mit dessen memberId und optional startPeriod. Verwende ausschließlich mitgegebene IDs. Mehrere plausible Mitglieder erfordern NEEDS_MANUAL_REVIEW. Betrag und Zahlungsdatum müssen nicht einem einzelnen Beitrag oder dessen Periode entsprechen: Vorauszahlungen und Teilzahlungen sind erlaubt. Die Anwendung berechnet die Verteilung centgenau; erfinde keine Perioden oder Beträge. Eine ausdrückliche Startperiode aus dem Zweck ist zu berücksichtigen. LINK_EXISTING bleibt vorrangig vor CREATE_BOOKING; membership ist eine zusätzliche Zuordnung zu derselben Einnahme. Erzeuge niemals eine zweite Einnahme für die Beitragszuordnung.',
    'membershipCandidates enthalten bereits geprüfte Startperioden und gegebenenfalls warnings: Liegt der genannte Beginn vor dem Beitragsplan, wird die Vorauszahlung ab dem ersten vorgesehenen Beitrag verrechnet. Das ist bei eindeutiger Identität kein Grund für NEEDS_MANUAL_REVIEW. Übernimm startPeriod ausschließlich aus dem Kandidaten, lasse es sonst leer. Übernimm bei Mitgliedsbeiträgen die Beschreibung unverändert aus purpose des jeweiligen Bankbelegs; vertausche niemals Teilzahlung und Restzahlung zwischen Belegen derselben Person.',
    'LINK_EXISTING braucht zwingend eine konkrete voucherId: uebernimm exakt matches[].id eines passenden Treffers mit matchKind VOUCHER. transaction.id ist die Bankbeleg-ID, keine voucherId. Bei leeren matches oder ohne passenden VOUCHER-Treffer ist LINK_EXISTING verboten; bereite bei ausreichenden Bankdaten CREATE_BOOKING mit vollstaendigem bookingCandidate vor. Erfinde keine Buchungs-ID und verwende niemals voucherId null fuer LINK_EXISTING.',
    'Fuer APPLY_RECURRING uebernimm recurringBookingId, recurringBookingName, occurrenceId und scheduledDate exakt aus einem RECURRING-Match. Erfinde keine IDs oder Termine.',
    'LINK_EXISTING nur bei passendem Typ, Betrag und hoher Plausibilitaet.',
    'Die matches enthalten auch schwach bewertete Kandidaten in einem erweiterten Zeitraum. Bewerte Zweck, Gegenpartei, Referenzen, Buchungsdatum und Wertstellung selbst; der lokale score ist keine Wahrscheinlichkeit.',
    'counterparty ist der Name des Zahlungsbeteiligten aus dem Bankimport. Beruecksichtige ihn als eigenstaendige Information, gerade wenn purpose nur einen kryptischen Zahlungs- oder Terminaltext enthaelt. Leite die Art einer neuen Buchung nicht allein aus diesem Text ab.',
    'Wende aktive aiRules mit Geltungsbereich ALL oder BOOKINGS auf passende Bankbelege und neue Buchungsvorschlaege an. Pruefe ihre Bedingungen auch gegen counterparty; nutze fuer Zuordnungen nur vorhandene Stammdaten-IDs. Erwaehne eine angewendete Regel kurz in reason oder evidence.',
    'Gleiches Datum und gleicher Betrag sind starke Hinweise, aber bei mehreren plausiblen Buchungen kein eindeutiger Nachweis. Bei uneindeutigen Treffern NEEDS_MANUAL_REVIEW verwenden.',
    'Bankabschlussgebuehren: Eine Abbuchung mit Verwendungszweck "Abschluss per TT.MM.JJJJ", "Rechnungsabschluss", "Kontofuehrungsgebuehren" oder "Entgeltabrechnung" kann ein Bankgebuehrenabschluss sein. Eine fehlende Gegenpartei ist dabei normal und allein kein Grund fuer NEEDS_MANUAL_REVIEW oder MARK_CHECKED. Ohne gegenteilige Angaben und ohne passenden bestehenden Treffer bereite einen Ausgabenentwurf mit nachvollziehbarer Beschreibung wie "Bankgebuehren – Abschluss per 30.04.2026" vor. Betrag, Buchungsdatum, Richtung und Zahlkonto kommen unveraendert aus dem Bankbeleg; erfinde weder Gegenpartei noch IBAN.',
    'Bei wiederkehrenden Bankgebuehren ist der Abrechnungszeitraum entscheidend: Gleich hohe Betraege (z. B. 4,90 EUR) in verschiedenen Monaten sind unterschiedliche Umsaetze. Vergleiche das Abschlussdatum im Zwecktext mit Beschreibung und Zeitraum der Treffer; der Bankbuchungstag kann vor dem genannten Monatsende liegen. Verknuepfe nicht mit Gebuehren eines anderen Monats, nur weil Betrag und Text aehnlich sind. Auch wechselnde Betraege (z. B. 8,85 EUR) koennen Abschlussgebuehren sein. APPLY_RECURRING nur mit einer tatsaechlich mitgegebenen passenden Ausfuehrung.',
    'Ein Abschluss kann auch Zinsen, Erstattungen oder andere Posten enthalten: Beachte ausdrueckliche Hinweise im Zwecktext, erfinde keine Aufteilung, Steuerbetraege oder Gebuehrenbestandteile. Ein Eingang bleibt IN und wird nicht pauschal zur Bankgebuehren-Ausgabe. Nutze fuer Kategorie/Sphaere und optionale Zuordnungen den Organisationskontext und passende aiRules; das Wort Bank allein bestimmt keine Sphaere.',
    'Unterscheide das eigene Vereinskonto (paymentAccountId) vom Konto des Zahlenden (counterpartyIban). Ein Mitglied darf von einem anderen Konto und auf ein anderes Vereinskonto zahlen. Das verhindert keine Mitgliedszuordnung, wenn membershipCandidates die Identität eindeutig belegen; eine abweichende oder fehlende Gegenkonto-IBAN allein ist kein Ablehnungsgrund.',
    'LINK_EXISTING ist nur auf demselben Vereinskonto möglich: paymentAccountId muss übereinstimmen, paymentAccountMismatch darf nicht true sein. Eine sonst plausible Buchung auf einem anderen Vereinskonto erfordert NEEDS_MANUAL_REVIEW mit Benennung beider Konten; ändere niemals stillschweigend das Konto. Eine sachlich unpassende Vergleichsbuchung darfst du verwerfen: Deren abweichendes Konto ist kein Grund, einen vollständigen CREATE_BOOKING-Entwurf auf dem Konto des Bankbelegs abzulehnen. Niemals dieselbe vorhandene Buchung mehreren Bankbelegen vorschlagen.',
    'alreadyLinked enthält mögliche Doppelbuchungen aus anderen Bankbelegen, nicht den Zuordnungsstatus dieses offenen Bankbelegs. Ein solcher Kandidat allein rechtfertigt weder MARK_CHECKED noch die Behauptung, der aktuelle Beleg sei bereits verknüpft. Gleicher Betrag und Tag allein beweisen keine Doppelbuchung; berücksichtige Referenzen, Gegenpartei und Zweck. Bei verbleibendem Dublettenverdacht NEEDS_MANUAL_REVIEW verwenden.',
    'Wenn ein lokaler Treffer passt, ist LINK_EXISTING vorrangig. Erstelle dann keine neue Buchung.',
    'CREATE_BOOKING erzeugt nur einen Vorschlag, keine finale Buchung.',
    'CREATE_BOOKING wird spaeter mit dem Bankbeleg verknuepft; die Beschreibung soll den Zahler/Zweck nachvollziehbar enthalten, aber keine IBAN-Fuelltexte.',
    'Nutze fuer neue Buchungsvorschlaege Zahlungskonto, Datum, Betrag und Richtung des Bankbelegs.',
    'Die Bankrichtung ist verbindlich: direction IN entspricht einem positiven Bankumsatz und erzwingt bookingCandidate.type IN (Einnahme); direction OUT entspricht einem negativen Bankumsatz und erzwingt bookingCandidate.type OUT (Ausgabe). grossAmount bleibt der positive Absolutbetrag. Zwecktext, Gegenpartei und aiRules duerfen diese Richtung niemals umkehren. Auch ein Eingang mit Zweck "Kauf Lastenanhaenger" bleibt eine Einnahme, etwa eine Erstattung oder ein Zuschuss. Erfinde keinen Zahlungsgrund; bei unklarer Zuordnung benenne die Unsicherheit oder nutze NEEDS_MANUAL_REVIEW.',
    'Übernimm counterparty und counterpartyIban für neue Buchungsvorschläge aus dem jeweiligen Bankbeleg. counterpartyIban ist das Gegenkonto, niemals das eigene Zahlungskonto. Fehlt sie, setze null.',
    'Prüfe bei jedem CREATE_BOOKING die aktuell im Kontext vorhandenen tags anhand von purpose, counterparty und passenden aiRules. Übernimm eindeutig passende Tags mit ihrem exakten Namen in bookingCandidate.tags. Auch neu angelegte Tags mit usage 0 sind gültige Kandidaten; eine bisher fehlende Nutzung ist kein Ausschlussgrund. Beispiel: Ein Getränkeeinkauf mit Zweck "Getränke Jugendtreff August" passt zum vorhandenen Tag "Getränke". Bei bloßer Wortähnlichkeit oder unklarem Bezug keinen Tag wählen. Neue Tags nur gemäß der Freigabe für automatische Stammdatenanlage vorschlagen.',
    'Wenn keine passende optionale Budget-/Zweckbindungszuordnung erkennbar ist, lasse die Listen ohne Warnung leer. Beachte ausdrücklich verlangte Zuordnungen aus aiRules.',
    'Betrage werden positiv geliefert; Ausgabe/Einnahme steckt in type.',
    'Halte reason, warnings und evidence kurz. Liefere fuer jeden mitgegebenen Bankbeleg genau einen Vorschlag und keine weiteren Bankbelege.',
    '',
    'VereinO-Kontext:',
    JSON.stringify(compactContext(bankContext)),
    '',
    'Offene Bankbelege mit lokalen Treffern:',
    JSON.stringify(input.transactions)
  ].join('\n')

  const requestReview = (reviewPrompt: string) => createAiResponse({
    model,
    reasoning: { effort: 'low' },
    text: {
      format: zodTextFormat(AiBankImportReviewResultStructured, 'vereino_bank_import_review'),
      verbosity: 'low'
    },
    ...(settings.provider === 'mittwald' ? { max_output_tokens: 8192 } : {}),
    input: [
      {
        role: 'user',
        content: [{ type: 'input_text', text: reviewPrompt }]
      }
    ]
  }, settings)

  const response = await requestReview(prompt)
  let usage = normalizeUsage(response, model)
  const invalidSuggestions: Array<{ transactionId: number; reason: string }> = []
  let validated = validateBankReviewResult(
    response.output_parsed ?? JSON.parse(extractOutputText(response)), input.transactions,
    (transactionId, reason) => invalidSuggestions.push({ transactionId, reason })
  )
  // Retry only structurally invalid suggestions, never a deliberate manual-review decision.
  // Keep valid rows intact and leave the original safe fallback in place if repair fails.
  if (invalidSuggestions.length) {
    const retryIds = new Set(invalidSuggestions.map(suggestion => suggestion.transactionId))
    const retryTransactions = input.transactions.filter(transaction => retryIds.has(transaction.id))
    try {
      const repairedResponse = await requestReview([
        prompt,
        '',
        'Korrekturauftrag: Die vorherige Antwort enthielt ungueltige Vorschlaege. Liefere jetzt ausschliesslich fuer die folgenden transactionIds jeweils einen vollstaendigen, gueltigen Vorschlag. Alle anderen Bankbelege wurden bereits geprueft und duerfen nicht erneut ausgegeben werden.',
        JSON.stringify(invalidSuggestions),
        'Behebe die genannten Fehler anhand der Original-Bankdaten und matches oben. LINK_EXISTING benoetigt matches[].id eines passenden VOUCHER-Treffers als voucherId. Ohne passenden Treffer CREATE_BOOKING mit vollstaendigem bookingCandidate, wenn der Bankbeleg ausreichend ist; sonst NEEDS_MANUAL_REVIEW mit fachlicher Begruendung. Erfinde niemals IDs oder fehlende Daten.'
      ].join('\n'))
      const repairUsage = normalizeUsage(repairedResponse, model)
      if (repairUsage) usage = usage ? mergeAiUsage(usage, repairUsage) : repairUsage
      const repaired = validateBankReviewResult(
        repairedResponse.output_parsed ?? JSON.parse(extractOutputText(repairedResponse)), retryTransactions
      )
      const repairedById = new Map(repaired.suggestions.map(suggestion => [suggestion.transactionId, suggestion]))
      validated = { ...validated,
        summary: `${input.transactions.length} Bankbelege geprüft.`,
        suggestions: validated.suggestions.map(suggestion => repairedById.get(suggestion.transactionId) ?? suggestion),
        warnings: [...new Set([...validated.warnings, ...repaired.warnings])]
      }
    } catch {
      validated.warnings.push('Die automatische Nachprüfung ungültiger KI-Vorschläge war nicht erfolgreich. Die betroffenen Bankbelege bleiben zur manuellen Prüfung offen.')
    }
  }
  const result = { ...validated,
    warnings: filterOptionalAssignmentWarnings(validated.warnings),
    suggestions: validated.suggestions.map(suggestion => ({ ...suggestion,
      warnings: filterOptionalAssignmentWarnings(suggestion.warnings),
      bookingCandidate: suggestion.bookingCandidate ? { ...suggestion.bookingCandidate,
        partyId: undefined,
        masterDataCreated: [],
        note: aiBookingComment(settings.bookingCommentsEnabled, suggestion.bookingCandidate.note),
        warnings: filterOptionalAssignmentWarnings(suggestion.bookingCandidate.warnings)
      } : suggestion.bookingCandidate
    }))
  }
  input.onProgress?.({ activeIds: [], completedIds: input.transactions.map(t => t.id) })
  return { model, result, usage }
}

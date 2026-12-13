import type { ReportAnswer } from '../../../../shared/aiReporting'
import type { DonationReceiptDraft } from '../../../../shared/donationReceiptDraft'
import type { AiAttachmentPreview } from './aiAttachments'

const AI_CHAT_STORAGE_KEY = 'vereino.ai.chat.v2'

// Keep each organization's conversation for this window session only.
// A fresh app start must not restore the previous chat or agent session.

export type AiMessage = {
  id: string
  role: 'user' | 'assistant'
  title?: string
  body: string
  displayBody?: string
  isStreaming?: boolean
  meta?: string
  attachments?: AiAttachmentPreview[]
  jobId?: number
  reviewable?: boolean
  filePath?: string
  filePaths?: string[]
  reports?: ReportAnswer[]
  reportQuestion?: string
  donationReceipt?: DonationReceiptDraft
  bookingDraft?: {
    agentDraftId?: string
    title?: string
    qa: Record<string, unknown>
    files?: unknown[]
    status?: 'OPEN' | 'SAVED'
    voucherId?: number | null
    voucherNo?: string | null
  }
}

export function uniqueExportPaths(paths: string[]): string[] {
  const seen = new Set<string>()
  return paths.filter(path => {
    const key = /^(?:[a-z]:[\\/]|\\\\|\/\/)/i.test(path) ? path.replace(/\\/g, '/').toLowerCase() : path
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Older sessions stored each exported file as a message following the agent answer. */
export function restoreExportMessages(messages: AiMessage[]): AiMessage[] {
  const restored: AiMessage[] = []
  for (const message of messages) {
    const answer = restored.at(-1)
    if (message.role === 'assistant' && message.meta === 'Agent-Export' && message.filePath &&
        answer?.role === 'assistant' && (answer.reports?.length || answer.meta?.includes('Tool-Aufruf') || answer.meta === 'Agent-Export')) {
      restored[restored.length - 1] = {
        ...answer, filePaths: uniqueExportPaths([...(answer.filePaths || []), ...(answer.filePath ? [answer.filePath] : []), message.filePath])
      }
    } else {
      restored.push(message)
    }
  }
  return restored
}

function storageKey(organizationId: string) {
  return `${AI_CHAT_STORAGE_KEY}.${encodeURIComponent(organizationId)}`
}

export function readAiChatSnapshot<T extends object>(organizationId?: string | null): Partial<T> {
  if (typeof window === 'undefined' || !organizationId) return {}
  try {
    const raw = window.sessionStorage.getItem(storageKey(organizationId))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export function writeAiChatSnapshot<T extends { messages?: AiMessage[] }>(
  snapshot: T,
  organizationId?: string | null
) {
  if (typeof window === 'undefined' || !organizationId) return
  try {
    const messages = (snapshot.messages || []).map(({ displayBody, isStreaming, attachments, ...message }) => ({
      ...message,
      attachments: attachments?.map(({ key, name, badge }) => ({ key, name, badge }))
    }))
    window.sessionStorage.setItem(storageKey(organizationId), JSON.stringify({ ...snapshot, messages }))
  } catch {
    // Der Chat bleibt auch ohne verfügbaren Sitzungsspeicher nutzbar.
  }
}

export function clearAiChatSnapshot(organizationId?: string | null) {
  if (typeof window === 'undefined' || !organizationId) return
  try {
    window.sessionStorage.removeItem(storageKey(organizationId))
  } catch {
    // Das Leeren ist eine Komfortfunktion und darf den Chat nicht blockieren.
  }
}

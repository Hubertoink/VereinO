import type { BankAiReviewProgress } from '../../../shared/bankAiReviewProgress'
import type {
  TAiActionPlanInput,
  TAiActionPlanOutput,
  TAiAgentAutoRuleUpsertInput,
  TAiAgentAutoRulesListInput,
  TAiAgentAutoRulesListOutput,
  TAiAgentMemoryListInput,
  TAiAgentMemoryListOutput,
  TAiAgentMemoryUpsertInput,
  TAiAgentRunInput,
  TAiAgentRunOutput,
  TAiKnowledgeRuleDeleteInput,
  TAiKnowledgeRuleDeleteOutput,
  TAiKnowledgeRulesListInput,
  TAiKnowledgeRulesListOutput,
  TAiKnowledgeRuleUpsertInput,
  TAiJobIdInput,
  TAiJobsApproveCandidateInput,
  TAiJobsApproveCandidateOutput,
  TAiJobsCreateInput,
  TAiJobsCreateOutput,
  TAiJobsDeleteOutput,
  TAiJobsGetOutput,
  TAiJobsListInput,
  TAiJobsListOutput,
  TAiJobsProcessOutput,
  TAiJobsRejectInput,
  TAiJobsUpdateCandidateInput,
  TAiInvoiceExtractInput,
  TAiInvoiceExtractOutput,
  TAiInvoiceDuplicateCheckInput,
  TAiInvoiceDuplicateCheckOutput,
  TAiInvoiceBatchApproveInput,
  TAiInvoiceBatchGetOutput,
  TAiInvoiceBatchImportInput,
  TAiInvoiceBatchListOutput,
  TAiMcpConfigureInput,
  TAiMcpConfigureOutput,
  TAiMcpStatusOutput,
  TAiBankImportReviewInput,
  TAiBankImportReviewOutput,
  TAiSettingsGetOutput,
  TAiSettingsSetInput,
  TAiSettingsSetOutput,
  TAiSettingsTestOutput,
  TAiTextGenerateInput,
  TAiTextGenerateOutput
} from '../../../electron/main/ipc/schemas'

export interface AiApi {
  ai: {
    onActivityChanged: (callback: (running: boolean) => void) => () => void
    settings: {
      get: (provider?: TAiSettingsGetOutput['provider']) => Promise<TAiSettingsGetOutput>
      set: (payload: TAiSettingsSetInput) => Promise<TAiSettingsSetOutput>
      testConnection: () => Promise<TAiSettingsTestOutput>
    }
    invoice: {
      extract: (payload: TAiInvoiceExtractInput) => Promise<TAiInvoiceExtractOutput>
      checkDuplicate: (payload: TAiInvoiceDuplicateCheckInput) => Promise<TAiInvoiceDuplicateCheckOutput>
    }
    rules: {
      list: (payload?: TAiKnowledgeRulesListInput) => Promise<TAiKnowledgeRulesListOutput>
      upsert: (
        payload: TAiKnowledgeRuleUpsertInput
      ) => Promise<TAiKnowledgeRulesListOutput['rows'][number]>
      delete: (payload: TAiKnowledgeRuleDeleteInput) => Promise<TAiKnowledgeRuleDeleteOutput>
    }
    invoiceBatch: {
      list: () => Promise<TAiInvoiceBatchListOutput>
      get: (payload: { id: number }) => Promise<TAiInvoiceBatchGetOutput>
      import: (payload: TAiInvoiceBatchImportInput) => Promise<{
        ok: boolean
        imported: string[]
        reused: string[]
        duplicates: Array<{ fileName: string; voucherNo?: string | null }>
      }>
      retry: (payload: { id: number }) => Promise<{ ok: boolean }>
      approve: (payload: TAiInvoiceBatchApproveInput) => Promise<{ ok: boolean }>
      discard: (payload: { id: number }) => Promise<{ ok: boolean }>
      openFolder: () => Promise<{ ok: boolean; error?: string }>
      onChanged: (callback: (change?: { duplicatesAdded?: Array<{ fileName: string; voucherNo?: string | null }>; packetSplit?: { fileName: string; invoiceCount: number; uncertainCount: number; duplicateCount: number } }) => void) => () => void
    }
    jobs: {
      create: (payload: TAiJobsCreateInput) => Promise<TAiJobsCreateOutput>
      list: (payload?: TAiJobsListInput) => Promise<TAiJobsListOutput>
      get: (payload: TAiJobIdInput) => Promise<TAiJobsGetOutput>
      process: (payload: TAiJobIdInput) => Promise<TAiJobsProcessOutput>
      updateCandidate: (payload: TAiJobsUpdateCandidateInput) => Promise<TAiJobsGetOutput>
      approveCandidate: (
        payload: TAiJobsApproveCandidateInput
      ) => Promise<TAiJobsApproveCandidateOutput>
      reject: (payload: TAiJobsRejectInput) => Promise<TAiJobsGetOutput>
      delete: (payload: TAiJobIdInput) => Promise<TAiJobsDeleteOutput>
    }
    text: {
      generate: (payload: TAiTextGenerateInput) => Promise<TAiTextGenerateOutput>
    }
    actions: {
      plan: (payload: TAiActionPlanInput) => Promise<TAiActionPlanOutput>
    }
    mcp: {
      status: () => Promise<TAiMcpStatusOutput>
      configure: (payload: TAiMcpConfigureInput) => Promise<TAiMcpConfigureOutput>
    }
    agent: {
      run: (payload: TAiAgentRunInput) => Promise<TAiAgentRunOutput>
      memory: {
        list: (payload?: TAiAgentMemoryListInput) => Promise<TAiAgentMemoryListOutput>
        upsert: (
          payload: TAiAgentMemoryUpsertInput
        ) => Promise<TAiAgentMemoryListOutput['rows'][number]>
      }
      autoRules: {
        list: (payload?: TAiAgentAutoRulesListInput) => Promise<TAiAgentAutoRulesListOutput>
        upsert: (
          payload: TAiAgentAutoRuleUpsertInput
        ) => Promise<TAiAgentAutoRulesListOutput['rows'][number]>
      }
    }
    bankImports: {
      onReviewProgress: (callback: (progress: BankAiReviewProgress) => void) => () => void
      reviewOpen: (payload?: TAiBankImportReviewInput) => Promise<TAiBankImportReviewOutput>
    }
  }
}

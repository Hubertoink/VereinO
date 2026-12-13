import { z } from 'zod'
import { MemberFiltersSchema } from '../../../shared/memberGroups'
import { ImportMasterRowSchema } from '../../../shared/importMasterData'

// Public IPC-schema facade. Domain modules are re-exported here so existing
// renderer, preload and main-process imports stay stable during the migration.
import {
  FileDataFields,
  hasFileData,
  hasImportFileData,
  ImportFileFields,
  PaymentAccountKind,
  PaymentMethod,
  Sphere,
  UploadFileInput,
  VoucherAmountMode,
  VoucherBudgetAssignment,
  VoucherEarmarkAssignment,
  VoucherType
} from './schemas/primitives'

export {
  BinaryBytes,
  FileDataFields,
  hasFileData,
  hasImportFileData,
  ImportFileFields,
  PaymentAccountKind,
  PaymentMethod,
  Sphere,
  UploadFileInput,
  VoucherAmountMode,
  VoucherBudgetAssignment,
  VoucherEarmarkAssignment,
  VoucherType
} from './schemas/primitives'

export const VoucherCreateInput = z
  .object({
    date: z.string(),
    type: VoucherType,
    sphere: Sphere,
    primaryClassificationValueId: z.number().int().positive().optional(),
    description: z.string().optional(),
    note: z.string().nullable().optional(),
    counterparty: z.string().nullable().optional(),
    partyId: z.number().int().positive().nullable().optional(),
    // allow either net or gross entry
    netAmount: z.number().optional(),
    grossAmount: z.number().optional(),
    vatRate: z.number(),
    paymentMethod: PaymentMethod.optional(),
    paymentAccountId: z.number().nullable().optional(),
    // Transfer direction (only when type === 'TRANSFER')
    transferFrom: PaymentMethod.optional(),
    transferTo: PaymentMethod.optional(),
    transferFromAccountId: z.number().nullable().optional(),
    transferToAccountId: z.number().nullable().optional(),
    categoryId: z.number().optional(),
    projectId: z.number().optional(),
    earmarkId: z.number().optional(),
    earmarkAmount: z.number().nullable().optional(),
    budgetId: z.number().optional(),
    budgetAmount: z.number().nullable().optional(),
    // Optional: multiple budget/earmark assignments
    budgets: z.array(VoucherBudgetAssignment).optional(),
    earmarks: z.array(VoucherEarmarkAssignment).optional(),
    files: z.array(UploadFileInput).optional(),
    tags: z.array(z.string()).optional(),
    bankTransactionId: z.number().int().positive().optional(),
    acknowledgedBankVoucherIds: z.array(z.number().int().positive()).optional()
  })
  .refine((v) => v.netAmount != null || v.grossAmount != null, {
    message: 'Either netAmount or grossAmount must be provided'
  })

export const VoucherCreateOutput = z.object({
  id: z.number(),
  voucherNo: z.string(),
  grossAmount: z.number(),
  warnings: z.array(z.string()).optional()
})

export const VoucherReverseInput = z.object({
  originalId: z.number(),
  reason: z.string().optional()
})

export const VoucherReverseOutput = z.object({
  id: z.number(),
  voucherNo: z.string()
})

export type TVoucherCreateInput = z.infer<typeof VoucherCreateInput>
export type TVoucherCreateOutput = z.infer<typeof VoucherCreateOutput>
export type TVoucherReverseInput = z.infer<typeof VoucherReverseInput>
export type TVoucherReverseOutput = z.infer<typeof VoucherReverseOutput>

export * from './schemas/reports'

// Journal/listing
export const VouchersListInput = z
  .object({
    limit: z.number().min(1).max(100).default(20),
    offset: z.number().min(0).default(0).optional(),
    hasFiles: z.boolean().optional(),
    sort: z.enum(['ASC', 'DESC']).optional(),
    // New sortable columns for Buchungen
    sortBy: z
      .enum(['date', 'type', 'description', 'gross', 'net', 'attachments', 'budget', 'earmark', 'payment', 'sphere'])
      .optional(),
    paymentMethod: PaymentMethod.optional(),
    paymentAccountId: z.number().nullable().optional(),
    sphere: Sphere.optional(),
    primaryClassificationValueId: z.number().int().positive().optional(),
    type: VoucherType.optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    earmarkId: z.number().optional(),
    budgetId: z.number().optional(),
    voucherIds: z.array(z.number().int().positive()).min(1).max(2).optional(),
    q: z.string().optional(),
    tag: z.string().optional()
  })
  .optional()
export const VouchersListOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      voucherNo: z.string(),
      date: z.string(),
      type: VoucherType,
      sphere: Sphere,
      primaryClassificationValueId: z.number().nullable().optional(),
      primaryClassificationName: z.string().nullable().optional(),
      primaryClassificationColor: z.string().nullable().optional(),
      primaryClassificationIcon: z.string().nullable().optional(),
      isCashCheck: z.boolean().optional(),
      isAdvancePlaceholder: z.boolean().optional(),
      paymentMethod: PaymentMethod.nullable().optional(),
      transferFrom: PaymentMethod.nullable().optional(),
      transferTo: PaymentMethod.nullable().optional(),
      paymentAccountId: z.number().nullable().optional(),
      paymentAccountName: z.string().nullable().optional(),
      paymentAccountKind: PaymentAccountKind.nullable().optional(),
      paymentAccountColor: z.string().nullable().optional(),
      transferFromAccountId: z.number().nullable().optional(),
      transferFromAccountName: z.string().nullable().optional(),
      transferFromAccountKind: PaymentAccountKind.nullable().optional(),
      transferFromAccountColor: z.string().nullable().optional(),
      transferToAccountId: z.number().nullable().optional(),
      transferToAccountName: z.string().nullable().optional(),
      transferToAccountKind: PaymentAccountKind.nullable().optional(),
      transferToAccountColor: z.string().nullable().optional(),
      description: z.string().nullable().optional(),
      note: z.string().nullable().optional(),
      counterparty: z.string().nullable().optional(),
      partyId: z.number().int().positive().nullable().optional(),
      netAmount: z.number(),
      vatRate: z.number(),
      vatAmount: z.number(),
      grossAmount: z.number(),
      amountMode: VoucherAmountMode.optional(),
      originalId: z.number().nullable().optional(),
      originalVoucherNo: z.string().nullable().optional(),
      reversedById: z.number().nullable().optional(),
      reversedByVoucherNo: z.string().nullable().optional(),
      fileCount: z.number().optional(),
      earmarkId: z.number().nullable().optional(),
      earmarkAmount: z.number().nullable().optional(),
      earmarkCode: z.string().nullable().optional(),
      budgetId: z.number().nullable().optional(),
      budgetAmount: z.number().nullable().optional(),
      budgetLabel: z.string().nullable().optional(),
      budgetColor: z.string().nullable().optional(),
      tags: z.array(z.string()).optional(),
      // Multiple assignments
      budgets: z
        .array(
          z.object({
            id: z.number(),
            budgetId: z.number(),
            amount: z.number(),
            label: z.string().optional(),
            color: z.string().nullable().optional()
          })
        )
        .optional(),
      earmarksAssigned: z
        .array(
          z.object({
            id: z.number(),
            earmarkId: z.number(),
            amount: z.number(),
            code: z.string().optional(),
            name: z.string().optional(),
            color: z.string().nullable().optional()
          })
        )
        .optional()
    })
  ),
  total: z.number()
})
export type TVouchersListInput = z.infer<typeof VouchersListInput>
export type TVouchersListOutput = z.infer<typeof VouchersListOutput>
export * from './schemas/invoices'

// Recent vouchers (simple list)
export const VouchersRecentInput = z
  .object({ limit: z.number().min(1).max(50).default(10) })
  .optional()
export const VouchersRecentOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      voucherNo: z.string(),
      date: z.string(),
      type: VoucherType,
      sphere: Sphere,
      paymentMethod: PaymentMethod.nullable().optional(),
      transferFrom: PaymentMethod.nullable().optional(),
      transferTo: PaymentMethod.nullable().optional(),
      description: z.string().nullable().optional(),
      counterparty: z.string().nullable().optional(),
      partyId: z.number().int().positive().nullable().optional(),
      netAmount: z.number(),
      vatRate: z.number(),
      vatAmount: z.number(),
      grossAmount: z.number(),
      originalId: z.number().nullable().optional(),
      originalVoucherNo: z.string().nullable().optional(),
      reversedById: z.number().nullable().optional(),
      reversedByVoucherNo: z.string().nullable().optional(),
      fileCount: z.number().optional(),
      earmarkId: z.number().nullable().optional(),
      earmarkCode: z.string().nullable().optional(),
      budgetId: z.number().nullable().optional(),
      budgetLabel: z.string().nullable().optional(),
      budgetColor: z.string().nullable().optional(),
      tags: z.array(z.string()).optional(),
      amountMode: VoucherAmountMode.optional()
    })
  )
})
export type TVouchersRecentInput = z.infer<typeof VouchersRecentInput>
export type TVouchersRecentOutput = z.infer<typeof VouchersRecentOutput>

// Update/Delete
export const VoucherUpdateInput = z.object({
  id: z.number(),
  date: z.string().optional(),
  type: VoucherType.optional(),
  sphere: Sphere.optional(),
  primaryClassificationValueId: z.number().int().positive().optional(),
  description: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  counterparty: z.string().nullable().optional(),
  partyId: z.number().int().positive().nullable().optional(),
  paymentMethod: PaymentMethod.nullable().optional(),
  transferFrom: PaymentMethod.nullable().optional(),
  transferTo: PaymentMethod.nullable().optional(),
  paymentAccountId: z.number().nullable().optional(),
  transferFromAccountId: z.number().nullable().optional(),
  transferToAccountId: z.number().nullable().optional(),
  earmarkId: z.number().nullable().optional(),
  earmarkAmount: z.number().nullable().optional(),
  budgetId: z.number().nullable().optional(),
  budgetAmount: z.number().nullable().optional(),
  // New: multiple budget/earmark assignments
  budgets: z.array(VoucherBudgetAssignment).optional(),
  earmarks: z.array(VoucherEarmarkAssignment).optional(),
  // amounts (optional): provide either netAmount (+ optional vatRate) OR grossAmount
  netAmount: z.number().optional(),
  vatRate: z.number().optional(),
  grossAmount: z.number().optional(),
  amountMode: VoucherAmountMode.optional(),
  tags: z.array(z.string()).optional()
})
export const VoucherUpdateOutput = z.object({
  id: z.number(),
  warnings: z.array(z.string()).optional()
})
export const VoucherMetaUpdateInput = z.object({
  id: z.number(),
  note: z.string().nullable().optional(),
  earmarkId: z.number().nullable().optional(),
  earmarkAmount: z.number().nullable().optional(),
  budgetId: z.number().nullable().optional(),
  budgetAmount: z.number().nullable().optional(),
  budgets: z.array(z.object({ budgetId: z.number(), amount: z.number() })).optional(),
  earmarks: z.array(z.object({ earmarkId: z.number(), amount: z.number() })).optional(),
  tags: z.array(z.string()).optional()
})
export type TVoucherMetaUpdateInput = z.infer<typeof VoucherMetaUpdateInput>
export const VoucherDeleteInput = z.object({ id: z.number() })
export const VoucherDeleteOutput = z.object({ id: z.number() })

export type TVoucherUpdateInput = z.infer<typeof VoucherUpdateInput>
export type TVoucherUpdateOutput = z.infer<typeof VoucherUpdateOutput>
export type TVoucherDeleteInput = z.infer<typeof VoucherDeleteInput>
export type TVoucherDeleteOutput = z.infer<typeof VoucherDeleteOutput>

const OpeningAllocations = z.array(z.object({
  kind: z.enum(['budget', 'earmark']), id: z.number().int().positive(), amountCents: z.number().int().positive().safe()
})).optional()
const PaymentAccountShape = z.object({
  id: z.number(),
  name: z.string(),
  kind: PaymentAccountKind,
  iban: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  sortOrder: z.number(),
  isActive: z.number(),
  openingDate: z.string().nullable(),
  openingCents: z.number().int().nullable(),
  openingAllocations: OpeningAllocations,
  bookingCount: z.number().int().nonnegative()
})
export const PaymentAccountsListInput = z.object({ activeOnly: z.boolean().optional() }).optional()
export const PaymentAccountsListOutput = z.object({ rows: z.array(PaymentAccountShape) })
const AccountOpeningValue = z.object({ date: z.string(), amountCents: z.number().int().safe(), allocations: OpeningAllocations }).nullable()
export const OpeningVoucherInput = z.object({ accountId: z.number().int().positive(), voucherNo: z.string().trim().min(1) })
export type TOpeningVoucherInput = z.infer<typeof OpeningVoucherInput>
export const AccountOpeningChanges = z.array(z.object({ accountId: z.number().int().positive(), opening: AccountOpeningValue, previous: AccountOpeningValue }))
export type TAccountOpeningChanges = z.infer<typeof AccountOpeningChanges>
export const SetupAccountsInput = z.object({
  create: z.array(z.object({ name: z.string().trim().min(1), kind: PaymentAccountKind, opening: AccountOpeningValue })),
  activation: z.array(z.object({ accountId: z.number().int().positive(), active: z.boolean() })),
  openings: AccountOpeningChanges
})
export type TSetupAccountsInput = z.infer<typeof SetupAccountsInput>
export const PaymentAccountUpsertInput = z.object({
  opening: AccountOpeningValue.optional(),
  previousOpening: AccountOpeningValue.optional(),
  openingVoucherNo: z.string().trim().min(1).optional(),
  id: z.number().optional(),
  name: z.string(),
  kind: PaymentAccountKind,
  iban: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  sortOrder: z.number().optional(),
  isActive: z.boolean().optional()
})
export const PaymentAccountUpsertOutput = z.object({ id: z.number() })
export const PaymentAccountDeleteInput = z.object({ id: z.number() })
export const PaymentAccountDeleteOutput = z.object({ id: z.number() })
export type TPaymentAccountsListInput = z.infer<typeof PaymentAccountsListInput>
export type TPaymentAccountsListOutput = z.infer<typeof PaymentAccountsListOutput>
export type TPaymentAccountUpsertInput = z.infer<typeof PaymentAccountUpsertInput>
export type TPaymentAccountUpsertOutput = z.infer<typeof PaymentAccountUpsertOutput>
export type TPaymentAccountDeleteInput = z.infer<typeof PaymentAccountDeleteInput>
export type TPaymentAccountDeleteOutput = z.infer<typeof PaymentAccountDeleteOutput>

export const PartyRole = z.enum(['SUPPLIER', 'CUSTOMER', 'BOTH', 'OTHER'])
export const PartyShape = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  legalName: z.string().nullable().optional(),
  role: PartyRole,
  contactName: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  street: z.string().nullable().optional(),
  postalCode: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  country: z.string(),
  iban: z.string().nullable().optional(),
  bic: z.string().nullable().optional(),
  taxNumber: z.string().nullable().optional(),
  vatId: z.string().nullable().optional(),
  paymentTermDays: z.number().int().nonnegative().nullable().optional(),
  note: z.string().nullable().optional(),
  isActive: z.number().int(),
  createdAt: z.string().optional(),
  updatedAt: z.string().nullable().optional(),
  voucherCount: z.number().int().nonnegative().default(0),
  invoiceCount: z.number().int().nonnegative().default(0),
  submissionCount: z.number().int().nonnegative().default(0),
  lastUsedAt: z.string().nullable().optional()
})
export const PartiesListInput = z.object({
  q: z.string().optional(),
  activeOnly: z.boolean().optional(),
  role: PartyRole.optional(),
  limit: z.number().int().positive().max(500).optional()
}).optional()
export const PartiesListOutput = z.object({ rows: z.array(PartyShape) })
export const PartyGetInput = z.object({ id: z.number().int().positive() })
export const PartyGetOutput = PartyShape
export const PartyUpsertInput = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(200),
  legalName: z.string().max(250).nullable().optional(),
  role: PartyRole.default('BOTH'),
  contactName: z.string().max(200).nullable().optional(),
  email: z.string().max(254).nullable().optional(),
  phone: z.string().max(80).nullable().optional(),
  street: z.string().max(250).nullable().optional(),
  postalCode: z.string().max(30).nullable().optional(),
  city: z.string().max(120).nullable().optional(),
  country: z.string().max(80).nullable().optional(),
  iban: z.string().max(50).nullable().optional(),
  bic: z.string().max(20).nullable().optional(),
  taxNumber: z.string().max(80).nullable().optional(),
  vatId: z.string().max(40).nullable().optional(),
  paymentTermDays: z.number().int().min(0).max(3650).nullable().optional(),
  note: z.string().max(4000).nullable().optional(),
  isActive: z.boolean().optional()
})
export const PartyUpsertOutput = z.object({ id: z.number().int().positive() })
export const PartyArchiveInput = z.object({
  id: z.number().int().positive(),
  isActive: z.boolean()
})
export const PartyArchiveOutput = z.object({
  id: z.number().int().positive(),
  isActive: z.number().int()
})
export type TPartyRole = z.infer<typeof PartyRole>
export type TParty = z.infer<typeof PartyShape>
export type TPartiesListInput = z.infer<typeof PartiesListInput>
export type TPartiesListOutput = z.infer<typeof PartiesListOutput>
export type TPartyGetInput = z.infer<typeof PartyGetInput>
export type TPartyGetOutput = z.infer<typeof PartyGetOutput>
export type TPartyUpsertInput = z.infer<typeof PartyUpsertInput>
export type TPartyUpsertOutput = z.infer<typeof PartyUpsertOutput>
export type TPartyArchiveInput = z.infer<typeof PartyArchiveInput>
export type TPartyArchiveOutput = z.infer<typeof PartyArchiveOutput>

// Batch assign earmark to vouchers
export const VouchersBatchAssignEarmarkInput = z.object({
  earmarkId: z.number(),
  paymentMethod: PaymentMethod.optional(),
  paymentAccountId: z.number().nullable().optional(),
  sphere: Sphere.optional(),
  primaryClassificationValueId: z.number().int().positive().optional(),
  type: VoucherType.optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  q: z.string().optional(),
  tag: z.string().optional(),
  filterEarmarkId: z.number().nullable().optional(),
  filterBudgetId: z.number().nullable().optional(),
  onlyWithout: z.boolean().optional()
})
export const VouchersBatchAssignEarmarkOutput = z.object({ updated: z.number() })
export type TVouchersBatchAssignEarmarkInput = z.infer<typeof VouchersBatchAssignEarmarkInput>
export type TVouchersBatchAssignEarmarkOutput = z.infer<typeof VouchersBatchAssignEarmarkOutput>

// Batch assign budget to vouchers
export const VouchersBatchAssignBudgetInput = z.object({
  budgetId: z.number(),
  paymentMethod: PaymentMethod.optional(),
  paymentAccountId: z.number().nullable().optional(),
  sphere: Sphere.optional(),
  primaryClassificationValueId: z.number().int().positive().optional(),
  type: VoucherType.optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  q: z.string().optional(),
  tag: z.string().optional(),
  filterEarmarkId: z.number().nullable().optional(),
  filterBudgetId: z.number().nullable().optional(),
  onlyWithout: z.boolean().optional()
})
export const VouchersBatchAssignBudgetOutput = z.object({ updated: z.number() })
export type TVouchersBatchAssignBudgetInput = z.infer<typeof VouchersBatchAssignBudgetInput>
export type TVouchersBatchAssignBudgetOutput = z.infer<typeof VouchersBatchAssignBudgetOutput>

// Batch add tags to vouchers
export const VouchersBatchAssignTagsInput = z.object({
  tags: z.array(z.string()).nonempty(),
  paymentMethod: PaymentMethod.optional(),
  paymentAccountId: z.number().nullable().optional(),
  sphere: Sphere.optional(),
  primaryClassificationValueId: z.number().int().positive().optional(),
  type: VoucherType.optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  q: z.string().optional(),
  tag: z.string().optional(),
  filterEarmarkId: z.number().nullable().optional(),
  filterBudgetId: z.number().nullable().optional()
})
export const VouchersBatchAssignTagsOutput = z.object({ updated: z.number() })
export type TVouchersBatchAssignTagsInput = z.infer<typeof VouchersBatchAssignTagsInput>
export type TVouchersBatchAssignTagsOutput = z.infer<typeof VouchersBatchAssignTagsOutput>

// Bindings (Zweckbindungen)
export const BindingUpsertInput = z.object({
  id: z.number().optional(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  color: z.string().nullable().optional(),
  budget: z.number().nullable().optional(),
  enforceTimeRange: z.boolean().optional()
})
export const BindingUpsertOutput = z.object({ id: z.number() })
export const BindingListInput = z.object({ activeOnly: z.boolean().optional() }).optional()
export const BindingListOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      code: z.string(),
      name: z.string(),
      description: z.string().nullable().optional(),
      startDate: z.string().nullable().optional(),
      endDate: z.string().nullable().optional(),
      isActive: z.number(),
      color: z.string().nullable().optional(),
      budget: z.number().nullable().optional(),
      enforceTimeRange: z.number().optional()
    })
  )
})
export const BindingDeleteInput = z.object({ id: z.number() })
export const BindingDeleteOutput = z.object({ id: z.number() })
export const BindingUsageInput = z.object({
  earmarkId: z.number(),
  from: z.string().optional(),
  to: z.string().optional(),
  sphere: Sphere.optional()
})
export const BindingUsageOutput = z.object({
  opening: z.number().optional(),
  monthly: z.array(z.object({ month: z.string(), inflow: z.number(), spent: z.number() })).optional(),
  allocated: z.number(),
  released: z.number(),
  balance: z.number(),
  budget: z.number(),
  remaining: z.number(),
  // Optional extras for tiles
  totalCount: z.number().optional(),
  insideCount: z.number().optional(),
  outsideCount: z.number().optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional()
})

export type TBindingUpsertInput = z.infer<typeof BindingUpsertInput>
export type TBindingListInput = z.infer<typeof BindingListInput>
export type TBindingDeleteInput = z.infer<typeof BindingDeleteInput>
export type TBindingUsageInput = z.infer<typeof BindingUsageInput>
export type TBindingUpsertOutput = z.infer<typeof BindingUpsertOutput>
export type TBindingListOutput = z.infer<typeof BindingListOutput>
export type TBindingDeleteOutput = z.infer<typeof BindingDeleteOutput>
export type TBindingUsageOutput = z.infer<typeof BindingUsageOutput>

// Budgets
export const BudgetUpsertInput = z.object({
  id: z.number().optional(),
  year: z.number(),
  sphere: Sphere,
  primaryClassificationValueId: z.number().int().positive().nullable().optional(),
  categoryId: z.number().nullable().optional(),
  projectId: z.number().nullable().optional(),
  earmarkId: z.number().nullable().optional(),
  amountPlanned: z.number(),
  name: z.string().nullable().optional(),
  categoryName: z.string().nullable().optional(),
  projectName: z.string().nullable().optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  isArchived: z.boolean().optional(),
  enforceTimeRange: z.boolean().optional()
})
export const BudgetUpsertOutput = z.object({ id: z.number() })
export const BudgetListInput = z
  .object({
    year: z.number().optional(),
    sphere: Sphere.optional(),
    primaryClassificationValueId: z.number().int().positive().nullable().optional(),
    earmarkId: z.number().nullable().optional(),
    includeArchived: z.boolean().optional(),
    archivedOnly: z.boolean().optional()
  })
  .optional()
export const BudgetListOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      year: z.number(),
      sphere: Sphere,
      primaryClassificationValueId: z.number().nullable(),
      primaryClassificationName: z.string().nullable(),
      primaryClassificationColor: z.string().nullable(),
      primaryClassificationIcon: z.string().nullable(),
      categoryId: z.number().nullable(),
      projectId: z.number().nullable(),
      earmarkId: z.number().nullable(),
      amountPlanned: z.number(),
      name: z.string().nullable().optional(),
      categoryName: z.string().nullable().optional(),
      projectName: z.string().nullable().optional(),
      startDate: z.string().nullable().optional(),
      endDate: z.string().nullable().optional(),
      color: z.string().nullable().optional(),
      isArchived: z.number().optional(),
      enforceTimeRange: z.number().optional()
    })
  )
})
export const BudgetUsageInput = z.object({
  budgetId: z.number(),
  from: z.string().optional(),
  to: z.string().optional()
})
export const BudgetUsageOutput = z.object({
  opening: z.number().optional(),
  monthly: z.array(z.object({ month: z.string(), inflow: z.number(), spent: z.number() })).optional(),
  spent: z.number(),
  inflow: z.number(),
  planned: z.number().optional(),
  balance: z.number().optional(),
  remaining: z.number().optional(),
  count: z.number(),
  lastDate: z.string().nullable(),
  // Optional extras for tiles
  countInside: z.number().optional(),
  countOutside: z.number().optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional()
})
export const BudgetDeleteInput = z.object({ id: z.number() })
export const BudgetDeleteOutput = z.object({ id: z.number() })

export type TBudgetUpsertInput = z.infer<typeof BudgetUpsertInput>
export type TBudgetListInput = z.infer<typeof BudgetListInput>
export type TBudgetDeleteInput = z.infer<typeof BudgetDeleteInput>
export type TBudgetUsageInput = z.infer<typeof BudgetUsageInput>
export type TBudgetUsageOutput = z.infer<typeof BudgetUsageOutput>
export type TBudgetUpsertOutput = z.infer<typeof BudgetUpsertOutput>
export type TBudgetListOutput = z.infer<typeof BudgetListOutput>
export type TBudgetDeleteOutput = z.infer<typeof BudgetDeleteOutput>

// Dauerbuchungen
export const RecurringFrequency = z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'])
export const RecurringBookingStatus = z.enum(['ACTIVE', 'PAUSED', 'ENDED'])
export const RecurringBookingUpsertInput = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1),
  type: z.enum(['IN', 'OUT']),
  sphere: Sphere,
  primaryClassificationValueId: z.number().int().positive().nullable().optional(),
  description: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  counterparty: z.string().nullable().optional(),
  amountMode: VoucherAmountMode,
  amount: z.number().positive(),
  variableAmount: z.boolean().optional(),
  vatRate: z.number().min(0).max(100),
  paymentAccountId: z.number().int().positive().nullable().optional(),
  budgetId: z.number().int().positive().nullable().optional(),
  earmarkId: z.number().int().positive().nullable().optional(),
  budgets: z.array(z.object({ budgetId: z.number().int().positive(), amount: z.number().positive() })).optional(),
  earmarks: z.array(z.object({ earmarkId: z.number().int().positive(), amount: z.number().positive() })).optional(),
  tags: z.array(z.string()).optional(),
  frequency: RecurringFrequency,
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: RecurringBookingStatus.optional()
})
export const RecurringBookingUpsertOutput = z.object({ id: z.number() })
export const RecurringBookingsListInput = z.object({
  status: RecurringBookingStatus.optional(),
  q: z.string().optional()
}).optional()
export const RecurringBookingRow = z.object({
  id: z.number(),
  name: z.string(),
  type: z.enum(['IN', 'OUT']),
  sphere: Sphere,
  primaryClassificationValueId: z.number().nullable(),
  primaryClassificationName: z.string().nullable(),
  primaryClassificationColor: z.string().nullable(),
  primaryClassificationIcon: z.string().nullable(),
  description: z.string().nullable(),
  note: z.string().nullable(),
  counterparty: z.string().nullable(),
  amountMode: VoucherAmountMode,
  amount: z.number(),
  variableAmount: z.boolean(),
  vatRate: z.number(),
  paymentAccountId: z.number().nullable(),
  paymentAccountName: z.string().nullable(),
  paymentAccountKind: PaymentAccountKind.nullable(),
  budgetId: z.number().nullable(),
  budgetLabel: z.string().nullable(),
  earmarkId: z.number().nullable(),
  earmarkLabel: z.string().nullable(),
  budgets: z.array(z.object({ budgetId: z.number(), amount: z.number() })),
  earmarks: z.array(z.object({ earmarkId: z.number(), amount: z.number() })),
  tags: z.array(z.string()),
  frequency: RecurringFrequency,
  startDate: z.string(),
  nextDueDate: z.string(),
  endDate: z.string().nullable(),
  status: RecurringBookingStatus,
  dueCount: z.number(),
  earliestDueDate: z.string().nullable(),
  lastBookedDate: z.string().nullable(),
  suggestedVoucherId: z.number().nullable(),
  suggestedVoucherNo: z.string().nullable(),
  suggestedVoucherDate: z.string().nullable(),
  suggestedVoucherDescription: z.string().nullable(),
  suggestedBankTransactionId: z.number().nullable(),
  suggestedMatchScore: z.number().nullable(),
  createdAt: z.string(),
  updatedAt: z.string().nullable()
})
export const RecurringBookingsListOutput = z.object({ rows: z.array(RecurringBookingRow) })
export const RecurringBookingsSummaryOutput = z.object({
  due: z.number(),
  upcoming: z.number(),
  active: z.number(),
  paused: z.number()
})
export const RecurringBookingStatusInput = z.object({
  id: z.number().int().positive(),
  status: RecurringBookingStatus
})
export const RecurringBookingStatusOutput = z.object({
  id: z.number(),
  status: RecurringBookingStatus
})
export const RecurringBookingActionInput = z.object({ recurringBookingId: z.number().int().positive() })
export const RecurringBookingSkipOutput = z.object({ id: z.number(), scheduledDate: z.string() })
export const RecurringBookingBookInput = RecurringBookingActionInput.extend({
  bookingDate: z.string(),
  amount: z.number().positive().optional(),
  occurrenceId: z.number().int().positive().optional(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  bankTransactionId: z.number().int().positive().optional()
})
export const RecurringBookingBookOutput = VoucherCreateOutput.extend({
  occurrenceId: z.number(),
  scheduledDate: z.string()
})
export const RecurringBookingLinkInput = RecurringBookingActionInput.extend({
  voucherId: z.number().int().positive()
})
export const RecurringBookingLinkOutput = z.object({
  occurrenceId: z.number(),
  scheduledDate: z.string(),
  voucherId: z.number(),
  voucherNo: z.string()
})

export type TRecurringBookingUpsertInput = z.infer<typeof RecurringBookingUpsertInput>
export type TRecurringBookingUpsertOutput = z.infer<typeof RecurringBookingUpsertOutput>
export type TRecurringBookingsListInput = z.infer<typeof RecurringBookingsListInput>
export type TRecurringBookingsListOutput = z.infer<typeof RecurringBookingsListOutput>
export type TRecurringBookingsSummaryOutput = z.infer<typeof RecurringBookingsSummaryOutput>
export type TRecurringBookingStatusInput = z.infer<typeof RecurringBookingStatusInput>
export type TRecurringBookingStatusOutput = z.infer<typeof RecurringBookingStatusOutput>
export type TRecurringBookingActionInput = z.infer<typeof RecurringBookingActionInput>
export type TRecurringBookingSkipOutput = z.infer<typeof RecurringBookingSkipOutput>
export type TRecurringBookingBookInput = z.infer<typeof RecurringBookingBookInput>
export type TRecurringBookingBookOutput = z.infer<typeof RecurringBookingBookOutput>
export type TRecurringBookingLinkInput = z.infer<typeof RecurringBookingLinkInput>
export type TRecurringBookingLinkOutput = z.infer<typeof RecurringBookingLinkOutput>

// Vorschüsse (Mitglieder/Personen)
const AdvanceStatus = z.enum(['OPEN', 'RESOLVED'])
const AdvancePurchaseType = z.enum(['IN', 'OUT'])

export const AdvancesListInput = z
  .object({
    q: z.string().optional(),
    status: z.union([AdvanceStatus, z.literal('ALL')]).optional(),
    memberId: z.number().optional(),
    limit: z.number().optional(),
    offset: z.number().optional()
  })
  .optional()

export const AdvancesListOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      memberId: z.number().nullable().optional(),
      recipientName: z.string(),
      memberName: z.string(),
      issuedAt: z.string(),
      amount: z.number(),
      settledAmount: z.number(),
      purchaseAmount: z.number().optional(),
      spentAmount: z.number().optional(),
      openAmount: z.number(),
      settlementCount: z.number(),
      purchaseCount: z.number().optional(),
      status: AdvanceStatus,
      notes: z.string().nullable().optional(),
      budgetId: z.number().nullable().optional(),
      earmarkId: z.number().nullable().optional(),
      placeholderVoucherId: z.number().nullable().optional(),
      resolvedAt: z.string().nullable().optional(),
      createdAt: z.string().optional()
    })
  ),
  total: z.number()
})

export const AdvanceCreateInput = z.object({
  recipientName: z.string(),
  issuedAt: z.string(),
  amount: z.number(),
  notes: z.string().nullable().optional(),
  budgetId: z.number().nullable().optional(),
  earmarkId: z.number().nullable().optional(),
  primaryClassificationValueId: z.number().int().positive().nullable().optional()
})
export const AdvanceCreateOutput = z.object({ id: z.number() })

export const AdvanceGetInput = z.object({ id: z.number() })
export const AdvanceGetOutput = z
  .object({
    id: z.number(),
    memberId: z.number().nullable().optional(),
    recipientName: z.string(),
    memberName: z.string(),
    issuedAt: z.string(),
    amount: z.number(),
    settledAmount: z.number(),
    purchaseAmount: z.number().optional(),
    openAmount: z.number(),
    settlementCount: z.number(),
    status: AdvanceStatus,
    notes: z.string().nullable().optional(),
    budgetId: z.number().nullable().optional(),
    earmarkId: z.number().nullable().optional(),
    placeholderVoucherId: z.number().nullable().optional(),
    resolvedAt: z.string().nullable().optional(),
    createdAt: z.string().optional(),
    settlements: z.array(
      z.object({
        id: z.number(),
        advanceId: z.number(),
        settledAt: z.string(),
        amount: z.number(),
        note: z.string().nullable().optional(),
        voucherId: z.number().nullable().optional(),
        invoiceId: z.number().nullable().optional(),
        voucherNo: z.string().nullable().optional(),
        invoiceNo: z.string().nullable().optional(),
        createdAt: z.string().optional()
      })
    ),
    purchases: z.array(
      z.object({
        id: z.number(),
        advanceId: z.number(),
        date: z.string(),
        type: AdvancePurchaseType,
        sphere: Sphere,
        primaryClassificationValueId: z.number().nullable().optional(),
        description: z.string().nullable().optional(),
        netAmount: z.number(),
        grossAmount: z.number(),
        vatRate: z.number(),
        paymentMethod: PaymentMethod.nullable().optional(),
        paymentAccountId: z.number().nullable().optional(),
        paymentAccountName: z.string().nullable().optional(),
        paymentAccountKind: PaymentAccountKind.nullable().optional(),
        paymentAccountColor: z.string().nullable().optional(),
        categoryId: z.number().nullable().optional(),
        projectId: z.number().nullable().optional(),
        budgets: z.array(VoucherBudgetAssignment).optional(),
        earmarks: z.array(VoucherEarmarkAssignment).optional(),
        tags: z.array(z.string()).optional(),
        files: z
          .array(
            z.object({ name: z.string(), dataBase64: z.string(), mime: z.string().optional() })
          )
          .optional(),
        voucherId: z.number().nullable().optional(),
        voucherNo: z.string().nullable().optional(),
        createdAt: z.string().optional()
      })
    )
  })
  .nullable()

export const AdvancePurchaseCreateInput = z
  .object({
    advanceId: z.number(),
    date: z.string(),
    type: AdvancePurchaseType,
    sphere: Sphere,
    primaryClassificationValueId: z.number().int().positive().nullable().optional(),
    description: z.string().optional(),
    netAmount: z.number().optional(),
    grossAmount: z.number().optional(),
    vatRate: z.number(),
    paymentMethod: PaymentMethod.optional(),
    paymentAccountId: z.number().nullable().optional(),
    categoryId: z.number().optional(),
    projectId: z.number().optional(),
    budgets: z.array(VoucherBudgetAssignment).optional(),
    earmarks: z.array(VoucherEarmarkAssignment).optional(),
    files: z.array(UploadFileInput).optional(),
    tags: z.array(z.string()).optional()
  })
  .refine((v) => v.netAmount != null || v.grossAmount != null, {
    message: 'Either netAmount or grossAmount must be provided'
  })
export const AdvancePurchaseCreateOutput = z.object({ id: z.number() })

export const AdvancePurchaseDeleteInput = z.object({ id: z.number() })
export const AdvancePurchaseDeleteOutput = z.object({ id: z.number() })

export const AdvancePurchaseUpdateInput = z
  .object({
    id: z.number(),
    date: z.string(),
    type: AdvancePurchaseType,
    sphere: Sphere,
    primaryClassificationValueId: z.number().int().positive().nullable().optional(),
    description: z.string().optional(),
    netAmount: z.number().optional(),
    grossAmount: z.number().optional(),
    vatRate: z.number(),
    paymentMethod: PaymentMethod.optional(),
    paymentAccountId: z.number().nullable().optional(),
    categoryId: z.number().optional(),
    projectId: z.number().optional(),
    budgets: z.array(VoucherBudgetAssignment).optional(),
    earmarks: z.array(VoucherEarmarkAssignment).optional(),
    files: z.array(UploadFileInput).optional(),
    tags: z.array(z.string()).optional()
  })
  .refine((v) => v.netAmount != null || v.grossAmount != null, {
    message: 'Either netAmount or grossAmount must be provided'
  })
export const AdvancePurchaseUpdateOutput = z.object({ id: z.number() })

export const AdvanceResolveInput = z.object({ id: z.number() })
export const AdvanceResolveOutput = z.object({ id: z.number() })

export const AdvanceSettleInput = z.object({
  id: z.number(),
  settledAt: z.string(),
  amount: z.number(),
  note: z.string().nullable().optional(),
  voucherId: z.number().nullable().optional(),
  invoiceId: z.number().nullable().optional()
})
export const AdvanceSettleOutput = z.object({ id: z.number() })

export const AdvanceDeleteInput = z.object({ id: z.number() })
export const AdvanceDeleteOutput = z.object({ id: z.number() })

export type TAdvancesListInput = z.infer<typeof AdvancesListInput>
export type TAdvancesListOutput = z.infer<typeof AdvancesListOutput>
export type TAdvanceCreateInput = z.infer<typeof AdvanceCreateInput>
export type TAdvanceCreateOutput = z.infer<typeof AdvanceCreateOutput>
export type TAdvanceGetInput = z.infer<typeof AdvanceGetInput>
export type TAdvanceGetOutput = z.infer<typeof AdvanceGetOutput>
export type TAdvanceSettleInput = z.infer<typeof AdvanceSettleInput>
export type TAdvanceSettleOutput = z.infer<typeof AdvanceSettleOutput>
export type TAdvanceDeleteInput = z.infer<typeof AdvanceDeleteInput>
export type TAdvanceDeleteOutput = z.infer<typeof AdvanceDeleteOutput>

export type TAdvancePurchaseCreateInput = z.infer<typeof AdvancePurchaseCreateInput>
export type TAdvancePurchaseCreateOutput = z.infer<typeof AdvancePurchaseCreateOutput>
export type TAdvancePurchaseDeleteInput = z.infer<typeof AdvancePurchaseDeleteInput>
export type TAdvancePurchaseDeleteOutput = z.infer<typeof AdvancePurchaseDeleteOutput>
export type TAdvancePurchaseUpdateInput = z.infer<typeof AdvancePurchaseUpdateInput>
export type TAdvancePurchaseUpdateOutput = z.infer<typeof AdvancePurchaseUpdateOutput>
export type TAdvanceResolveInput = z.infer<typeof AdvanceResolveInput>
export type TAdvanceResolveOutput = z.infer<typeof AdvanceResolveOutput>

// Quotes (weekly)
export const QuoteWeeklyInput = z.object({ date: z.string().optional() }).optional()
export const QuoteWeeklyOutput = z.object({
  text: z.string(),
  author: z.string().optional(),
  source: z.string().optional(),
  id: z.number().optional()
})
export type TQuoteWeeklyInput = z.infer<typeof QuoteWeeklyInput>
export type TQuoteWeeklyOutput = z.infer<typeof QuoteWeeklyOutput>

// Imports (Excel)
export const ImportPreviewInput = z
  .object(ImportFileFields)
  .refine(hasImportFileData, { message: 'Importdatei fehlt.' })
export const ImportPreviewOutput = z.object({
  organizationProfile: z.enum(['GENERAL', 'NONPROFIT']).optional(),
  headers: z.array(z.string()),
  sample: z.array(z.record(z.any())),
  suggestedMapping: z.record(z.string().nullable()),
  headerRowIndex: z.number()
})
export const ImportExecuteInput = z
  .object({
    ...ImportFileFields,
    mapping: z.record(z.string().nullable())
  })
  .refine(hasImportFileData, { message: 'Importdatei fehlt.' })
export const ImportExecuteOutput = z.object({
  imported: z.number(),
  skipped: z.number(),
  errors: z.array(z.object({ row: z.number(), message: z.string() })),
  rowStatuses: z
    .array(z.object({ row: z.number(), ok: z.boolean(), message: z.string().optional() }))
    .optional(),
  newTags: z.array(z.string()).optional(),
  errorFilePath: z.string().optional()
})

const ImportRuleSchema = z.object({
  id: z.string().optional(),
  enabled: z.boolean().optional(),
  sourceField: z.enum(['description', 'paymentAccount', 'tags', 'note']),
  contains: z.string(),
  targetField: z.enum([
    'tags',
    'type',
    'paymentMethod',
    'paymentAccount',
    'budget',
    'earmarkCode',
    'sphere',
    'category'
  ]),
  value: z.string()
})

const ImportDraftIssueSchema = z.object({
  level: z.enum(['error', 'warning', 'info']),
  code: z.string(),
  message: z.string()
})

const ImportDraftRowSchema = z.object({
  id: z.string(),
  sourceRow: z.number(),
  status: z.enum(['ok', 'warning', 'error', 'duplicate', 'ignored']),
  duplicateAction: z.enum(['skip', 'import', 'merge']).optional(),
  duplicateIds: z.array(z.number()).optional(),
  issues: z.array(ImportDraftIssueSchema),
  original: z.record(z.any()),
  values: z.record(z.any())
})

const ImportMissingSchema = z.object({
  masterData: z.array(ImportMasterRowSchema).optional(),
  tags: z.array(z.string()).optional(),
  budgets: z.array(z.string()).optional(),
  earmarks: z.array(z.string()).optional(),
  paymentAccounts: z.array(z.string()).optional()
})

export const ImportAnalyzeInput = z
  .object({
    ...ImportFileFields,
    mapping: z.record(z.string().nullable()),
    rules: z.array(ImportRuleSchema).optional(),
    masterData: z.array(ImportMasterRowSchema).optional(),
    draftRows: z.array(ImportDraftRowSchema).optional()
  })
  .refine(hasImportFileData, { message: 'Importdatei fehlt.' })

export const ImportAnalyzeOutput = ImportPreviewOutput.extend({
  masterData: z.array(ImportMasterRowSchema).optional(),
  organizationProfile: z.enum(['GENERAL', 'NONPROFIT']).optional(),
  rows: z.array(ImportDraftRowSchema),
  summary: z.object({
    total: z.number(),
    ok: z.number(),
    warnings: z.number(),
    errors: z.number(),
    duplicates: z.number(),
    ignored: z.number()
  }),
  missing: z.object({
    tags: z.array(z.string()),
    budgets: z.array(z.string()),
    earmarks: z.array(z.string()),
    paymentAccounts: z.array(z.string())
  }),
  lookup: z.object({
    categories: z.array(z.object({ id: z.number(), label: z.string() })).optional(),
    paymentAccounts: z.array(z.object({ id: z.number(), label: z.string() })),
    budgets: z.array(z.object({ id: z.number(), label: z.string() })),
    earmarks: z.array(z.object({ id: z.number(), label: z.string() })),
    tags: z.array(z.string())
  })
})

export const ImportCommitDraftInput = z.object({ rows: z.array(ImportDraftRowSchema), masterData: z.array(ImportMasterRowSchema).optional() })
export const ImportCreateMissingInput = ImportMissingSchema
export const ImportCreateMissingOutput = z.object({
  categories: z.number().optional(),
  tags: z.number(),
  budgets: z.number(),
  earmarks: z.number(),
  paymentAccounts: z.number()
})

// Imports template (download)
export const ImportTemplateInput = z.object({}).optional()
export const ImportTemplateOutput = z.object({ filePath: z.string() })

export type TImportTemplateInput = z.infer<typeof ImportTemplateInput>
export type TImportTemplateOutput = z.infer<typeof ImportTemplateOutput>

// Imports test data (generate sample workbook)
export const ImportTestDataInput = z.object({}).optional()
export const ImportTestDataOutput = z.object({ filePath: z.string() })
export type TImportTestDataInput = z.infer<typeof ImportTestDataInput>
export type TImportTestDataOutput = z.infer<typeof ImportTestDataOutput>

export const ImportEditableExportInput = z.object({}).optional()
export const ImportEditableExportOutput = z.object({ filePath: z.string() })
export type TImportEditableExportInput = z.infer<typeof ImportEditableExportInput>
export type TImportEditableExportOutput = z.infer<typeof ImportEditableExportOutput>
export type TImportPreviewInput = z.infer<typeof ImportPreviewInput>
export type TImportPreviewOutput = z.infer<typeof ImportPreviewOutput>
export type TImportExecuteInput = z.infer<typeof ImportExecuteInput>
export type TImportExecuteOutput = z.infer<typeof ImportExecuteOutput>
export type TImportAnalyzeInput = z.infer<typeof ImportAnalyzeInput>
export type TImportAnalyzeOutput = z.infer<typeof ImportAnalyzeOutput>
export type TImportCommitDraftInput = z.infer<typeof ImportCommitDraftInput>
export type TImportCreateMissingInput = z.infer<typeof ImportCreateMissingInput>
export type TImportCreateMissingOutput = z.infer<typeof ImportCreateMissingOutput>

const BankCsvMappingSchema = z.object({
  bookingDate: z.string().nullable().optional(),
  valueDate: z.string().nullable().optional(),
  amount: z.string().nullable().optional(),
  debit: z.string().nullable().optional(),
  credit: z.string().nullable().optional(),
  currency: z.string().nullable().optional(),
  counterparty: z.string().nullable().optional(),
  counterpartyIban: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  endToEndId: z.string().nullable().optional(),
  reference: z.string().nullable().optional(),
  accountIban: z.string().nullable().optional()
})

const BankImportInputBase = z.object({
  ...ImportFileFields,
  fileName: z.string().min(1),
  paymentAccountId: z.number().int().positive().nullable().optional(),
  mapping: BankCsvMappingSchema.optional()
})
export const BankImportPreviewInput = BankImportInputBase.refine(hasImportFileData, {
  message: 'Importdatei fehlt.'
})

const BankImportPreviewRow = z.object({
  sourceRow: z.number(),
  bookingDate: z.string(),
  valueDate: z.string().nullable(),
  direction: z.enum(['IN', 'OUT']),
  amount: z.number(),
  currency: z.string(),
  counterparty: z.string().nullable(),
  counterpartyIban: z.string().nullable(),
  purpose: z.string().nullable(),
  endToEndId: z.string().nullable(),
  bankReference: z.string().nullable(),
  errors: z.array(z.string())
})

export const BankImportCommitInput = BankImportInputBase.extend({
  selectedSourceRows: z.array(z.number().int().positive()).optional(),
  forceImportSourceRows: z.array(z.number().int().positive()).optional(),
  additionalImportSourceRows: z.array(z.number().int().positive()).optional()
}).refine(hasImportFileData, { message: 'Importdatei fehlt.' })

const BankImportDuplicateRow = z.object({
  sourceRow: z.number(),
  bookingDate: z.string(),
  valueDate: z.string().nullable(),
  direction: z.enum(['IN', 'OUT']),
  amount: z.number(),
  currency: z.string(),
  counterparty: z.string().nullable(),
  purpose: z.string().nullable(),
  endToEndId: z.string().nullable(),
  bankReference: z.string().nullable(),
  duplicateBy: z.enum(['REFERENCE', 'FINGERPRINT', 'RAW', 'POTENTIAL']),
  duplicateValue: z.string(),
  existing: z.object({
    id: z.number(),
    status: z.string(),
    bookingDate: z.string(),
    direction: z.enum(['IN', 'OUT']),
    amount: z.number(),
    counterparty: z.string().nullable().optional(),
    purpose: z.string().nullable().optional(),
    endToEndId: z.string().nullable().optional(),
    bankReference: z.string().nullable().optional(),
    paymentAccountName: z.string(),
    sourceFileName: z.string()
  })
})

export const BankImportPreviewOutput = z.object({
  format: z.enum(['CAMT', 'CSV']),
  headers: z.array(z.string()),
  suggestedMapping: BankCsvMappingSchema,
  accountIbans: z.array(z.string()),
  detectedPaymentAccountId: z.number().nullable(),
  rows: z.array(BankImportPreviewRow),
  duplicateRows: z.array(BankImportDuplicateRow),
  warnings: z.array(z.string()),
  summary: z.object({ total: z.number(), valid: z.number(), errors: z.number() })
})

export const BankImportCommitOutput = z.object({
  batchId: z.number(),
  imported: z.number(),
  importedTransactionIds: z.array(z.number().int().positive()),
  duplicates: z.number(),
  duplicateRows: z.array(BankImportDuplicateRow),
  errors: z.array(z.object({ row: z.number(), message: z.string() }))
})

const BankTransactionStatus = z.enum(['OPEN', 'LINKED', 'CHECKED'])
export const BankTransactionsListInput = z.object({
  status: z.union([BankTransactionStatus, z.literal('ALL')]).optional(),
  paymentAccountId: z.number().int().positive().optional(),
  batchId: z.number().int().positive().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  q: z.string().optional(),
  sortBy: z.enum(['status', 'date', 'description', 'account', 'type', 'amount']).optional(),
  sortDir: z.enum(['ASC', 'DESC']).optional(),
  page: z.number().int().positive().optional(),
  limit: z.number().int().positive().max(200).optional()
})
export const BankTransactionIdInput = z.object({ id: z.number().int().positive() })
export const BankTransactionLinkInput = BankTransactionIdInput.extend({
  voucherId: z.number().int().positive()
})
export const BankTransactionCheckInput = BankTransactionIdInput.extend({
  note: z.string().nullable().optional()
})
export const BankTransactionMatchesInput = BankTransactionIdInput.extend({
  q: z.string().optional(),
  manual: z.boolean().optional()
})
export const BankTransactionOutput = z.record(z.any())
export const BankTransactionsListOutput = z.object({
  rows: z.array(BankTransactionOutput),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  stats: z.object({ total: z.number(), open: z.number(), linked: z.number(), checked: z.number() })
})
const BankImportHistoryEntry = z.object({
  id: z.number(),
  fileName: z.string(),
  format: z.enum(['CAMT', 'CSV']),
  paymentAccountId: z.number(),
  paymentAccountName: z.string().nullable().optional(),
  paymentAccountColor: z.string().nullable().optional(),
  imported: z.number(),
  duplicates: z.number(),
  errors: z.number(),
  importedAt: z.string(),
  periodFrom: z.string().nullable().optional(),
  periodTo: z.string().nullable().optional()
})

const BankImportRemapMapping = z.object({
  counterparty: z.string().nullable().optional(),
  counterpartyIban: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  reference: z.string().nullable().optional(),
  endToEndId: z.string().nullable().optional()
})
const BankImportRemapValues = z.object({
  counterparty: z.string().nullable(),
  counterpartyIban: z.string().nullable(),
  purpose: z.string().nullable(),
  reference: z.string().nullable(),
  endToEndId: z.string().nullable()
})
export const BankImportRemapPreviewInput = z.object({ batchId: z.number().int().positive(), mapping: BankImportRemapMapping.optional() })
export const BankImportRemapPreviewOutput = z.object({
  id: z.number(), fileName: z.string(), format: z.string(), paymentAccountName: z.string(),
  headers: z.array(z.string()), suggestedMapping: BankImportRemapMapping, mapping: BankImportRemapMapping,
  totalRows: z.number(), changeCount: z.number(),
  rows: z.array(z.object({ id: z.number(), bookingDate: z.string(), direction: z.enum(['IN', 'OUT']),
    amount: z.number(), current: BankImportRemapValues, proposed: BankImportRemapValues, changed: z.boolean() }))
})
export const BankImportRemapApplyInput = z.object({ batchId: z.number().int().positive(), mapping: BankImportRemapMapping })
export const BankImportRemapApplyOutput = z.object({ updated: z.number(), totalRows: z.number() })
export const BankImportHistoryInput = z.object({
  paymentAccountId: z.number().int().positive().optional(),
  page: z.number().int().positive().optional(),
  limit: z.number().int().positive().max(50).optional()
})
export const BankImportHistoryOutput = z.object({
  rows: z.array(BankImportHistoryEntry),
  total: z.number(),
  page: z.number(),
  limit: z.number()
})
export const BankImportStatusOutput = z.object({
  lastBookingDate: z.string().nullable(),
  lastImportAt: z.string().nullable().optional(),
  total: z.number(),
  recentImports: z.array(BankImportHistoryEntry),
  accounts: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      color: z.string().nullable().optional(),
      lastBookingDate: z.string().nullable().optional(),
      lastImportAt: z.string().nullable().optional(),
      lastImportImportedCount: z.number().nullable().optional(),
      lastImportFileName: z.string().nullable().optional(),
      total: z.number()
    })
  )
})
export const BankTransactionMatchesOutput = z.object({
  rows: z.array(z.record(z.any())),
  alreadyLinked: z.array(z.record(z.any()))
})

export type TBankImportPreviewInput = z.infer<typeof BankImportPreviewInput>
export type TBankImportPreviewOutput = z.infer<typeof BankImportPreviewOutput>
export type TBankImportCommitInput = z.infer<typeof BankImportCommitInput>
export type TBankImportCommitOutput = z.infer<typeof BankImportCommitOutput>
export type TBankImportRemapPreviewInput = z.infer<typeof BankImportRemapPreviewInput>
export type TBankImportRemapPreviewOutput = z.infer<typeof BankImportRemapPreviewOutput>
export type TBankImportRemapApplyInput = z.infer<typeof BankImportRemapApplyInput>
export type TBankImportRemapApplyOutput = z.infer<typeof BankImportRemapApplyOutput>
export type TBankImportStatusOutput = z.infer<typeof BankImportStatusOutput>
export type TBankImportHistoryInput = z.infer<typeof BankImportHistoryInput>
export type TBankImportHistoryOutput = z.infer<typeof BankImportHistoryOutput>
export type TBankTransactionsListInput = z.infer<typeof BankTransactionsListInput>
export type TBankTransactionsListOutput = z.infer<typeof BankTransactionsListOutput>
export type TBankTransactionIdInput = z.infer<typeof BankTransactionIdInput>
export type TBankTransactionLinkInput = z.infer<typeof BankTransactionLinkInput>
export type TBankTransactionCheckInput = z.infer<typeof BankTransactionCheckInput>
export type TBankTransactionMatchesInput = z.infer<typeof BankTransactionMatchesInput>
export type TBankTransactionOutput = z.infer<typeof BankTransactionOutput>
export type TBankTransactionMatchesOutput = z.infer<typeof BankTransactionMatchesOutput>

// Attachments (files linked to vouchers)
export const AttachmentsListInput = z.object({ voucherId: z.number() })
export const AttachmentsListOutput = z.object({
  files: z.array(
    z.object({
      id: z.number(),
      fileName: z.string(),
      mimeType: z.string().nullable().optional(),
      size: z.number().nullable().optional(),
      createdAt: z.string().optional()
    })
  )
})
export const AttachmentOpenInput = z.object({ fileId: z.number() })
export const AttachmentOpenOutput = z.object({ ok: z.boolean() })
export const AttachmentSaveAsInput = z.object({ fileId: z.number() })
export const AttachmentSaveAsOutput = z.object({ filePath: z.string() })
export const AttachmentReadInput = z.object({ fileId: z.number() })
export const AttachmentReadOutput = z
  .object({
    fileName: z.string(),
    mimeType: z.string().optional(),
    ...FileDataFields
  })
  .refine(hasFileData, { message: 'Dateidaten fehlen.' })

// Attachments add/delete
export const AttachmentAddInput = z
  .object({
    voucherId: z.number(),
    fileName: z.string(),
    ...FileDataFields,
    mimeType: z.string().optional()
  })
  .refine(hasFileData, { message: 'Dateidaten fehlen.' })
export const AttachmentAddOutput = z.object({ id: z.number() })
export const AttachmentDeleteInput = z.object({ fileId: z.number() })
export const AttachmentDeleteOutput = z.object({ id: z.number() })

export type TAttachmentsListInput = z.infer<typeof AttachmentsListInput>
export type TAttachmentsListOutput = z.infer<typeof AttachmentsListOutput>
export type TAttachmentOpenInput = z.infer<typeof AttachmentOpenInput>
export type TAttachmentOpenOutput = z.infer<typeof AttachmentOpenOutput>
export type TAttachmentSaveAsInput = z.infer<typeof AttachmentSaveAsInput>
export type TAttachmentSaveAsOutput = z.infer<typeof AttachmentSaveAsOutput>
export type TAttachmentReadInput = z.infer<typeof AttachmentReadInput>
export type TAttachmentReadOutput = z.infer<typeof AttachmentReadOutput>
export type TAttachmentAddInput = z.infer<typeof AttachmentAddInput>
export type TAttachmentAddOutput = z.infer<typeof AttachmentAddOutput>
export type TAttachmentDeleteInput = z.infer<typeof AttachmentDeleteInput>
export type TAttachmentDeleteOutput = z.infer<typeof AttachmentDeleteOutput>

// Database export/import
export const DbExportInput = z.object({}).optional()
export const DbExportOutput = z.object({ filePath: z.string() })
export type TDbExportInput = z.infer<typeof DbExportInput>
export type TDbExportOutput = z.infer<typeof DbExportOutput>

export const DbImportInput = z.object({}).optional()
export const DbImportOutput = z.object({ ok: z.boolean(), filePath: z.string().optional() })
export type TDbImportInput = z.infer<typeof DbImportInput>
export type TDbImportOutput = z.infer<typeof DbImportOutput>

// Import from provided path (renderer selects file first)
export const DbImportFromPathInput = z.object({ filePath: z.string() })
export const DbImportFromPathOutput = z.object({ ok: z.boolean(), filePath: z.string().optional() })
export type TDbImportFromPathInput = z.infer<typeof DbImportFromPathInput>
export type TDbImportFromPathOutput = z.infer<typeof DbImportFromPathOutput>

// Dangerous action: delete all vouchers
export const VouchersClearAllInput = z.object({ confirm: z.literal(true) })
export const VouchersClearAllOutput = z.object({ deleted: z.number() })
export type TVouchersClearAllInput = z.infer<typeof VouchersClearAllInput>
export type TVouchersClearAllOutput = z.infer<typeof VouchersClearAllOutput>

// Tags CRUD
export const TagsListInput = z
  .object({ q: z.string().optional(), includeUsage: z.boolean().optional() })
  .optional()
export const TagsListOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      color: z.string().nullable().optional(),
      usage: z.number().optional()
    })
  )
})
export const TagUpsertInput = z.object({
  id: z.number().optional(),
  name: z.string(),
  color: z.string().nullable().optional()
})
export const TagUpsertOutput = z.object({ id: z.number() })
export const TagDeleteInput = z.object({ id: z.number() })
export const TagDeleteOutput = z.object({ id: z.number() })
export const TagUsageInput = z.object({ tagId: z.number() })
export const TagUsageOutput = z.object({
  inflow: z.number(),
  spent: z.number(),
  balance: z.number(),
  count: z.number()
})
export type TTagsListInput = z.infer<typeof TagsListInput>
export type TTagsListOutput = z.infer<typeof TagsListOutput>
export type TTagUpsertInput = z.infer<typeof TagUpsertInput>
export type TTagUpsertOutput = z.infer<typeof TagUpsertOutput>
export type TTagDeleteInput = z.infer<typeof TagDeleteInput>
export type TTagDeleteOutput = z.infer<typeof TagDeleteOutput>

// Members CRUD
const MemberStatus = z.enum(['ACTIVE', 'NEW', 'PAUSED', 'LEFT'])
export const MembersListInput = MemberFiltersSchema.extend({
    includeSummary: z.boolean().optional(),
    limit: z.number().min(1).max(200).default(50).optional(),
    offset: z.number().min(0).default(0).optional(),
    sortBy: z.enum(['memberNo', 'name', 'email', 'status']).optional(),
    sort: z.enum(['ASC', 'DESC']).optional()
  })
  .optional()
const BoardRole = z.enum(['V1', 'V2', 'KASSIER', 'KASSENPR1', 'KASSENPR2', 'SCHRIFT'])
export const MembersListOutput = z.object({
  summary: z.object({ active: z.number(), dueMembers: z.number(), dueAmount: z.number() }).optional(),
  rows: z.array(
    z.object({
      id: z.number(),
      memberNo: z.string().nullable().optional(),
      name: z.string(),
      email: z.string().nullable().optional(),
      phone: z.string().nullable().optional(),
      address: z.string().nullable().optional(),
      status: MemberStatus,
      boardRole: BoardRole.nullable().optional(),
      createdAt: z.string(),
      updatedAt: z.string().nullable().optional(),
      tags: z.array(z.string()).optional(),
      iban: z.string().nullable().optional(),
      bic: z.string().nullable().optional(),
      contribution_amount: z.number().nullable().optional(),
      contribution_interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']).nullable().optional(),
      mandate_ref: z.string().nullable().optional(),
      mandate_date: z.string().nullable().optional(),
      join_date: z.string().nullable().optional(),
      leave_date: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
      next_due_date: z.string().nullable().optional()
    })
  ),
  total: z.number()
})
export const MemberCreateInput = z.object({
  memberNo: z.string(),
  name: z.string(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  status: MemberStatus.optional(),
  boardRole: BoardRole.nullable().optional(),
  tags: z.array(z.string()).optional(),
  iban: z.string().nullable().optional(),
  bic: z.string().nullable().optional(),
  contribution_amount: z.number().nullable().optional(),
  contribution_interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']).nullable().optional(),
  mandate_ref: z.string().nullable().optional(),
  mandate_date: z.string().nullable().optional(),
  join_date: z.string(),
  leave_date: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  next_due_date: z.string().nullable().optional()
})
export const MemberCreateOutput = z.object({ id: z.number() })
export const MemberUpdateInput = z.object({
  contribution_effective_date: z.string().nullable().optional(),
  id: z.number(),
  memberNo: z.string().nullable().optional(),
  name: z.string().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  status: MemberStatus.optional(),
  boardRole: BoardRole.nullable().optional(),
  tags: z.array(z.string()).optional(),
  iban: z.string().nullable().optional(),
  bic: z.string().nullable().optional(),
  contribution_amount: z.number().nullable().optional(),
  contribution_interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']).nullable().optional(),
  mandate_ref: z.string().nullable().optional(),
  mandate_date: z.string().nullable().optional(),
  join_date: z.string().nullable().optional(),
  leave_date: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  next_due_date: z.string().nullable().optional()
})
export const MemberUpdateOutput = z.object({ id: z.number() })
export const MemberDeleteInput = z.object({ id: z.number() })
export const MemberDeleteOutput = z.object({ id: z.number() })
export const MemberGetInput = z.object({ id: z.number() })
export const MemberGetOutput = z
  .object({
    id: z.number(),
    memberNo: z.string().nullable().optional(),
    name: z.string(),
    email: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    address: z.string().nullable().optional(),
    status: MemberStatus,
    boardRole: BoardRole.nullable().optional(),
    createdAt: z.string(),
    updatedAt: z.string().nullable().optional(),
    tags: z.array(z.string()).optional(),
    iban: z.string().nullable().optional(),
    bic: z.string().nullable().optional(),
    contribution_amount: z.number().nullable().optional(),
    contribution_interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']).nullable().optional(),
    mandate_ref: z.string().nullable().optional(),
    mandate_date: z.string().nullable().optional(),
    join_date: z.string().nullable().optional(),
    leave_date: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    next_due_date: z.string().nullable().optional()
  })
  .nullable()
export type TMembersListInput = z.infer<typeof MembersListInput>
export type TMembersListOutput = z.infer<typeof MembersListOutput>
export type TMemberCreateInput = z.infer<typeof MemberCreateInput>
export type TMemberCreateOutput = z.infer<typeof MemberCreateOutput>
export type TMemberUpdateInput = z.infer<typeof MemberUpdateInput>
export type TMemberUpdateOutput = z.infer<typeof MemberUpdateOutput>
export type TMemberDeleteInput = z.infer<typeof MemberDeleteInput>
export type TMemberDeleteOutput = z.infer<typeof MemberDeleteOutput>
export type TMemberGetInput = z.infer<typeof MemberGetInput>
export type TMemberGetOutput = z.infer<typeof MemberGetOutput>

// Membership payments (Phase 3)
export const PaymentsListDueInput = z.object({
  interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']),
  periodKey: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  q: z.string().optional(),
  includePaid: z.boolean().optional(),
  memberId: z.number().optional(),
  dueThroughToday: z.boolean().optional()
})
export const PaymentsListDueOutput = z.object({
  rows: z.array(
    z.object({
      memberId: z.number(),
      name: z.string(),
      memberNo: z.string().nullable().optional(),
      status: MemberStatus,
      periodKey: z.string(),
      interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']),
      amount: z.number(),
      expected: z.number().optional(),
      paidAmount: z.number().optional(),
      remaining: z.number().optional(),
      dueDate: z.string().optional(),
      paid: z.number(),
      voucherId: z.number().nullable().optional(),
      verified: z.number().optional()
    })
  ),
  total: z.number()
})
export const PaymentsMarkPaidInput = z.object({
  memberId: z.number(),
  periodKey: z.string(),
  interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']),
  amount: z.number(),
  voucherId: z.number().nullable().optional(),
  datePaid: z.string().nullable().optional()
})
export const PaymentsMarkPaidOutput = z.object({ ok: z.boolean() })
export const ContributionBookingInput = z.object({
  requestId: z.string().min(16).max(80),
  organizationId: z.string().min(1),
  memberId: z.number().int().positive(),
  periodKey: z.string().min(4).max(10),
  interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']),
  amount: z.number().finite().positive().multipleOf(0.01),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string(),
  paymentMethod: PaymentMethod.optional(),
  paymentAccountId: z.number().int().positive().nullable().optional(),
  tags: z.array(z.string())
})
export type TContributionBookingInput = z.infer<typeof ContributionBookingInput>

export const ContributionPaymentInput = z.object({
  memberId: z.number().int().positive(), amount: z.number().positive(), voucherId: z.number().int().positive().nullable().optional(),
  receiptId: z.number().int().positive().optional(), datePaid: z.string().nullable().optional(), startPeriod: z.string().optional(), token: z.string().optional(),
  allocations: z.array(z.object({ periodKey: z.string(), interval: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']), amount: z.number().positive() })).max(2400).optional()
})
export const PaymentsUnmarkInput = z.object({ memberId: z.number(), periodKey: z.string() })
export const PaymentsUnmarkOutput = z.object({ ok: z.boolean() })
export const PaymentsSuggestVouchersInput = z.object({
  name: z.string().nullable().optional(),
  amount: z.number(),
  periodKey: z.string(),
  memberId: z.number().optional()
})
export const PaymentsSuggestVouchersOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      voucherNo: z.string(),
      date: z.string(),
      description: z.string().nullable().optional(),
      counterparty: z.string().nullable().optional(),
      gross: z.number(),
      available: z.number().optional()
    })
  )
})
export const PaymentsDueSummaryOutput = z.object({ dueMembers: z.number(), duePeriods: z.number() })
export type TPaymentsListDueInput = z.infer<typeof PaymentsListDueInput>
export type TPaymentsListDueOutput = z.infer<typeof PaymentsListDueOutput>
export type TPaymentsMarkPaidInput = z.infer<typeof PaymentsMarkPaidInput>
export type TPaymentsMarkPaidOutput = z.infer<typeof PaymentsMarkPaidOutput>
export type TPaymentsUnmarkInput = z.infer<typeof PaymentsUnmarkInput>
export type TPaymentsUnmarkOutput = z.infer<typeof PaymentsUnmarkOutput>
export type TPaymentsSuggestVouchersInput = z.infer<typeof PaymentsSuggestVouchersInput>
export type TPaymentsSuggestVouchersOutput = z.infer<typeof PaymentsSuggestVouchersOutput>
export type TPaymentsDueSummaryOutput = z.infer<typeof PaymentsDueSummaryOutput>

// KI-Verträge sind der erste ausgelagerte, eigenständige Fachbereich.
export * from './schemas/ai'
// Settings (simple key-value)
export const SettingsGetInput = z.object({ key: z.string() })
export const SettingsGetOutput = z.object({ value: z.any().optional() })
export const SettingsSetInput = z.object({ key: z.string(), value: z.any() })
export const SettingsSetOutput = z.object({ ok: z.boolean() })
export type TSettingsGetInput = z.infer<typeof SettingsGetInput>
export type TSettingsGetOutput = z.infer<typeof SettingsGetOutput>
export type TSettingsSetInput = z.infer<typeof SettingsSetInput>
export type TSettingsSetOutput = z.infer<typeof SettingsSetOutput>

// Tax Exemption Certificate
export const TaxExemptionGetOutput = z.object({
  certificate: z
    .object({
      fileName: z.string(),
      uploadDate: z.string(),
      validFrom: z.string().optional(),
      validUntil: z.string().optional(),
      fileData: z.string(),
      mimeType: z.string(),
      fileSize: z.number()
    })
    .nullable()
})
export const TaxExemptionSaveInput = z.object({
  fileName: z.string(),
  fileData: z.string(), // base64
  mimeType: z.string(),
  fileSize: z.number(),
  validFrom: z.string().optional(),
  validUntil: z.string().optional()
})
export const TaxExemptionSaveOutput = z.object({ ok: z.boolean() })
export const TaxExemptionDeleteOutput = z.object({ ok: z.boolean() })
export const TaxExemptionUpdateValidityInput = z.object({
  validFrom: z.string().optional(),
  validUntil: z.string().optional()
})
export const TaxExemptionUpdateValidityOutput = z.object({ ok: z.boolean() })

export type TTaxExemptionGetOutput = z.infer<typeof TaxExemptionGetOutput>
export type TTaxExemptionSaveInput = z.infer<typeof TaxExemptionSaveInput>
export type TTaxExemptionSaveOutput = z.infer<typeof TaxExemptionSaveOutput>
export type TTaxExemptionDeleteOutput = z.infer<typeof TaxExemptionDeleteOutput>
export type TTaxExemptionUpdateValidityInput = z.infer<typeof TaxExemptionUpdateValidityInput>
export type TTaxExemptionUpdateValidityOutput = z.infer<typeof TaxExemptionUpdateValidityOutput>

// Donation receipts (Spendenbescheinigung - Geldzuwendung)
export const DonationsExportMoneyReceiptInput = z.object({
  receiptType: z.enum(['MONEY', 'IN_KIND']).optional(),
  donorName: z.string(),
  donorAddress: z.string(),
  amount: z.number().positive(),
  itemDescription: z.string().optional(),
  itemCondition: z.string().optional(),
  itemOrigin: z.enum(['PRIVAT', 'BETRIEB', 'UNBEKANNT']).optional(),
  valuationMethod: z.string().optional(),
  donationDate: z.string(),
  purpose: z.string(),
  receiptDate: z.string(),
  place: z.string().optional(),
  waiverReimbursement: z.boolean().optional(),
  taxExemptionConfirmed: z.boolean().optional(),
  statuteRequirementsConfirmed: z.boolean().optional(),
  directUse: z.boolean().optional(),
  noMembershipContribution: z.boolean().optional(),
  forwardedToOtherEntity: z.boolean().optional(),
  forwardedRecipient: z.string().optional(),
  forwardedTaxOffice: z.string().optional(),
  forwardedTaxNumber: z.string().optional(),
  forwardedExemptionNoticeDate: z.string().optional(),
  forwardedNoticeType: z.enum(['FREISTELLUNGSBESCHEID', 'FESTSTELLUNGSBESCHEID']).optional(),
  orgName: z.string(),
  orgAddress: z.string(),
  cashier: z.string().optional(),
  orgLogoDataUrl: z.string().optional(),
  taxOffice: z.string().optional(),
  taxNumber: z.string().optional(),
  exemptionNoticeDate: z.string().optional()
})
export const DonationsExportMoneyReceiptOutput = z.object({ filePath: z.string() })
export type TDonationsExportMoneyReceiptInput = z.infer<typeof DonationsExportMoneyReceiptInput>
export type TDonationsExportMoneyReceiptOutput = z.infer<typeof DonationsExportMoneyReceiptOutput>

// Audit: recent actions
export const AuditRecentInput = z
  .object({ limit: z.number().min(1).max(100).default(20) })
  .optional()
export const AuditRecentOutput = z.object({
  rows: z.array(
    z.object({
      id: z.number(),
      userId: z.number().nullable().optional(),
      entity: z.string(),
      entityId: z.number(),
      action: z.string(),
      createdAt: z.string(),
      recordDate: z.string().nullable().optional(),
      voucherId: z.number().nullable().optional(),
      voucherNo: z.string().nullable().optional(),
      voucherDescription: z.string().nullable().optional(),
      bankBookingDate: z.string().nullable().optional(),
      bankAmount: z.number().nullable().optional(),
      bankDirection: z.string().nullable().optional(),
      bankCounterparty: z.string().nullable().optional(),
      bankPurpose: z.string().nullable().optional(),
      bankPaymentAccountName: z.string().nullable().optional(),
      diff: z.any().nullable().optional()
    })
  )
})
export type TAuditRecentInput = z.infer<typeof AuditRecentInput>
export type TAuditRecentOutput = z.infer<typeof AuditRecentOutput>

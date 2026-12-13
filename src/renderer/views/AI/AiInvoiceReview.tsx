import { useMemo, useRef, type ComponentProps, type ReactNode } from 'react'
import type { TAiBookingCandidate } from '../../../../electron/main/ipc/schemas'
import LocalInvoiceScanModal, { type LocalInvoiceScanDraftState, type LocalInvoiceScanResult } from '../../components/modals/LocalInvoiceScanModal'
import { base64ToFile } from '../../utils/fileEncoding'
import { scannedInvoiceToBooking } from '../../utils/scannedInvoiceToBooking'
import { EMPTY_LOCAL_INVOICE_FIELDS } from '../../utils/localInvoiceExtraction'
import type { invoiceReviewFile } from './aiBooking'

export type InvoiceReviewOptions = Pick<ComponentProps<typeof LocalInvoiceScanModal>, 'budgetsForEdit' | 'earmarks' | 'tagDefs'>

function invoiceDraft(candidate: TAiBookingCandidate): LocalInvoiceScanDraftState {
  const { type, sphere, primaryClassificationValueId, paymentAccountId, paymentMethod, vatRate } = candidate
  const page = candidate.source?.pageNumber
  return {
    fields: {
      ...EMPTY_LOCAL_INVOICE_FIELDS,
      invoiceDate: candidate.date,
      supplier: candidate.counterparty || '',
      description: candidate.description,
      grossAmount: candidate.grossAmount.toFixed(2)
    },
    fieldSources: candidate.fieldSources?.map(source => ({ ...source, page: page || source.page })),
    partyId: candidate.partyId ?? null,
    partyCreationSource: { name: candidate.counterparty || '', iban: candidate.counterpartyIban },
    bookingMeta: { type, sphere, primaryClassificationValueId, paymentAccountId, paymentMethod: paymentMethod ?? undefined, vatRate },
    budgets: candidate.budgets.map(({ id, amount }) => ({ budgetId: id, amount })),
    earmarksAssigned: candidate.earmarks.map(({ id, amount }) => ({ earmarkId: id, amount })),
    tags: candidate.tags,
    note: candidate.note || '',
    visibleSections: [
      ...(candidate.tags.length ? ['tags' as const] : []),
      ...(candidate.budgets.length ? ['budgets' as const] : []),
      ...(candidate.earmarks.length ? ['earmarks' as const] : []),
      ...(candidate.note ? ['comment' as const] : [])
    ],
    analysisDetails: {
      summary: ['KI-Buchungsvorschlag', ...candidate.evidence, ...(candidate.masterDataCreated || [])].join(' · '),
      timings: '',
      warnings: candidate.warnings
    }
  }
}

type Props = {
  index: number
  open: boolean
  source: NonNullable<ReturnType<typeof invoiceReviewFile>>
  candidate: TAiBookingCandidate
  options: InvoiceReviewOptions
  tabs?: ReactNode
  onClose: () => void
  onApprove: (next: TAiBookingCandidate) => Promise<boolean>
}

export function AiInvoiceReview({ index, open, source, candidate, options, tabs, onClose, onApprove }: Props) {
  const file = useMemo(() => base64ToFile(source.fileName, source.dataBase64!, source.mimeType || undefined), [source])
  const drafts = useRef(new Map<number, { original: string; state: LocalInvoiceScanDraftState }>())
  if (!open) return null
  const original = JSON.stringify(candidate)
  const saved = drafts.current.get(index)

  const submit = async (result: LocalInvoiceScanResult, book: boolean) => {
    const converted = scannedInvoiceToBooking(result, { allowMissingSupplier: true })
    if (!converted.initial) throw new Error(`Bitte ergänze: ${converted.missing.join(', ')}.`)
    const { qa } = converted.initial
    if (!book) {
      window.dispatchEvent(new CustomEvent('ai:open-booking-draft', { detail: converted.initial }))
      return true
    }
    return onApprove({
      ...candidate, date: qa.date, type: qa.type === 'IN' ? 'IN' : 'OUT', sphere: qa.sphere,
      primaryClassificationValueId: qa.primaryClassificationValueId, paymentAccountId: qa.paymentAccountId,
      paymentMethod: qa.paymentMethod, grossAmount: qa.grossAmount!, vatRate: qa.vatRate,
      description: qa.description, counterparty: qa.counterparty, partyId: qa.partyId, note: qa.note,
      budgets: result.budgets.map(({ budgetId, amount }) => ({ id: budgetId, amount })),
      earmarks: result.earmarksAssigned.map(({ earmarkId, amount }) => ({ id: earmarkId, amount })),
      tags: result.tags
    })
  }
  return <LocalInvoiceScanModal
    key={index}
    {...options}
    initialFile={file}
    initialState={saved?.original === original ? saved.state : invoiceDraft(candidate)}
    intakeHeader={tabs}
    bookingReview={{ page: candidate.source?.pageNumber, onBook: result => submit(result, true) }}
    onDraftChange={state => drafts.current.set(index, { original, state })}
    onClose={onClose}
    onCreateInvoice={result => submit(result, false)}
    submitLabel="Als Buchung übernehmen"
    commentAriaLabel="Kommentar zur Buchung"
  />
}

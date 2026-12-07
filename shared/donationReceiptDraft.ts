import { localIsoDate } from './recurrence'

export interface DonationReceiptDraft {
  id: string
  receiptType: 'MONEY' | 'IN_KIND'
  donorName: string
  donorAddress: string
  amount: number
  itemDescription: string
  itemCondition: string
  itemOrigin: 'PRIVAT' | 'BETRIEB' | 'UNBEKANNT'
  valuationMethod: string
  donationDate: string
  purpose: string
  receiptDate: string
  place: string
  waiverReimbursement: boolean
  taxExemptionConfirmed: boolean
  statuteRequirementsConfirmed: boolean
  directUse: boolean
  noMembershipContribution: boolean
  signerName: string
}

export function createDonationReceiptDraft(defaults: { orgAddress: string; cashier: string }): DonationReceiptDraft {
  return {
    id: `draft-${crypto.randomUUID()}`,
    receiptType: 'MONEY',
    donorName: '',
    donorAddress: '',
    amount: 0,
    itemDescription: '',
    itemCondition: '',
    itemOrigin: 'PRIVAT',
    valuationMethod: '',
    donationDate: localIsoDate(),
    purpose: '',
    receiptDate: localIsoDate(),
    place: (() => {
      const parts = String(defaults.orgAddress || '').trim().split(/\n+/)
      const last = parts.at(-1) || ''
      const cityMatch = last.match(/\d{4,5}\s+(.+)$/)
      return cityMatch?.[1] || ''
    })(),
    waiverReimbursement: false,
    taxExemptionConfirmed: true,
    statuteRequirementsConfirmed: true,
    directUse: false,
    noMembershipContribution: false,
    signerName: defaults.cashier || ''
  }
}

export function donationReceiptErrors(draft: DonationReceiptDraft) {
  const errors: Partial<Record<keyof DonationReceiptDraft, string>> = {}
  for (const [key, message] of Object.entries({
    donorName: 'Bitte den Namen des Zuwendenden eingeben.',
    donorAddress: 'Bitte die Anschrift des Zuwendenden eingeben.',
    donationDate: 'Bitte den Tag der Zuwendung angeben.',
    purpose: 'Bitte den begünstigten Zweck eingeben.',
    receiptDate: 'Bitte das Ausstellungsdatum angeben.',
    place: 'Bitte den Ort der Ausstellung eingeben.',
    signerName: 'Bitte den Unterzeichner eingeben.',
    ...(draft.receiptType === 'IN_KIND' ? {
      itemDescription: 'Bitte die Sachzuwendung bezeichnen.',
      itemCondition: 'Bitte den Zustand angeben.',
      valuationMethod: 'Bitte die Grundlage der Wertermittlung angeben.'
    } : {})
  })) {
    if (!String(draft[key as keyof DonationReceiptDraft] || '').trim()) errors[key as keyof DonationReceiptDraft] = message
  }
  if (!Number.isFinite(draft.amount) || draft.amount <= 0) errors.amount = 'Bitte einen Betrag größer als 0 eingeben.'
  return errors
}

import { z } from 'zod/v4'
import { createDonationReceiptDraft, donationReceiptErrors, type DonationReceiptDraft } from '../../../shared/donationReceiptDraft'
import { getSetting } from './settings'
import type { AiAgentTool } from './aiAgentTools'

const text = z.string().trim()
const formFields = {
  receiptType: z.enum(['MONEY', 'IN_KIND']).describe('Art der Zuwendung: Geld oder Sache'),
  donorName: text, donorAddress: text, amount: z.number().describe('Betrag bzw. Wert in Euro'),
  donationDate: text.describe('Tatsächlicher Tag der Zuwendung, JJJJ-MM-TT'),
  purpose: text.describe('Begünstigter Zweck'),
  receiptDate: text.describe('Ausstellungsdatum, standardmäßig heute'),
  place: text.describe('Ausstellungsort'), signerName: text.describe('Unterzeichner des Vereins'),
  itemDescription: text, itemCondition: text, itemOrigin: z.enum(['PRIVAT', 'BETRIEB', 'UNBEKANNT']),
  valuationMethod: text.describe('Grundlage der Wertermittlung der Sachzuwendung'),
  waiverReimbursement: z.boolean().describe('Ja, wenn die Person auf die Erstattung ihr zustehender Kosten verzichtet. Bei einer normalen Überweisung oder Sachspende weglassen.'),
  taxExemptionConfirmed: z.boolean().describe('Der Verein nennt als Nachweis seinen Freistellungsbescheid oder die Anlage zum Körperschaftsteuerbescheid. Bei unbekannter Bescheidart weglassen.'),
  statuteRequirementsConfirmed: z.boolean().describe('Der Verein nennt als Nachweis den Bescheid über seine Satzung nach § 60a AO. Bei unbekannter Bescheidart weglassen.'),
  directUse: z.boolean().describe('Der Verein verwendet die Spende selbst. Für den Entwurf vorausgewählt. Bei Weitergabe an eine andere Organisation false übergeben.'),
  noMembershipContribution: z.boolean().describe('Zusatz für Vereine, deren Mitgliedsbeiträge nicht abziehbar sind. Nur auswählen, wenn dies für den Verein gilt und die Zuwendung kein solcher Mitgliedsbeitrag ist.')
} satisfies Record<Exclude<keyof DonationReceiptDraft, 'id'>, z.ZodType>

const fields = z.strictObject({
  ...formFields,
  reviewTaxNoticeLater: z.boolean().describe('Nur bei ausdrücklichem Wunsch, den Nachweis später zu prüfen, oder wenn der Nutzer die Rückfrage nicht beantworten kann.')
}).partial()

export const donationReceiptTool: AiAgentTool = {
  name: 'donation_receipt_draft_prepare',
  readOnly: false,
  description: 'Bereitet eine Spendenbescheinigung (Zuwendungsbestätigung, Spendenquittung) aus einer eingefügten Spendenmail oder Chatangaben zur Prüfung im Spendenformular vor. Übergib auch bei unvollständigen Angaben alle bekannten Felder. Das Werkzeug ergänzt Vereinsstandards und meldet fehlende Pflichtangaben. Speichern und PDF-Export erfolgen im Formular.',
  parameters: z.toJSONSchema(fields, { target: 'draft-7' }),
  run(raw) {
    const { reviewTaxNoticeLater, ...values } = fields.parse(raw)
    const draft = {
      ...createDonationReceiptDraft({
        orgAddress: getSetting<string>('org.address') || '',
        cashier: getSetting<string>('org.cashier') || ''
      }),
      donationDate: '',
      itemOrigin: 'UNBEKANNT' as const,
      taxExemptionConfirmed: false,
      statuteRequirementsConfirmed: false,
      directUse: true,
      ...values
    }
    const errors = donationReceiptErrors(draft)
    if (!values.receiptType) errors.receiptType = 'Handelt es sich um eine Geld- oder Sachzuwendung?'
    const conflictingNotices = draft.taxExemptionConfirmed && draft.statuteRequirementsConfirmed
    const missingNotice = !draft.taxExemptionConfirmed && !draft.statuteRequirementsConfirmed && !reviewTaxNoticeLater
    if (conflictingNotices || missingNotice) {
      errors.taxExemptionConfirmed = 'Was steht oben auf eurem Schreiben vom Finanzamt? Ist es ein „Freistellungsbescheid“, eine „Anlage zum Körperschaftsteuerbescheid“ oder ein Bescheid, der bisher nur eure Satzung bestätigt (§ 60a AO)? Du kannst die Überschrift abschreiben oder „später prüfen“ sagen.'
    }
    for (const key of ['donationDate', 'receiptDate'] as const) {
      if (draft[key] && !z.iso.date().safeParse(draft[key]).success)
        errors[key] = key === 'donationDate' ? 'Bitte den gültigen Tag der Zuwendung angeben.' : 'Bitte ein gültiges Ausstellungsdatum angeben.'
    }
    if (Object.keys(errors).length) {
      return { ok: false, data: { missingFields: errors }, warning: Object.values(errors).join(' ') }
    }
    return { ok: true, draft: { kind: 'donationReceipt', title: `Spendenbescheinigung für ${draft.donorName}`, payload: draft } }
  }
}

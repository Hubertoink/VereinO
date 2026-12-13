import { AiMarkdown, type AiVoucherMention } from './AiMarkdown'
import { IconFileTypePdf, IconFolderOpen } from '@tabler/icons-react'
import type { AiMessage } from './aiChat'
import { AiAttachmentStack } from './AiAttachmentStack'
import type { ReportScope } from '../../../../shared/aiReporting'
import ReportAnswerCard from '../../components/ai/ReportAnswerCard'
import { openReportBookings } from '../../utils/reportNavigation'
import { visibleAiText, reportSupplement } from '../../../../shared/aiVisibleText'

type BookingDraft = NonNullable<AiMessage['bookingDraft']>

type Props = {
  messages: AiMessage[]
  onOpenVoucher: (mention: AiVoucherMention) => void
  onOpenJob: (id: number) => void
  onOpenMessageDraft: (draft: BookingDraft) => void
  onOpenDonationReceipt: (draft: NonNullable<AiMessage['donationReceipt']>) => void
  onShowFile: (path: string) => void
  onReportFollowUp?: (question: string, scope: ReportScope) => void
  busy?: boolean
}

export function AiMessageList({
  messages,
  onOpenVoucher,
  onOpenJob,
  onOpenMessageDraft,
  onOpenDonationReceipt,
  onShowFile,
  onReportFollowUp,
  busy = false
}: Props) {
  if (!messages.length) return null
  return <section className="ai-conversation-card">
    <div className="ai-message-list">
      {messages.map((message) => {
        const body = message.role === 'assistant' ? visibleAiText(message.displayBody ?? message.body) : message.body
        const supplement = reportSupplement(body, message.reports)
        const files = message.filePaths ?? (message.filePath ? [message.filePath] : [])
        const bubble = <article key={message.id} className={`ai-message ai-message--${message.role}${message.reports?.length ? ' ai-message--report' : ''} ${message.role === 'assistant' && message.isStreaming ? 'is-streaming' : ''}`}>
          <div className="ai-message-head"><strong>{message.title || (message.role === 'user' ? 'Du' : 'VereinO KI')}</strong>{message.meta && <span>{message.meta}</span>}</div>
          {message.reports?.length ? message.reports.map((report, index) => <ReportAnswerCard key={index} answer={report}
            question={message.reportQuestion || message.title || ''} onSource={openReportBookings}
            busy={busy || !onReportFollowUp} onFollowUp={(question, scope) => onReportFollowUp?.(question, scope)} />) : message.role === 'assistant'
            ? message.isStreaming
              ? <p className="ai-message-stream-text">{body}</p>
              : <AiMarkdown text={body} onOpenVoucher={onOpenVoucher} />
            : <p>{message.body}</p>}
          {!!message.reports?.length && supplement && <AiMarkdown text={supplement} onOpenVoucher={onOpenVoucher} />}
          {message.jobId && message.reviewable &&
            <button className="btn" type="button" onClick={() => onOpenJob(message.jobId!)}>Buchungsvorschlag prüfen</button>}
          {message.bookingDraft && <button className="btn" type="button" disabled={message.bookingDraft.status === 'SAVED'} onClick={() => onOpenMessageDraft(message.bookingDraft!)}>
            {message.bookingDraft.status === 'SAVED' ? message.bookingDraft.voucherNo ? `Erstellt · ${message.bookingDraft.voucherNo}` : 'Erstellt' : 'Buchungsentwurf öffnen'}
          </button>}
          {message.donationReceipt && <button className="btn" type="button" onClick={() => onOpenDonationReceipt(message.donationReceipt!)}>Spendenbescheinigung prüfen</button>}
          {files.length > 0 && <div className="ai-export-files">
            {files.map(path => {
              const filename = path.split(/[\\/]/).pop() || path
              return <button key={path} className="btn btn-with-icon" type="button" title={path}
                aria-label={`${files.length > 1 ? path : filename} im Ordner anzeigen`} onClick={() => onShowFile(path)}>
                {/\.pdf$/i.test(path) ? <IconFileTypePdf className="ai-export-pdf-icon" size={18} aria-hidden="true" /> : <IconFolderOpen size={18} aria-hidden="true" />}
                <span>{files.length === 1 ? 'Im Ordner anzeigen' : filename}</span>
              </button>
            })}
          </div>}
        </article>
        if (!message.attachments?.length) return bubble
        return <div key={message.id} className="ai-message-with-attachments">
          <AiAttachmentStack files={message.attachments} />
          {bubble}
        </div>
      })}
    </div>
  </section>
}

import type { AiProviderId } from '../../../../shared/aiProviders'
import { attachmentAccept, type AiAttachmentPreview } from './aiAttachments'
import type React from 'react'
import { IconArrowUp, IconPlus, IconSparkles } from '@tabler/icons-react'
import { AiAttachmentStack } from './AiAttachmentStack'
import { AiWaveBackground } from '../../components/layout/AiWaveBackground'

const PROMPT_EXAMPLES = [
  'Lies diese Rechnung aus und erstelle einen Buchungsvorschlag.',
  'Schreibe eine Einladung an alle Mitglieder für das Sommerfest.',
  'Prüfe offene Bankimport-Belege und schlage Zuordnungen vor.',
  'Welche Tags und Kategorien haben wir angelegt?',
  'Exportiere einen Controllingbericht für das Jahr 2026 als PDF.',
  'Setze bei allen aktiven Mitgliedern den Beitrag auf 20 € monatlich.',
  'Prüfe diese Exceldatei und bereite einen Importvorschlag vor.'
]

type MentionOption = {
  id: string
  label: string
  scope: 'Bereich' | 'Tag' | 'Budget' | 'Kategorie' | 'Zweckbindung' | 'Zahlungskonto' | 'Sphäre'
  insert: string
  description: string
  plannerHint: string
}

type Props = {
  provider: AiProviderId
  placement: 'initial' | 'followup'
  busy: boolean
  prompt: string
  files: File[]
  filePreviews: AiAttachmentPreview[]
  visibleMentions: MentionOption[]
  isDraggingFiles: boolean
  promptInputRef: React.RefObject<HTMLTextAreaElement>
  fileInputRef: React.RefObject<HTMLInputElement>
  onPromptChange: (value: string, cursor: number) => void
  onCursorSync: () => void
  onSubmit: () => void
  onAppendFiles: (files: FileList | null) => void
  onRemoveFile: (key: string) => void
  onInsertMention: (option: MentionOption) => void
  onDragEnter: (event: React.DragEvent<HTMLDivElement>) => void
  onDragOver: (event: React.DragEvent<HTMLDivElement>) => void
  onDragLeave: (event: React.DragEvent<HTMLDivElement>) => void
  onDrop: (event: React.DragEvent<HTMLDivElement>) => void
}

/** Reine Composer-Darstellung; Dateien, Mentions und Senden bleiben beim jeweiligen Hook. */
export function AiComposer({
  provider,
  placement,
  busy,
  prompt,
  files,
  filePreviews,
  visibleMentions,
  isDraggingFiles,
  promptInputRef,
  fileInputRef,
  onPromptChange,
  onCursorSync,
  onSubmit,
  onAppendFiles,
  onRemoveFile,
  onInsertMention,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop
}: Props) {
  return (
    <section className={`ai-wave-panel ai-composer-card ai-composer-card--${placement}`} data-busy={busy} aria-label="Nachricht verfassen">
      <AiWaveBackground variant="panel" running={busy} />
      <header className="ai-welcome" hidden={placement === 'followup'}>
        <IconSparkles size={23} aria-hidden="true" />
        <h2>Schön, dich zu sehen. Was möchtest du erledigen?</h2>
      </header>
      {!!filePreviews.length && <AiAttachmentStack files={filePreviews} onRemove={onRemoveFile} />}
      <div className={`ai-prompt-box ${busy ? 'is-busy' : ''} ${isDraggingFiles ? 'is-dragover' : ''}`} aria-busy={busy} onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
        <button className="ai-attach-btn" type="button" disabled={busy} onClick={() => fileInputRef.current?.click()} aria-label="Anhänge hinzufügen" title="Anhänge hinzufügen"><IconPlus size={18} aria-hidden="true" /></button>
        <textarea
          ref={promptInputRef}
          className="ai-prompt-input"
          aria-label="Nachricht"
          rows={1}
          value={prompt}
          disabled={busy}
          onChange={(event) => onPromptChange(event.target.value, event.target.selectionStart || 0)}
          onClick={onCursorSync}
          onKeyUp={onCursorSync}
          onSelect={onCursorSync}
          placeholder={busy ? 'Anfrage wird bearbeitet …' : placement === 'followup' ? 'Nachfrage oder nächste Aufgabe...' : 'Was möchtest du erledigen?'}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !(event.nativeEvent as any).isComposing) {
              event.preventDefault()
              onSubmit()
            }
          }}
        />
        {!busy && visibleMentions.length > 0 && <div className="ai-mention-menu">
          {visibleMentions.map((option) => <button key={option.id} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => onInsertMention(option)}><span>{option.scope}</span><strong>@{option.insert}</strong><small>{option.description}</small></button>)}
        </div>}
        {!busy && isDraggingFiles && <div className="ai-prompt-drop-hint" aria-hidden="true">Dateien hier ablegen, um sie an die Anfrage anzuhängen</div>}
        <button className="ai-send-btn" type="button" aria-label="Senden" title="Senden" disabled={busy || (!prompt.trim() && !files.length)} onClick={onSubmit}>
          {busy ? <span className="ai-send-spinner" aria-hidden="true" /> : <IconArrowUp size={20} aria-hidden="true" />}
        </button>
        <input ref={fileInputRef} type="file" multiple accept={attachmentAccept(provider)} hidden onChange={(event) => { onAppendFiles(event.target.files); event.target.value = '' }} />
      </div>
      <div className="ai-prompt-examples" hidden={placement === 'followup'}>
        {PROMPT_EXAMPLES.map(example => <button key={example} type="button" disabled={placement === 'followup'} onClick={() => {
          onPromptChange(example, example.length)
          promptInputRef.current?.focus()
        }}>{example}</button>)}
      </div>
    </section>
  )
}

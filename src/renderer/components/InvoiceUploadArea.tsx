import { IconFilePlus, IconFolderOpen } from '@tabler/icons-react'
import { CameraAttachmentButton } from './booking/CameraAttachmentButton'

type InvoiceUploadAreaProps = {
  dragging: boolean
  onDraggingChange: (active: boolean) => void
  onChooseFile: () => void
  onFiles: (files: FileList) => void
  error?: string | null
}

export default function InvoiceUploadArea({ dragging, onDraggingChange, onChooseFile, onFiles, error }: InvoiceUploadAreaProps) {
  return (
    <div
      className={`invoice-upload-area${dragging ? ' is-dragging' : ''}`}
      onDragOver={event => {
        event.preventDefault()
        event.stopPropagation()
        onDraggingChange(true)
      }}
      onDragLeave={event => {
        event.stopPropagation()
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onDraggingChange(false)
      }}
      onDrop={event => {
        event.preventDefault()
        event.stopPropagation()
        onDraggingChange(false)
        onFiles(event.dataTransfer.files)
      }}
    >
      <span className="invoice-upload-area__icon" aria-hidden="true"><IconFilePlus size={26} /></span>
      <strong>Rechnung hier ablegen</strong>
      <small>PDF, PNG, JPG oder WebP · maximal 25 MB</small>
      <div className="invoice-upload-area__actions">
        <button type="button" className="btn invoice-upload-area__choose" onClick={onChooseFile}>
          <IconFolderOpen size={17} aria-hidden="true" /> Datei auswählen
        </button>
        <CameraAttachmentButton onFiles={onFiles} confirmLabel="Foto für Rechnung verwenden" />
      </div>
      <small>Strg+V zum Einfügen</small>
      {error && <span className="invoice-upload-area__error" role="alert">{error}</span>}
    </div>
  )
}

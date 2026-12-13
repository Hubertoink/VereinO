import { useEffect, useRef } from 'react'
import { IconFile, IconFileSpreadsheet, IconFileTypePdf, IconPhoto, IconX } from '@tabler/icons-react'
import type { AiAttachmentPreview } from './aiAttachments'

const attachmentIcons = {
  PDF: IconFileTypePdf, IMG: IconPhoto, XLS: IconFileSpreadsheet,
  CSV: IconFileSpreadsheet, TSV: IconFileSpreadsheet, DATEI: IconFile
}

function Thumbnail({ image }: { image: File }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(image)
    if (ref.current) ref.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [image])
  return <img ref={ref} alt="" onError={event => { event.currentTarget.hidden = true }} />
}

type Props = { files: AiAttachmentPreview[]; onRemove?: (key: string) => void }

export function AiAttachmentStack({ files, onRemove }: Props) {
  return (
    <div className="ai-attachment-strip" role="group" aria-label="Anhänge">
      <div className="ai-attachment-stack" tabIndex={!onRemove ? 0 : undefined}>
        {files.map((file) => {
          const FileIcon = attachmentIcons[file.badge]
          return (
            <div key={file.key} className="ai-attachment-preview" title={file.name}>
              <div className="ai-attachment-tile" data-kind={file.badge}>
                {file.image && <Thumbnail image={file.image} />}
                <FileIcon size={32} stroke={1.6} aria-hidden="true" />
                {onRemove && (
                  <button className="ai-attachment-remove" type="button" onClick={() => onRemove(file.key)}
                    aria-label={`${file.name} entfernen`} title={`${file.name} entfernen`}>
                    <IconX size={14} stroke={2.2} aria-hidden="true" />
                  </button>
                )}
              </div>
              <strong>{file.name}</strong>
            </div>
          )
        })}
        {files.length > 1 && <span className="ai-attachment-count">{files.length} Anhänge</span>}
      </div>
    </div>
  )
}

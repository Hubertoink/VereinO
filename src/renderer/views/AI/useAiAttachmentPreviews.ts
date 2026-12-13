import { useMemo } from 'react'
import { attachmentBadge, filePreviewKey, type AiAttachmentPreview } from './aiAttachments'

export function useAiAttachmentPreviews(files: File[]) {
  return useMemo(() => files.map<AiAttachmentPreview>((file) => {
    const badge = attachmentBadge(file)
    return { key: filePreviewKey(file), name: file.name, image: badge === 'IMG' ? file : undefined, badge }
  }), [files])
}

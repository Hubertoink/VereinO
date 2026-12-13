import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { AiMessage } from './aiChat'

// The message entrance animation can shift the scroll limit by up to 8px.
const scrollTolerance = 8

function lastQuestionId(messages: AiMessage[]) {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (messages[index].role === 'user') return messages[index].id
  }
}

export function AiChatScroll({ messages, visible, children }: {
  messages: AiMessage[]
  visible: boolean
  children: ReactNode
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const questionId = lastQuestionId(messages)

  useLayoutEffect(() => {
    const viewport = scrollRef.current
    const content = contentRef.current
    if (!visible || !viewport || !content) return

    // A new question resumes following. While reading older messages, keep the
    // user's position even as streaming text is replaced by formatted content.
    let following = true
    let autoTop = 0
    const follow = () => {
      if (!following || !viewport.clientHeight) return
      const conversation = content.querySelector<HTMLElement>('.ai-conversation-card')
      if (!conversation) return
      // Review forms can be much taller than the answer. Keep their start visible.
      viewport.scrollTop = conversation.nextElementSibling
        ? Math.max(0, conversation.offsetHeight + 80 - viewport.clientHeight)
        : viewport.scrollHeight
      autoTop = viewport.scrollTop
    }
    const onScroll = () => {
      if (!viewport.clientHeight || (following && Math.abs(viewport.scrollTop - autoTop) <= scrollTolerance)) return
      following = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= scrollTolerance
    }
    const observer = new ResizeObserver(follow)
    observer.observe(viewport)
    observer.observe(content)
    viewport.addEventListener('scroll', onScroll)
    follow()
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', onScroll)
    }
  }, [questionId, visible])

  return (
    <div ref={scrollRef} className="ai-chat-scroll" hidden={!visible} role="region" aria-label="Chatverlauf">
      <div ref={contentRef} className="ai-chat-surface">{children}</div>
    </div>
  )
}

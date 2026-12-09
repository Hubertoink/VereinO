import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type TooltipPlacement = 'bottom' | 'top'

// A new trigger takes over immediately, including from a tooltip still waiting to open or close.
let dismissActiveTooltip: (() => void) | null = null

export type HoverTooltipRenderArgs<TElement extends HTMLElement> = {
  ref: (el: TElement | null) => void
  props: Pick<
    React.HTMLAttributes<TElement>,
    'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur' | 'onKeyDown' | 'aria-describedby'
  >
}

export interface HoverTooltipProps<TElement extends HTMLElement = HTMLElement> {
  content?: React.ReactNode
  children: (args: HoverTooltipRenderArgs<TElement>) => React.ReactNode
  className?: string
  preferredPlacement?: TooltipPlacement
  gap?: number
  margin?: number
  delayMs?: number
  scrollable?: boolean
}

export default function HoverTooltip<TElement extends HTMLElement = HTMLElement>({
  content,
  children,
  className,
  preferredPlacement = 'bottom',
  gap = 8,
  margin = 8,
  delayMs = 0,
  scrollable = false
}: HoverTooltipProps<TElement>) {
  const tooltipId = useId()
  const [open, setOpen] = useState(false)
  const [anchorEl, setAnchorEl] = useState<TElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const openTimeoutRef = useRef<number | null>(null)
  const closeTimeoutRef = useRef<number | null>(null)
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({ left: 0, top: 0 })
  const [placement, setPlacement] = useState<TooltipPlacement>(preferredPlacement)

  const clearPendingTimers = useCallback(() => {
    if (openTimeoutRef.current != null) {
      window.clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    if (closeTimeoutRef.current != null) {
      window.clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
  }, [])

  const dismiss = useCallback(() => {
    clearPendingTimers()
    setOpen(false)
    if (dismissActiveTooltip === dismiss) dismissActiveTooltip = null
  }, [clearPendingTimers])

  const hasContent = Boolean(content)
  useLayoutEffect(() => {
    if (!hasContent) dismiss()
    return () => {
      clearPendingTimers()
      if (dismissActiveTooltip === dismiss) dismissActiveTooltip = null
    }
  }, [hasContent, dismiss, clearPendingTimers])

  const handleOpen = useCallback(() => {
    if (dismissActiveTooltip !== dismiss) dismissActiveTooltip?.()
    dismissActiveTooltip = dismiss
    clearPendingTimers()
    if (delayMs > 0) {
      openTimeoutRef.current = window.setTimeout(() => setOpen(true), delayMs)
      return
    }
    setOpen(true)
  }, [clearPendingTimers, delayMs, dismiss])

  const handleClose = useCallback(() => {
    clearPendingTimers()
    if (scrollable) closeTimeoutRef.current = window.setTimeout(dismiss, 180)
    else dismiss()
  }, [clearPendingTimers, scrollable, dismiss])

  const updateTooltipPosition = useCallback(() => {
    if (!content || !open) return
    if (!anchorEl || !tooltipRef.current) return

    const anchor = anchorEl.getBoundingClientRect()
    const tip = tooltipRef.current.getBoundingClientRect()

    let left = anchor.left + anchor.width / 2 - tip.width / 2
    left = Math.min(Math.max(left, margin), window.innerWidth - tip.width - margin)

    const bottomTop = anchor.bottom + gap
    const topTop = anchor.top - tip.height - gap

    let nextPlacement: TooltipPlacement = preferredPlacement
    if (preferredPlacement === 'bottom') {
      nextPlacement = bottomTop + tip.height + margin <= window.innerHeight ? 'bottom' : 'top'
    } else {
      nextPlacement = topTop >= margin ? 'top' : 'bottom'
    }

    const fitsBelow = window.innerHeight - bottomTop - margin
    const fitsAbove = anchor.top - gap - margin
    if (scrollable) nextPlacement = fitsBelow >= tip.height || fitsBelow >= fitsAbove ? 'bottom' : 'top'
    const maxHeight = Math.max(0, nextPlacement === 'bottom' ? fitsBelow : fitsAbove)
    const top = nextPlacement === 'bottom' ? bottomTop : scrollable ? anchor.top - gap - Math.min(tip.height, maxHeight) : topTop

    setPlacement(nextPlacement)
    const arrowX = Math.min(Math.max(anchor.left + anchor.width / 2 - left, 12), tip.width - 12)
    setTooltipStyle({ left, top, '--tooltip-arrow-x': `${arrowX}px`, ...(scrollable && { maxHeight }) } as React.CSSProperties)
  }, [anchorEl, content, gap, margin, open, preferredPlacement, scrollable])

  useLayoutEffect(() => {
    if (!content || !open) return
    updateTooltipPosition()
  }, [content, open, updateTooltipPosition])

  useEffect(() => {
    if (!content || !open) return

    const onReposition = () => updateTooltipPosition()
    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    return () => {
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
    }
  }, [content, open, updateTooltipPosition])

  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        dismiss()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, dismiss])

  if (!content) {
    return <>{children({ ref: setAnchorEl, props: {} })}</>
  }

  const targetArgs: HoverTooltipRenderArgs<TElement> = {
    ref: setAnchorEl,
    props: {
      'aria-describedby': open ? tooltipId : undefined,
      onMouseEnter: handleOpen,
      onMouseLeave: handleClose,
      onFocus: handleOpen,
      onBlur: event => {
        if (tooltipRef.current?.contains(event.relatedTarget as Node | null)) return
        dismiss()
      },
      onKeyDown: event => {
        const tip = tooltipRef.current
        if (!scrollable || !tip || tip.scrollHeight <= tip.clientHeight) return
        const step = { ArrowDown: 32, ArrowUp: -32, PageDown: tip.clientHeight, PageUp: -tip.clientHeight }[event.key]
        if (step) { event.preventDefault(); tip.scrollBy(0, step) }
      }
    }
  }

  return (
    <>
      {children(targetArgs)}
      {open && anchorEl &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            className={`tooltip-portal tooltip-portal--${placement}${scrollable ? ' tooltip-portal--scrollable' : ''}${className ? ` ${className}` : ''}`}
            onMouseEnter={scrollable ? clearPendingTimers : undefined}
            onMouseLeave={scrollable ? handleClose : undefined}
            onFocus={scrollable ? clearPendingTimers : undefined}
            onBlur={scrollable ? handleClose : undefined}
            tabIndex={scrollable ? 0 : undefined}
            style={tooltipStyle}
            role="tooltip"
          >
            {content}
          </div>,
          document.body
        )}
    </>
  )
}

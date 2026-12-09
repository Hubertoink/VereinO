import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import HoverTooltip from '../common/HoverTooltip'
import FlyoutHeader from '../FlyoutHeader'

export interface FilterDropdownProps {
  panelClassName?: string
  trigger: React.ReactNode
  title: string
  hasActiveFilters?: boolean
  children: React.ReactNode
  alignRight?: boolean
  width?: number | string
  ariaLabel?: string
  buttonTitle?: string
  colorVariant?: 'default' | 'display' | 'time' | 'filter' | 'action'
  tooltip?: React.ReactNode
  /** Mutable ref that receives the close function once mounted */
  closeRef?: React.MutableRefObject<(() => void) | null>
  /** Controls the open state when provided. */
  open?: boolean
  /** Called whenever the dropdown requests a state change. */
  onOpenChange?: (open: boolean) => void
}

export default function FilterDropdown({
  panelClassName,
  trigger,
  title,
  hasActiveFilters = false,
  children,
  alignRight = false,
  width = 320,
  ariaLabel,
  buttonTitle,
  colorVariant = 'default',
  tooltip,
  closeRef,
  open: controlledOpen,
  onOpenChange
}: FilterDropdownProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = (next: boolean | ((current: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(open) : next
    if (controlledOpen === undefined) setUncontrolledOpen(value)
    onOpenChange?.(value)
  }
  const panelRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)

  // Expose close function via ref so parent components can close the dropdown
  const closePanel = () => { setOpen(false); buttonRef.current?.focus() }
  if (closeRef) closeRef.current = closePanel

  const labelId = useId()
  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    const onMouseDown = (e: MouseEvent) => {
      const t = e.target as Node | null
      if (!t) return
      if (panelRef.current?.contains(t)) return
      if (buttonRef.current?.contains(t)) return
      setOpen(false)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onMouseDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onMouseDown)
    }
  }, [open])

  // Render outside scrolling page containers and follow the trigger when a
  // compositor resizes the tile. Measure layout sizes without animation transforms.
  useLayoutEffect(() => {
    if (!open || !panelRef.current || !buttonRef.current) return
    const panel = panelRef.current
    const button = buttonRef.current
    const updatePosition = () => {
      const anchor = button.getBoundingClientRect()
      const margin = 12
      const panelWidth = panel.offsetWidth
      const preferredLeft = alignRight ? anchor.right - panelWidth : anchor.left
      const left = Math.max(margin, Math.min(preferredLeft, window.innerWidth - panelWidth - margin))
      const top = Math.max(margin, Math.min(anchor.bottom + 8, window.innerHeight - 160))
      panel.style.left = `${left}px`
      panel.style.top = `${top}px`
      panel.style.maxHeight = `${Math.max(0, window.innerHeight - top - margin)}px`
    }
    updatePosition()
    const observer = new ResizeObserver(updatePosition)
    observer.observe(button)
    observer.observe(panel)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, alignRight, width])

  return (
    <div className="filter-dropdown">
      <HoverTooltip<HTMLButtonElement> content={open ? undefined : tooltip} scrollable={!!tooltip && typeof tooltip !== 'string'} className={typeof tooltip === 'string' ? undefined : 'tooltip-modal'}>
        {({ ref, props }) => <button
        ref={node => { buttonRef.current = node; ref(node) }}
        {...props}
        type="button"
        className={`btn ghost filter-dropdown__trigger filter-dropdown__trigger--${colorVariant} ${hasActiveFilters ? 'has-filters' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        title={buttonTitle}
        aria-expanded={open}
        aria-haspopup="true"
        aria-labelledby={labelId}
      >
        {trigger}
        <span id={labelId} className="sr-only">
          {title}
        </span>
        {hasActiveFilters && <span className="filter-dropdown__indicator" />}
      </button>}
      </HoverTooltip>

      {open && createPortal(
        <div
          ref={panelRef}
          onMouseDown={(event) => event.stopPropagation()}
          className={`filter-dropdown__panel ${panelClassName || ''}`}
          style={{
            width: typeof width === 'number' ? `${width}px` : width,
            maxWidth: 'calc(100vw - 24px)',
            boxSizing: 'border-box',
            position: 'fixed',
            top: 0,
            left: 0,
            right: 'auto',
            zIndex: 6500
          }}
          role="dialog"
          aria-modal="false"
          aria-label={title}
        >
          <FlyoutHeader title={title} onClose={() => {
            setOpen(false)
            buttonRef.current?.focus()
          }} />

          <div className="filter-dropdown__content">{children}</div>
        </div>,
        document.body
      )}
    </div>
  )
}

import React, { useEffect, useState } from 'react'
import CompactPopover from '../CompactPopover'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import type { NavItem, NavKey } from '../../utils/navItems'
import { getNavIcon } from '../../utils/navIcons'

export interface NavigationMenuProps {
  availableItems?: NavItem[]
  visibleNavItems?: NavKey[]
  requiredNavItems?: ReadonlySet<NavKey>
  onVisibleNavItemsChange?: (items: NavKey[]) => void
  onNavOrderChange?: (items: NavKey[]) => void
}

export function useNavigationMenu({ availableItems = [], visibleNavItems = [], requiredNavItems, onVisibleNavItemsChange, onNavOrderChange, navIconColorMode }: NavigationMenuProps & { navIconColorMode: 'color' | 'mono' }) {
  const [anchor, setAnchor] = useState<{ x: number; y: number; trigger: HTMLElement } | null>(null)
  const [dragged, setDragged] = useState<NavKey | null>(null)
  const [target, setTarget] = useState<NavKey | null>(null)
  useEffect(() => window.api?.organizations?.onSwitched?.(() => setAnchor(null)), [])
  const onContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    if (!onVisibleNavItemsChange) return
    event.preventDefault()
    event.stopPropagation()
    const trigger = (event.target as HTMLElement).closest<HTMLElement>('button') || event.currentTarget
    const rect = trigger.getBoundingClientRect()
    setDragged(null)
    setTarget(null)
    setAnchor({ x: event.clientX || rect.left, y: event.clientY || rect.bottom, trigger })
  }
  const keys = availableItems.map(item => item.key)
  function move(key: NavKey, to: number) {
    if (!keys.includes(key) || to < 0 || to >= keys.length || keys[to] === key) return
    const next = keys.filter(item => item !== key)
    next.splice(to, 0, key)
    onNavOrderChange?.(next)
  }
  const menu = anchor && <CompactPopover label="Module anzeigen" className="navigation-module-menu" anchor={anchor} onClose={() => setAnchor(null)}>
    {availableItems.map((item, index) => {
      const locked = requiredNavItems?.has(item.key) ?? false
      return <div key={item.key} className={`navigation-module${index > 0 && item.group !== availableItems[index - 1].group ? ' navigation-module--divider' : ''}`}
        draggable={!!onNavOrderChange} data-drop-edge={dragged && target === item.key && dragged !== target ? (keys.indexOf(dragged) < index ? 'bottom' : 'top') : undefined}
        onDragStart={event => {
          setDragged(item.key)
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', item.label)
        }}
        onDragOver={event => {
          if (!dragged) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
          setTarget(item.key)
        }}
        onDrop={event => {
          if (!dragged) return
          event.preventDefault()
          move(dragged, index)
          setDragged(null)
          setTarget(null)
        }}
        onDragEnd={() => { setDragged(null); setTarget(null) }}>
        <label className={locked ? 'navigation-module--locked' : undefined} title={locked ? 'Dieser Bereich bleibt immer sichtbar' : undefined}>
        <span className={`icon-wrapper ${navIconColorMode === 'color' ? `icon-color-${item.key}` : ''}`}>{getNavIcon(item.key)}</span>
        <span>{item.label}</span>
        <input type="checkbox" aria-label={`${item.label} in Navigation anzeigen`} checked={locked || visibleNavItems.includes(item.key)} disabled={locked}
          onChange={event => onVisibleNavItemsChange?.(event.target.checked ? [...visibleNavItems, item.key] : visibleNavItems.filter(key => key !== item.key))} />
        </label>
        {onNavOrderChange && <div className="navigation-module-moves">
          <button type="button" className="btn ghost" aria-label={`${item.label} nach oben verschieben`} title="Nach oben verschieben" disabled={index === 0} onClick={() => move(item.key, index - 1)}><IconChevronUp aria-hidden="true" /></button>
          <button type="button" className="btn ghost" aria-label={`${item.label} nach unten verschieben`} title="Nach unten verschieben" disabled={index === keys.length - 1} onClick={() => move(item.key, index + 1)}><IconChevronDown aria-hidden="true" /></button>
        </div>}
      </div>
    })}
    <p className="compact-popover__hint">{onNavOrderChange && 'Zum Sortieren ziehen oder die Pfeile nutzen. '}Gilt für beide Menüs dieser Organisation.</p>
  </CompactPopover>
  return { onContextMenu, menu }
}

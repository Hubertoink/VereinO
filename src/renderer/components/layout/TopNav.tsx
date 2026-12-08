import React from 'react'
import { navItems } from '../../utils/navItems'
import { AiNavButtonFace } from './AiNavButtonFace'
import { getNavIcon } from '../../utils/navIcons'
import type { NavItem, NavKey } from '../../utils/navItems'
import { useNavigationMenu, type NavigationMenuProps } from './useNavigationMenu'

interface TopNavProps extends NavigationMenuProps {
  activePage: NavKey
  onNavigate: (page: NavKey) => void
  navIconColorMode: 'color' | 'mono'
  openBankImportsCount?: number
  openInvoicesCount?: number
  dueMembershipFeesCount?: number
  dueRecurringBookingsCount?: number
  showBadges?: boolean
  items?: NavItem[]
  aiBusy?: boolean
}

export function TopNav({ activePage, onNavigate, navIconColorMode, openBankImportsCount = 0, openInvoicesCount = 0, dueMembershipFeesCount = 0, dueRecurringBookingsCount = 0, showBadges = true, items = navItems, aiBusy = false, ...menuProps }: TopNavProps) {
  const navigationMenu = useNavigationMenu({ ...menuProps, navIconColorMode })
  return (
    <nav aria-label="Hauptmenü (oben)" className="top-nav" onContextMenu={navigationMenu.onContextMenu}>
      {navigationMenu.menu}
      {items.map((item, idx) => {
        const isActive = activePage === item.key
        const isAiRunning = aiBusy && item.key === 'KI'
        const colorClass = navIconColorMode === 'color' ? `icon-color-${item.key}` : ''
        const showDividerBefore = idx > 0 && item.group !== items[idx - 1]?.group
        
        // Determine badge count based on nav item
        let badgeCount = 0
        if (item.key === 'Bankimport') badgeCount = openBankImportsCount
        if (item.key === 'Verbindlichkeiten') badgeCount = openInvoicesCount
        if (item.key === 'Mitglieder') badgeCount = dueMembershipFeesCount
        if (item.key === 'Dauerbuchungen') badgeCount = dueRecurringBookingsCount
        
        const showBadge = showBadges && badgeCount > 0
        const badgeText = badgeCount > 99 ? '99+' : String(badgeCount)
        
        return (
          <React.Fragment key={item.key}>
            {showDividerBefore && (
              <span className="divider-v" aria-hidden="true" />
            )}
            <button
              className={`btn ghost nav-btn has-tooltip no-drag ${isActive ? 'active' : ''} ${isAiRunning ? 'ai-nav-running' : ''}`}
              data-shortcut-nav={item.key}
              onClick={() => onNavigate(item.key)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={isAiRunning ? `${item.label}: Anfrage läuft` : item.label}
              data-tooltip={item.label}
            >
              {item.key === 'KI' ? <AiNavButtonFace running={isAiRunning} compact /> : (
                <span className={`icon-wrapper ${colorClass}`.trim()}>{getNavIcon(item.key)}</span>
              )}
              {showBadge && (
                <span className="nav-badge" aria-label={`${badgeCount} offen`}>{badgeText}</span>
              )}
            </button>
          </React.Fragment>
        )
      })}
    </nav>
  )
}

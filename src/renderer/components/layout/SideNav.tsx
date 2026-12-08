import React, { useEffect, useId, useState } from 'react'
import { navItems } from '../../utils/navItems'
import { AiNavButtonFace } from './AiNavButtonFace'
import { getNavIcon } from '../../utils/navIcons'
import type { NavItem, NavKey } from '../../utils/navItems'
import { IconChevronDown, IconChevronRight, IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from '@tabler/icons-react'
import { SidebarAccounts } from './SidebarAccounts'
import { SidebarRecentAssignments, type SidebarAssignmentKind } from './SidebarRecentAssignments'
import { SidebarBankImports } from './SidebarBankImports'
import { SidebarMemberGroups } from './SidebarMemberGroups'
import { SidebarMembershipFees } from './SidebarMembershipFees'
import type { NavigationMenuProps } from './useNavigationMenu'
import { useUpdateNotice } from '../../context/UpdateNoticeContext'

const sectionsStorageKey = 'ui.sidebarSectionsCollapsed'
function readCollapsedSections(): Partial<Record<NavKey, boolean>> {
  try {
    const saved = JSON.parse(localStorage.getItem(sectionsStorageKey) || 'null')
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return Object.fromEntries(Object.entries(saved).filter(([, value]) => typeof value === 'boolean'))
    }
    return { Buchungen: localStorage.getItem('ui.sidebarAccountsExpanded') === 'false' }
  } catch { return {} }
}

// Keep the contents alive until the closing transition finishes. Mount on demand
// so an initially collapsed sidebar does not load hidden account/assignment data.
function SidebarSection({ id, open, children }: { id: string; open: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(open)
  useEffect(() => {
    if (open) { setMounted(true); return }
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240
    const timer = window.setTimeout(() => setMounted(false), delay)
    return () => window.clearTimeout(timer)
  }, [open])
  return <div id={id} className={`sidebar-section${open && mounted ? ' sidebar-section--open' : ''}`} aria-hidden={!open} ref={element => { if (element) element.inert = !open }}>
    <div className="sidebar-section-clip"><div className="sidebar-section-content">{mounted && children}</div></div>
  </div>
}

export interface SideNavProps extends NavigationMenuProps {
  globalSearch?: (collapsed: boolean, dismissSidebar: () => void) => React.ReactNode
  dismissSidebar?: () => void
  workYearControl?: (collapsed: boolean) => React.ReactNode
  footerActions?: React.ReactNode
  activePage: NavKey
  onNavigate: (page: NavKey) => void
  navIconColorMode: 'color' | 'mono'
  collapsed: boolean
  onToggleCollapse?: () => void
  openBankImportsCount?: number
  openInvoicesCount?: number
  dueMembershipFeesCount?: number
  dueRecurringBookingsCount?: number
  showBadges?: boolean
  items?: NavItem[]
  aiBusy?: boolean
  selectedAccountId?: number | null
  onSelectAccount?: (id: number) => void
  onSelectAssignment?: (kind: SidebarAssignmentKind, id: number) => void
  onSelectBankAccount?: (id: number) => void
  onSelectMemberGroup?: (id: number) => void
  onSelectMembershipFees?: () => void
  appVersion?: string
  onOpenChangelog?: () => void
}

export function SideNav({ globalSearch, dismissSidebar, workYearControl, footerActions, activePage, onNavigate, navIconColorMode, collapsed, onToggleCollapse, openBankImportsCount = 0, openInvoicesCount = 0, dueMembershipFeesCount = 0, dueRecurringBookingsCount = 0, showBadges = true, items = navItems, aiBusy = false, selectedAccountId, onSelectAccount, onSelectAssignment, onSelectBankAccount, onSelectMembershipFees, onSelectMemberGroup, appVersion, onOpenChangelog }: SideNavProps) {
  const [closedSections, setClosedSections] = useState(readCollapsedSections)
  const { version: updateVersion } = useUpdateNotice()
  const versionDescription = `Version ${appVersion}${updateVersion ? ` · Update ${updateVersion} verfügbar` : ''} · Changelog anzeigen`
  const sectionId = useId()
  useEffect(() => {
    try { localStorage.setItem(sectionsStorageKey, JSON.stringify(closedSections)) } catch { /* Optional layout preference. */ }
  }, [closedSections])
  const lastItem = items[items.length - 1]
  const footerItem = lastItem?.group === 'system' ? lastItem : undefined
  const mainItems = footerItem ? items.slice(0, -1) : items
  const renderItem = (item: NavItem) => {
    const isActive = activePage === item.key
    const isAiRunning = aiBusy && item.key === 'KI'
    const badgeCount = item.key === 'Bankimport' ? openBankImportsCount : item.key === 'Verbindlichkeiten' ? openInvoicesCount : item.key === 'Mitglieder' ? dueMembershipFeesCount : item.key === 'Dauerbuchungen' ? dueRecurringBookingsCount : 0
    const hasContents = !!(item.key === 'Buchungen' && onSelectAccount || item.key === 'Bankimport' && onSelectBankAccount || item.key === 'Mitglieder' && onSelectMembershipFees || (item.key === 'Budgets' || item.key === 'Zweckbindungen') && onSelectAssignment)
    const expanded = !closedSections[item.key]
    const contentId = `${sectionId}-${item.key}`
    const toggleLabel = `${item.label}: Inhalte ${expanded ? 'einklappen' : 'ausklappen'}`
    return <React.Fragment key={item.key}>
      <div className={`sidebar-nav-item${!collapsed && hasContents ? ' sidebar-nav-item--with-content' : ''}`}>
      <button type="button" className={`btn ghost nav-btn side-nav-btn ${collapsed ? 'has-tooltip tooltip-right' : ''} ${isActive ? 'active' : ''} ${isAiRunning ? 'ai-nav-running' : ''}`} data-shortcut-nav={item.key} onClick={() => onNavigate(item.key)} aria-current={isActive ? 'page' : undefined} aria-label={`${item.label}${isAiRunning ? ': Anfrage läuft' : ''}${showBadges && badgeCount > 0 ? `, ${badgeCount} offen` : ''}`} data-tooltip={item.label} title={collapsed ? item.label : undefined}>
        {item.key === 'KI' ? <AiNavButtonFace running={isAiRunning} compact={collapsed} /> : <>
          <span className={`icon-wrapper ${navIconColorMode === 'color' ? `icon-color-${item.key}` : ''}`}>{getNavIcon(item.key)}</span>
          {!collapsed && <span className="nav-label">{item.label}</span>}
        </>}
        {showBadges && badgeCount > 0 && <span className="nav-badge" aria-hidden="true">{badgeCount > 99 ? '99+' : badgeCount}</span>}
      </button>
      {!collapsed && hasContents && <button type="button" className="sidebar-section-toggle" title={toggleLabel} aria-label={toggleLabel} aria-expanded={expanded} aria-controls={contentId} onClick={() => setClosedSections(current => ({ ...current, [item.key]: expanded }))}>
        {expanded ? <IconChevronDown size={16} aria-hidden="true" /> : <IconChevronRight size={16} aria-hidden="true" />}
      </button>}
      </div>
      {hasContents && <SidebarSection id={contentId} open={!collapsed && expanded}>
        {item.key === 'Buchungen' && onSelectAccount && <SidebarAccounts selectedId={activePage === 'Buchungen' ? selectedAccountId : null} onSelect={onSelectAccount} />}
        {item.key === 'Bankimport' && onSelectBankAccount && <SidebarBankImports onSelect={onSelectBankAccount} />}
        {item.key === 'Mitglieder' && onSelectMembershipFees && <SidebarMembershipFees onSelect={onSelectMembershipFees} />}
        {item.key === 'Mitglieder' && onSelectMemberGroup && <SidebarMemberGroups onSelect={onSelectMemberGroup} />}
        {onSelectAssignment && (item.key === 'Budgets' || item.key === 'Zweckbindungen') && <SidebarRecentAssignments kind={item.key === 'Budgets' ? 'budget' : 'earmark'} onSelect={onSelectAssignment} />}
      </SidebarSection>}
    </React.Fragment>
  }
  return (
    <nav aria-label="Seitenleiste" className={`side-nav ${collapsed ? 'side-nav--collapsed' : 'side-nav--expanded'}`}>
      <button type="button" className="btn ghost sidebar-toggle" onClick={onToggleCollapse} aria-label={collapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'} aria-expanded={!collapsed} title={collapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'}>
        {collapsed ? <IconLayoutSidebarLeftExpand size={20} /> : <><span>Navigation</span><IconLayoutSidebarLeftCollapse size={20} /></>}
      </button>
      {globalSearch?.(collapsed, dismissSidebar ?? (() => {}))}
      {workYearControl?.(collapsed)}
      <div className="sidebar-nav-scroll">
        {mainItems.map((item, index) => <React.Fragment key={item.key}>
          {index > 0 && item.group !== mainItems[index - 1].group && <div className="nav-divider" aria-hidden="true" />}
          {renderItem(item)}
        </React.Fragment>)}
      </div>
      <div className="sidebar-nav-footer">
        {footerActions}
        {footerItem && renderItem(footerItem)}
        {appVersion && onOpenChangelog && <button type="button" className={`sidebar-version${updateVersion ? ' sidebar-version--update' : ''}`} onClick={onOpenChangelog} title={versionDescription} aria-label={versionDescription.replaceAll(' · ', ', ')}>{collapsed ? `v${appVersion}` : `VereinO · v${appVersion}`}</button>}
      </div>
    </nav>
  )
}

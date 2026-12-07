import { useState, useEffect } from 'react'
import { SettingsProps, TileKey } from './types'
import { SettingsNav } from './SettingsNav'
import { GeneralPane } from './panes/GeneralPane'
import { WorkflowPane } from './panes/WorkflowPane'
import { TablePane } from './panes/TablePane'
import { StoragePane } from './panes/StoragePane'
import { ImportPane } from './panes/ImportPane'
import { OrgPane } from './panes/OrgPane'
import { CategoriesPane } from './panes/CategoriesPane'
import { DonationsPane } from './panes/DonationsPane'
import { PaymentAccountsPane } from './panes/PaymentAccountsPane'
import { PartiesPane } from './panes/PartiesPane'
import { TagsPane } from './panes/TagsPane'
import { AIPatternsPane } from './panes/AIPatternsPane'
import { CashCheckPane } from './panes/CashCheckPane'
import { YearEndPane } from './panes/YearEndPane'
import { UpdatesPane } from './panes/UpdatesPane'
import { DoclingPane } from './panes/DoclingPane'
import { SettingsAbout } from './SettingsAbout'
import './settings.css'

const VALID_SETTINGS_TILES: readonly TileKey[] = [
  'general',
  'workflow',
  'table',
  'storage',
  'docling',
  'import',
  'org',
  'categories',
  'donations',
  'paymentAccounts',
  'parties',
  'tags',
  'aiPatterns',
  'cashCheck',
  'yearEnd',
  'updates',
  'tutorial',
  'about',
] as const

function normalizeTileKey(value: unknown): TileKey {
  if (typeof value !== 'string') return 'general'
  return (VALID_SETTINGS_TILES as readonly string[]).includes(value) ? (value as TileKey) : 'general'
}

/**
 * SettingsView - Main Settings Container
 * 
 * Refactored from App.tsx to improve maintainability
 * Uses tile-based navigation to switch between settings categories
 * Persists last visited pane in sessionStorage
 */
export function SettingsView(props: SettingsProps) {
  const [activeTile, setActiveTile] = useState<TileKey>(() => {
    try {
      const saved = sessionStorage.getItem('settingsActiveTile')
      return normalizeTileKey(saved)
    } catch {
      return 'general'
    }
  })

  const [appVersion, setAppVersion] = useState<string>('')
  const [orgLogo, setOrgLogo] = useState<string>('')

  useEffect(() => {
    if ((props.organizationProfile === 'NONPROFIT' && activeTile === 'categories')
      || (props.organizationProfile !== 'NONPROFIT' && activeTile === 'donations')) {
      setActiveTile('org')
    }
  }, [activeTile, props.organizationProfile])

  useEffect(() => {
    try {
      sessionStorage.setItem('settingsActiveTile', activeTile)
    } catch {
      // ignore
    }
  }, [activeTile])

  useEffect(() => {
    const selectTile = (event: Event) => {
      const tile = normalizeTileKey((event as CustomEvent<{ tile?: string }>).detail?.tile)
      setActiveTile(tile)
    }
    window.addEventListener('settings:selectTile', selectTile)
    return () => window.removeEventListener('settings:selectTile', selectTile)
  }, [])

  useEffect(() => {
    const target = props.searchTarget
    if (!target) return
    if (activeTile !== target.tile) {
      setActiveTile(target.tile)
      return
    }
    if (target.anchor) {
      const section = document.getElementById(target.anchor)
      section?.focus({ preventScroll: true })
      section?.scrollIntoView({ block: 'start' })
    }
    props.onSearchTargetOpened?.()
  }, [props.searchTarget, props.onSearchTargetOpened, activeTile])

  // Reload logo when navigating away from org pane (in case it was updated)
  useEffect(() => {
    ;(window as any).api?.settings?.get?.({ key: 'org.logoDataUrl' })
      .then((res: any) => setOrgLogo(res?.value || ''))
      .catch(() => {/* ignore */})
  }, [activeTile])

  useEffect(() => {
    ;(window.api as any).app.version()
      .then((res: any) => setAppVersion(res?.version || ''))
      .catch(() => setAppVersion(''))
  }, [])

  return (
    <div className="settings-container">
      <div className="settings-heading">
        <div className="settings-heading-title">
          <SettingsAbout logo={props.appLogo} version={appVersion} />
          <h1>Einstellungen</h1>
        </div>
        {orgLogo && <img src={orgLogo} alt="Vereinslogo" className="settings-heading-logo" />}
      </div>
      
      <SettingsNav openSetupWizard={props.openSetupWizard} active={activeTile} onSelect={setActiveTile} organizationProfile={props.organizationProfile} />
      
      <div className="settings-content settings-unified">
        {activeTile === 'general' && (
          <GeneralPane
            organizationProfile={props.organizationProfile}
            displayDensity={props.displayDensity}
            setDisplayDensity={props.setDisplayDensity}
            sidebarBookingActions={props.sidebarBookingActions}
            setSidebarBookingActions={props.setSidebarBookingActions}
            showFloatingCommands={props.showFloatingCommands}
            setShowFloatingCommands={props.setShowFloatingCommands}
            navLayout={props.navLayout}
            setNavLayout={props.setNavLayout}
            navIconColorMode={props.navIconColorMode}
            setNavIconColorMode={props.setNavIconColorMode}
            colorTheme={props.colorTheme}
            setColorTheme={props.setColorTheme}
            backgroundImage={props.backgroundImage}
            setBackgroundImage={props.setBackgroundImage}
            backgroundImageVisibility={props.backgroundImageVisibility}
            setBackgroundImageVisibility={props.setBackgroundImageVisibility}
            customBackgroundImage={props.customBackgroundImage}
            setCustomBackgroundImage={props.setCustomBackgroundImage}
            glassModals={props.glassModals}
            setGlassModals={props.setGlassModals}
            notify={props.notify}
            openSetupWizard={props.openSetupWizard}
            visibleNavItems={props.visibleNavItems}
            setVisibleNavItems={props.setVisibleNavItems}
          />
        )}
        
        {activeTile === 'workflow' && <WorkflowPane
          bookingView={props.bookingView}
          setBookingView={props.setBookingView}
          showBookingDraftTabs={props.showBookingDraftTabs}
          setShowBookingDraftTabs={props.setShowBookingDraftTabs}
          showBookingEditTabs={props.showBookingEditTabs}
          setShowBookingEditTabs={props.setShowBookingEditTabs}
          bookingEntryPresentation={props.bookingEntryPresentation}
          setBookingEntryPresentation={props.setBookingEntryPresentation}
          allowVoucherDeletion={props.allowVoucherDeletion}
          setAllowVoucherDeletion={props.setAllowVoucherDeletion}
          quickAddAfterSave={props.quickAddAfterSave}
          setQuickAddAfterSave={props.setQuickAddAfterSave}
          notify={props.notify}
        />}

        {activeTile === 'table' && (
          <TablePane
            cols={props.cols}
            setCols={props.setCols}
            order={props.order}
            setOrder={props.setOrder}
            defaultCols={props.defaultCols}
            defaultOrder={props.defaultOrder}
            journalLimit={props.journalLimit}
            setJournalLimit={props.setJournalLimit}
            labelForCol={props.labelForCol}
            allowVoucherDeletion={props.allowVoucherDeletion}
            journalRowStyle={props.journalRowStyle}
            setJournalRowStyle={props.setJournalRowStyle}
            journalRowDensity={props.journalRowDensity}
            setJournalRowDensity={props.setJournalRowDensity}
            dateFmt={props.dateFmt}
            setDateFmt={props.setDateFmt}
          />
        )}
        
        {activeTile === 'storage' && (
          <StoragePane
            notify={props.notify}
            bumpDataVersion={props.bumpDataVersion}
          />
        )}
        
  {activeTile === 'import' && <ImportPane notify={props.notify} />}

  {activeTile === 'org' && <OrgPane notify={props.notify} />}

      {activeTile === 'categories' && <CategoriesPane notify={props.notify} />}

      {activeTile === 'donations' && props.organizationProfile === 'NONPROFIT' && <DonationsPane notify={props.notify}
        receiptToReview={props.donationReceiptToReview} onReceiptOpened={props.onDonationReceiptOpened} />}

      {activeTile === 'paymentAccounts' && (
        <PaymentAccountsPane
          paymentAccounts={props.paymentAccounts}
          setPaymentAccounts={props.setPaymentAccounts}
          notify={props.notify}
          bumpDataVersion={props.bumpDataVersion}
        />
      )}

      {activeTile === 'parties' && <PartiesPane notify={props.notify} />}
        
        {activeTile === 'tags' && (
          <TagsPane
            tagDefs={props.tagDefs}
            setTagDefs={props.setTagDefs}
            notify={props.notify}
            bumpDataVersion={props.bumpDataVersion}
            openTagsManager={props.openTagsManager}
          />
        )}

        {activeTile === 'docling' && <DoclingPane notify={props.notify} />}

        {activeTile === 'aiPatterns' && (
          <AIPatternsPane
            tagDefs={props.tagDefs}
            paymentAccounts={props.paymentAccounts}
            notify={props.notify}
          />
        )}

        {activeTile === 'cashCheck' && (
          <CashCheckPane
            notify={props.notify}
            bumpDataVersion={props.bumpDataVersion}
          />
        )}
        
        {activeTile === 'yearEnd' && (
          <YearEndPane
            notify={props.notify}
            bumpDataVersion={props.bumpDataVersion}
          />
        )}

        {activeTile === 'updates' && <UpdatesPane notify={props.notify} />}
      </div>
    </div>
  )
}

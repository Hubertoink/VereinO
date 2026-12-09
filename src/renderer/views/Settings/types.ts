/**
 * Settings View Types
 * 
 * Central type definitions for the Settings module
 */

import type { NavKey } from '../../utils/navItems'
import type { OpeningAllocation } from '../../../../shared/accountOpening'
import type { DonationReceiptDraft } from '../../../../shared/donationReceiptDraft'
import type {
  BackgroundImage,
  DisplayDensity,
  BookingEntryPresentation,
  JournalRowDensity,
  JournalRowStyle,
  NavIconColorMode,
  NavLayout,
  QuickAddAfterSave
} from '../../context/UIPreferencesContextCore'
import type { ColorTheme } from '../../context/uiTheme'
import type { OrganizationProfile } from '../../../../shared/classification'

// ============================================================================
// Navigation & Layout Types
// ============================================================================

export type TileKey =
  | 'workflow'
  | 'general'
  | 'table'
  | 'storage'
  | 'docling'
  | 'import'
  | 'org'
  | 'categories'
  | 'donations'
  | 'paymentAccounts'
  | 'parties'
  | 'tags'
  | 'aiPatterns'
  | 'cashCheck'
  | 'yearEnd'
  | 'updates'
  | 'tutorial' 
  | 'about'

// ============================================================================
// Journal/Table Configuration Types
// ============================================================================

export type DateFmt = 'ISO' | 'PRETTY' | 'DOT'

export type ColKey = 
  | 'actions' 
  | 'date' 
  | 'voucherNo' 
  | 'type' 
  | 'sphere' 
  | 'description' 
  | 'note' 
  | 'earmark' 
  | 'budget' 
  | 'paymentMethod' 
  | 'attachments' 
  | 'net' 
  | 'vat' 
  | 'gross'

// ============================================================================
// Backup & Storage Types
// ============================================================================

export type AutoBackupMode = 'OFF' | 'PROMPT' | 'SILENT'

export interface BackupInfo {
  filePath: string
  size: number
  mtime: number
}

export interface LocationInfo {
  organization: { id: string; name: string } | null
  root: string
  dbPath: string
  filesDir: string
  configuredRoot: string | null
}

export interface RestoreInfo {
  current?: Record<string, number>
  backup?: Record<string, number>
  error?: string
}

// ============================================================================
// Tag Types
// ============================================================================

export interface TagDef {
  id: number
  name: string
  color?: string | null
  usage?: number
}

export interface PaymentAccount {
  id: number
  name: string
  kind: 'CASH' | 'BANK' | 'PAYPAL' | 'CARD' | 'OTHER'
  iban?: string | null
  color?: string | null
  sortOrder: number
  isActive: number
  openingCents?: number | null
  openingDate?: string | null
  openingAllocations?: OpeningAllocation[]
  bookingCount?: number
}

// ============================================================================
// Settings Props (Main Component Interface)
// ============================================================================

export interface SettingsProps {
  donationReceiptToReview?: DonationReceiptDraft | null
  onDonationReceiptOpened?: () => void
  searchTarget?: { tile: TileKey; anchor?: string } | null
  onSearchTargetOpened?: () => void
  appLogo: string
  organizationProfile: OrganizationProfile
  // Table Configuration
  defaultCols: Record<ColKey, boolean>
  defaultOrder: ColKey[]
  cols: Record<ColKey, boolean>
  setCols: (c: Record<ColKey, boolean>) => void
  order: ColKey[]
  setOrder: (o: ColKey[]) => void
  journalLimit: number
  setJournalLimit: (n: number) => void
  labelForCol: (k: string) => string

  // UI Preferences
  dateFmt: DateFmt
  setDateFmt: (f: DateFmt) => void
  sidebarCollapsed: boolean
  setSidebarCollapsed: (b: boolean) => void
  displayDensity: DisplayDensity
  setDisplayDensity: (value: DisplayDensity) => void
  sidebarBookingActions?: boolean
  setSidebarBookingActions?: (value: boolean) => void
  showFloatingCommands: boolean
  setShowFloatingCommands: (value: boolean) => void
  navLayout: NavLayout
  setNavLayout: (v: NavLayout) => void
  navIconColorMode: NavIconColorMode
  setNavIconColorMode: (v: NavIconColorMode) => void
  colorTheme: ColorTheme
  setColorTheme: (v: ColorTheme) => void
  journalRowStyle: JournalRowStyle
  setJournalRowStyle: (v: JournalRowStyle) => void
  journalRowDensity: JournalRowDensity
  setJournalRowDensity: (v: JournalRowDensity) => void
  backgroundImage: BackgroundImage
  setBackgroundImage: (v: BackgroundImage) => void
  backgroundImageVisibility: number
  setBackgroundImageVisibility: (v: number) => void
  customBackgroundImage: string | null
  setCustomBackgroundImage: (v: string | null) => void
  glassModals: boolean
  setGlassModals: (v: boolean) => void
  bookingView: 'classic' | 'plus'
  setBookingView: (value: 'classic' | 'plus') => void
  showBookingDraftTabs: boolean
  setShowBookingDraftTabs: (v: boolean) => void
  showBookingEditTabs: boolean
  setShowBookingEditTabs: (v: boolean) => void
  bookingEntryPresentation: BookingEntryPresentation
  setBookingEntryPresentation: (v: BookingEntryPresentation) => void
  allowVoucherDeletion: boolean
  setAllowVoucherDeletion: (v: boolean) => void
  quickAddAfterSave: QuickAddAfterSave
  setQuickAddAfterSave: (v: QuickAddAfterSave) => void
  visibleNavItems: NavKey[]
  setVisibleNavItems: (v: NavKey[]) => void

  // Tags
  tagDefs: TagDef[]
  setTagDefs: React.Dispatch<React.SetStateAction<TagDef[]>>
  paymentAccounts: PaymentAccount[]
  setPaymentAccounts: React.Dispatch<React.SetStateAction<PaymentAccount[]>>

  // Callbacks
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
  bumpDataVersion: () => void
  openTagsManager?: () => void
  openSetupWizard?: () => void
}

// ============================================================================
// Pane-specific Props
// ============================================================================

export interface GeneralPaneProps {
  organizationProfile: OrganizationProfile
  displayDensity: DisplayDensity
  setDisplayDensity: (value: DisplayDensity) => void
  sidebarBookingActions?: boolean
  setSidebarBookingActions?: (value: boolean) => void
  showFloatingCommands: boolean
  setShowFloatingCommands: (value: boolean) => void
  navLayout: NavLayout
  setNavLayout: (v: NavLayout) => void
  navIconColorMode: NavIconColorMode
  setNavIconColorMode: (v: NavIconColorMode) => void
  colorTheme: ColorTheme
  setColorTheme: (v: ColorTheme) => void
  backgroundImage: BackgroundImage
  setBackgroundImage: (v: BackgroundImage) => void
  backgroundImageVisibility: number
  setBackgroundImageVisibility: (v: number) => void
  customBackgroundImage: string | null
  setCustomBackgroundImage: (v: string | null) => void
  glassModals: boolean
  setGlassModals: (v: boolean) => void
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
  openSetupWizard?: () => void
  visibleNavItems: NavKey[]
  setVisibleNavItems: (v: NavKey[]) => void
}

export interface WorkflowPaneProps {
  bookingView: 'classic' | 'plus'
  setBookingView: (value: 'classic' | 'plus') => void
  showBookingDraftTabs: boolean
  setShowBookingDraftTabs: (v: boolean) => void
  showBookingEditTabs: boolean
  setShowBookingEditTabs: (v: boolean) => void
  bookingEntryPresentation: BookingEntryPresentation
  setBookingEntryPresentation: (v: BookingEntryPresentation) => void
  allowVoucherDeletion: boolean
  setAllowVoucherDeletion: (v: boolean) => void
  quickAddAfterSave: QuickAddAfterSave
  setQuickAddAfterSave: (v: QuickAddAfterSave) => void
  notify: GeneralPaneProps['notify']
}

export interface TablePaneProps {
  journalRowStyle: JournalRowStyle
  setJournalRowStyle: (v: JournalRowStyle) => void
  journalRowDensity: JournalRowDensity
  setJournalRowDensity: (v: JournalRowDensity) => void
  dateFmt: DateFmt
  setDateFmt: (v: DateFmt) => void
  cols: Record<ColKey, boolean>
  setCols: (c: Record<ColKey, boolean>) => void
  order: ColKey[]
  setOrder: (o: ColKey[]) => void
  defaultCols: Record<ColKey, boolean>
  defaultOrder: ColKey[]
  journalLimit: number
  setJournalLimit: (n: number) => void
  labelForCol: (k: string) => string
  allowVoucherDeletion: boolean
}

export interface StoragePaneProps {
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
  bumpDataVersion: () => void
}

export interface TagsPaneProps {
  tagDefs: TagDef[]
  setTagDefs: React.Dispatch<React.SetStateAction<TagDef[]>>
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
  bumpDataVersion: () => void
  openTagsManager?: () => void
}

export interface PaymentAccountsPaneProps {
  paymentAccounts: PaymentAccount[]
  setPaymentAccounts: React.Dispatch<React.SetStateAction<PaymentAccount[]>>
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
  bumpDataVersion: () => void
}

export interface OrgPaneProps {
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
}

export interface YearEndPaneProps {
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
  bumpDataVersion: () => void
}

export interface CashCheckPaneProps {
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
  bumpDataVersion: () => void
}

export interface ImportPaneProps {
  notify: (type: 'success' | 'error' | 'info', text: string, ms?: number, action?: { label: string; onClick: () => void }) => void
}

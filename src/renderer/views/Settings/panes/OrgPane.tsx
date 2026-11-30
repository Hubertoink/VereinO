import { SettingsPageHeader, SettingsSection } from '../components'
import WorkYearSettings from '../components/WorkYearSettings'
import { switchOrganizationWithTransition } from '../../../utils/organizationTransition'
import React from 'react'
import { OrgPaneProps } from '../types'
import ConfirmSwitchOrgModal from '../../../components/modals/ConfirmSwitchOrgModal'
import NewOrgModal from '../../../components/modals/NewOrgModal'
import TaxExemptionModal from '../../../components/modals/TaxExemptionModal'
import type { TaxExemptionCertificate } from '../../../../../shared/types'
import type { ClassificationValue, OrganizationProfile } from '../../../../../shared/classification'
import { addDataChangedListener, dispatchDataChanged } from '../../../utils/refresh'
import { IconBuilding, IconTags } from '@tabler/icons-react'

interface ActiveOrg {
  id: string
  name: string
  dbRoot: string
}

/**
 * OrgPane - Organization Settings
 * 
 * Handles:
 * - Organization name (for active organization in switcher)
 * - Organization display name (org.name setting)
 * - Cashier name
 * - Tax Exemption Certificate (Steuerbefreiungsbescheid)
 */
export function OrgPane({ notify }: OrgPaneProps) {
  const logoInputRef = React.useRef<HTMLInputElement | null>(null)
  // Active organization (for the switcher)
  const [activeOrg, setActiveOrg] = React.useState<ActiveOrg | null>(null)
  const [activeOrgName, setActiveOrgName] = React.useState<string>('')
  const [savingOrg, setSavingOrg] = React.useState(false)
  const [showNewOrgModal, setShowNewOrgModal] = React.useState(false)
  const [showConfirmSwitch, setShowConfirmSwitch] = React.useState<null | { id: string; name: string }>(null)
  const [switchingOrg, setSwitchingOrg] = React.useState(false)
  
  // Organization display settings
  const [orgName, setOrgName] = React.useState<string>('')
  const [orgAddress, setOrgAddress] = React.useState<string>('')
  const [cashier, setCashier] = React.useState<string>('')
  const [orgLogoDataUrl, setOrgLogoDataUrl] = React.useState<string>('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string>('')
  const [showTaxExemptionModal, setShowTaxExemptionModal] = React.useState(false)
  const [taxCertificate, setTaxCertificate] = React.useState<TaxExemptionCertificate | null>(null)
  const [profile, setProfile] = React.useState<OrganizationProfile | null>(null)
  const [categories, setCategories] = React.useState<ClassificationValue[]>([])
  const [newCategoryName, setNewCategoryName] = React.useState('')
  const [categoryBusy, setCategoryBusy] = React.useState(false)
  const [editingCategoryId, setEditingCategoryId] = React.useState<number | null>(null)
  const [editingCategoryName, setEditingCategoryName] = React.useState('')
  const [canChangeProfile, setCanChangeProfile] = React.useState<boolean | null>(null)
  const [profileChangeBusy, setProfileChangeBusy] = React.useState(false)

  async function loadTaxCertificate() {
    try {
      const res = await (window as any).api?.taxExemption?.get?.()
      setTaxCertificate(res?.certificate || null)
    } catch (e: any) {
      console.error('Error loading tax certificate:', e)
    }
  }

  async function loadActiveOrg() {
    try {
      const res = await (window as any).api?.organizations?.active?.()
      if (res?.organization) {
        setActiveOrg(res.organization)
        setActiveOrgName(res.organization.name || '')
      }
    } catch (e: any) {
      console.error('Error loading active organization:', e)
    }
  }

  async function loadPrimaryClassifications() {
    try {
      const res = await (window as any).api?.classifications?.primary?.list?.()
      if (!res) return
      setCanChangeProfile(res.canChangeProfile === true)
      setProfile(res.profile || null)
      setCategories(res.values || [])
    } catch (e: any) {
      setCanChangeProfile(null)
      console.error('Error loading classifications:', e)
    }
  }

  React.useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const on = await (window as any).api?.settings?.get?.({ key: 'org.name' })
        const oa = await (window as any).api?.settings?.get?.({ key: 'org.address' })
        const cn = await (window as any).api?.settings?.get?.({ key: 'org.cashier' })
        const logo = await (window as any).api?.settings?.get?.({ key: 'org.logoDataUrl' })
        if (!cancelled) {
          setOrgName((on?.value as any) || '')
          setOrgAddress((oa?.value as any) || '')
          setCashier((cn?.value as any) || '')
          setOrgLogoDataUrl((logo?.value as any) || '')
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || String(e))
      }
    }
    load()
    loadTaxCertificate()
    loadActiveOrg()
    loadPrimaryClassifications()
    return () => { cancelled = true }
  }, [])

  React.useEffect(() => addDataChangedListener(
    ['vouchers', 'budgets', 'invoices', 'recurring-bookings', 'settings', 'organizations'],
    () => { void loadPrimaryClassifications() }
  ), [])

  async function saveOrgName() {
    if (!activeOrg || !activeOrgName.trim()) return
    setSavingOrg(true)
    try {
      await (window as any).api?.organizations?.rename?.({ orgId: activeOrg.id, name: activeOrgName.trim() })
      notify('success', 'Organisationsname geändert')
      await loadActiveOrg()
      dispatchDataChanged(['organizations', 'settings'])
    } catch (e: any) {
      notify('error', e?.message || String(e))
    } finally { setSavingOrg(false) }
  }

  async function handleOrgCreated(org: { id: string; name: string }) {
    setShowNewOrgModal(false)
    dispatchDataChanged(['organizations', 'settings'])
    await loadActiveOrg()
    setShowConfirmSwitch(org)
  }

  async function switchToCreatedOrg() {
    if (!showConfirmSwitch || switchingOrg) return
    setSwitchingOrg(true)
    try {
      await switchOrganizationWithTransition(showConfirmSwitch)
    } catch (e: any) {
      notify('error', e?.message || 'Wechsel fehlgeschlagen')
      setSwitchingOrg(false)
      setShowConfirmSwitch(null)
    }
  }

  async function save() {
    setBusy(true)
    setError('')
    try {
      await (window as any).api?.settings?.set?.({ key: 'org.name', value: orgName })
      await (window as any).api?.settings?.set?.({ key: 'org.address', value: orgAddress })
      await (window as any).api?.settings?.set?.({ key: 'org.cashier', value: cashier })
      await (window as any).api?.settings?.set?.({ key: 'org.logoDataUrl', value: orgLogoDataUrl || null })
      notify('success', 'Einstellungen gespeichert')
      dispatchDataChanged(['organizations', 'settings'])
    } catch (e: any) {
      setError(e?.message || String(e))
      notify('error', e?.message || String(e))
    } finally { setBusy(false) }
  }

  async function handleLogoUpload(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('error', 'Bitte ein Bild für das Logo auswählen')
      return
    }
    const maxBytes = 2 * 1024 * 1024
    if (file.size > maxBytes) {
      notify('error', 'Logo ist zu groß (max. 2 MB)')
      return
    }
    try {
      const reader = new FileReader()
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onerror = () => reject(reader.error)
        reader.onload = () => resolve(String(reader.result || ''))
        reader.readAsDataURL(file)
      })
      setOrgLogoDataUrl(dataUrl)
    } catch (e: any) {
      notify('error', e?.message || String(e))
    } finally {
      ev.target.value = ''
    }
  }

  async function createCategory() {
    const name = newCategoryName.trim()
    if (!name || categoryBusy) return
    setCategoryBusy(true)
    try {
      await (window as any).api?.classifications?.primary?.create?.({ name })
      setNewCategoryName('')
      await loadPrimaryClassifications()
      notify('success', `Kategorie „${name}“ angelegt`)
      dispatchDataChanged(['settings'])
    } catch (e: any) {
      notify('error', e?.message || String(e))
    } finally {
      setCategoryBusy(false)
    }
  }

  async function updateCategory(id: number, patch: { name?: string; isActive?: boolean }) {
    if (categoryBusy) return
    setCategoryBusy(true)
    try {
      await (window as any).api?.classifications?.primary?.update?.({ id, ...patch })
      setEditingCategoryId(null)
      setEditingCategoryName('')
      await loadPrimaryClassifications()
      notify('success', patch.isActive === false ? 'Kategorie archiviert' : patch.isActive === true ? 'Kategorie reaktiviert' : 'Kategorie umbenannt')
      dispatchDataChanged(['settings'])
    } catch (e: any) {
      notify('error', e?.message || String(e))
    } finally {
      setCategoryBusy(false)
    }
  }

  async function changeOrganizationProfile(nextProfile: OrganizationProfile) {
    if (profileChangeBusy || !canChangeProfile || nextProfile === profile) return
    setProfileChangeBusy(true)
    try {
      await (window as any).api?.classifications?.profile?.update?.({ profile: nextProfile })
      notify('success', 'Organisationsprofil geändert. Die Ansicht wird neu geladen.')
      window.setTimeout(() => window.location.reload(), 400)
    } catch (e: any) {
      notify('error', e?.message || String(e))
      setProfileChangeBusy(false)
      await loadPrimaryClassifications()
    }
  }

  return (
    <div className="settings-page settings-org-pane">
      <SettingsPageHeader title="Organisation" description="Verwalte Organisationsprofil, Angaben für Exporte und hinterlegte Dokumente." meta="Formulare werden über die jeweilige Aktion gespeichert." />
      {/* Active Organization Name (for switcher) */}
      {activeOrg && (
        <section className="settings-org-section">
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
            <div>
              <strong><IconBuilding size={16} aria-hidden="true" /> Aktive Organisation</strong>
              <div className="helper">Name der Organisation im Organisations-Wechsler</div>
            </div>
            <button className="btn" type="button" onClick={() => setShowNewOrgModal(true)}>
              + Neue Organisation
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, maxWidth: 400 }}>
            <div className="field" style={{ flex: 1 }}>
              <label>Organisationsname</label>
              <input 
                className="input" 
                value={activeOrgName} 
                onChange={(e) => setActiveOrgName(e.target.value)} 
                placeholder="z. B. Hauptverein" 
              />
            </div>
            <button 
              className="btn" 
              disabled={savingOrg || !activeOrgName.trim() || activeOrgName === activeOrg.name} 
              onClick={saveOrgName}
            >
              Umbenennen
            </button>
          </div>
        </section>
      )}

      <div className="settings-org-section settings-org-profile" style={{ paddingBottom: 16, borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <strong>{profile === 'GENERAL' ? <><IconTags size={16} aria-hidden="true" /> Allgemeine Budgetverwaltung</> : <><IconBuilding size={16} aria-hidden="true" /> Gemeinnützige Organisation</>}</strong>
          <div className="helper" style={{ marginTop: 4 }}>
            {profile === 'GENERAL'
              ? 'Buchungen werden mit frei angelegten Kategorien gegliedert.'
              : 'Buchungen werden mit den vier steuerlichen Sphären gegliedert.'}
          </div>
          <div id="profile-change-hint" className="helper" style={{ marginTop: 4 }}>
            {canChangeProfile === false
              ? 'Ein Profilwechsel ist nicht möglich, da bereits Finanzdaten vorhanden sind.'
              : canChangeProfile === null
                ? 'Die Verfügbarkeit des Profilwechsels wird geprüft.'
                : 'Das Profil kann nur geändert werden, solange keine Finanzdaten vorhanden sind.'}
          </div>
        </div>
        <button
          className="btn"
          type="button"
          disabled={profileChangeBusy || !profile || !canChangeProfile}
          style={{ opacity: profileChangeBusy || !profile || !canChangeProfile ? 0.5 : 1, cursor: profileChangeBusy || !profile || !canChangeProfile ? 'not-allowed' : undefined }}
          aria-describedby="profile-change-hint"
          onClick={() => changeOrganizationProfile(profile === 'GENERAL' ? 'NONPROFIT' : 'GENERAL')}
        >
          {profileChangeBusy ? 'Ändere…' : profile === 'GENERAL' ? 'Zu Verein wechseln' : 'Zu Budgetverwaltung wechseln'}
        </button>
      </div>

      {profile === 'GENERAL' && <WorkYearSettings />}
      {profile === 'GENERAL' && (
        <div style={{ paddingBottom: 16, borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div><strong><IconTags size={16} aria-hidden="true" /> Kategorien</strong><div className="helper">Kategorien, Farben und Zeichen werden in einem eigenen Bereich verwaltet.</div></div>
          <button className="btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent('settings:selectTile', { detail: { tile: 'categories' } }))}>Kategorien verwalten</button>
        </div>
      )}

      {false && profile === 'GENERAL' && (
        <div style={{ paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
          <div style={{ marginBottom: 10 }}>
            <strong><IconTags size={16} aria-hidden="true" /> Kategorien</strong>
            <div className="helper">Kategorien sind die verpflichtende Hauptgliederung deiner Buchungen.</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'end', maxWidth: 520 }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="new-primary-category">Neue Kategorie</label>
              <input
                id="new-primary-category"
                className="input"
                value={newCategoryName}
                disabled={categoryBusy}
                onChange={(event) => setNewCategoryName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    createCategory()
                  }
                }}
                placeholder="z. B. Material, Vertrieb oder Projekt A"
              />
            </div>
            <button className="btn primary" type="button" disabled={!newCategoryName.trim() || categoryBusy} onClick={createCategory}>
              Hinzufügen
            </button>
          </div>
          <div style={{ display: 'grid', gap: 6, marginTop: 12, maxWidth: 640 }}>
            {categories.length === 0 ? (
              <div className="helper">Noch keine Kategorien angelegt.</div>
            ) : categories.map((category) => (
              <div
                key={category.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
                  border: '1px solid var(--border)', borderRadius: 7,
                  opacity: category.isActive ? 1 : 0.6
                }}
              >
                {editingCategoryId === category.id ? (
                  <input
                    className="input"
                    value={editingCategoryName}
                    disabled={categoryBusy}
                    onChange={(event) => setEditingCategoryName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') updateCategory(category.id, { name: editingCategoryName })
                      if (event.key === 'Escape') setEditingCategoryId(null)
                    }}
                    autoFocus
                  />
                ) : (
                  <span style={{ flex: 1 }}>{category.name}</span>
                )}
                <span className="helper">{category.isActive ? 'Aktiv' : 'Archiviert'}</span>
                {editingCategoryId === category.id ? (
                  <>
                    <button className="btn" type="button" disabled={!editingCategoryName.trim() || categoryBusy} onClick={() => updateCategory(category.id, { name: editingCategoryName })}>Speichern</button>
                    <button className="btn" type="button" disabled={categoryBusy} onClick={() => setEditingCategoryId(null)}>Abbrechen</button>
                  </>
                ) : (
                  <>
                    <button className="btn" type="button" disabled={categoryBusy} onClick={() => {
                      setEditingCategoryId(category.id)
                      setEditingCategoryName(category.name)
                    }}>Umbenennen</button>
                    <button className="btn" type="button" disabled={categoryBusy} onClick={() => updateCategory(category.id, { isActive: !category.isActive })}>
                      {category.isActive ? 'Archivieren' : 'Reaktivieren'}
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <SettingsSection title="Angaben für Anzeige und Exporte" description="Diese Angaben erscheinen in der Titelleiste und in Exporten. Änderungen anschließend speichern.">
      {error && <div style={{ color: 'var(--danger)' }}>{error}</div>}
      <div className="row">
        <div className="field">
          <label>{profile === 'GENERAL' ? 'Vollständiger Organisationsname' : 'Vollständiger Vereinsname'}</label>
          <input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder={profile === 'GENERAL' ? 'z. B. Musterbetrieb GmbH' : 'z. B. Förderverein Muster e.V.'} />
        </div>
        <div className="field">
          <label>Name (Kassier)</label>
          <input className="input" value={cashier} onChange={(e) => setCashier(e.target.value)} placeholder="z. B. Max Mustermann" />
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label>{profile === 'GENERAL' ? 'Anschrift Organisation' : 'Anschrift Verein'}</label>
          <textarea
            className="input"
            value={orgAddress}
            onChange={(e) => setOrgAddress(e.target.value)}
            placeholder="Straße Hausnummer&#10;PLZ Ort"
            rows={3}
          />
        </div>
        <div className="field">
          <label>Logo (optional)</label>
          <div className="flex gap-8 items-center">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              aria-label="Logo auswählen"
              title="Logo auswählen"
              hidden
            />
            <button className="btn" onClick={() => logoInputRef.current?.click()}>VereinO Datei auswählen</button>
            {orgLogoDataUrl ? (
              <button className="btn" onClick={() => setOrgLogoDataUrl('')}>Logo entfernen</button>
            ) : null}
          </div>
          {orgLogoDataUrl ? (
            <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 112,
                  height: 88,
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  backgroundColor: 'color-mix(in oklab, var(--surface) 78%, transparent)',
                  backgroundImage: `
                    linear-gradient(45deg, color-mix(in oklab, var(--text) 10%, transparent) 25%, transparent 25%),
                    linear-gradient(-45deg, color-mix(in oklab, var(--text) 10%, transparent) 25%, transparent 25%),
                    linear-gradient(45deg, transparent 75%, color-mix(in oklab, var(--text) 10%, transparent) 75%),
                    linear-gradient(-45deg, transparent 75%, color-mix(in oklab, var(--text) 10%, transparent) 75%)
                  `,
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
                  backgroundSize: '16px 16px',
                  display: 'grid',
                  placeItems: 'center',
                  padding: 10
                }}
              >
                <img
                  src={orgLogoDataUrl}
                  alt="Hinterlegtes Organisationslogo"
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
              </div>
              <div className="helper">Logo hinterlegt</div>
            </div>
          ) : (
            <div className="helper" style={{ marginTop: 6 }}>Kein Logo hinterlegt</div>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button className="btn primary" disabled={busy} onClick={save}>Speichern</button>
      </div>

      </SettingsSection>

      {/* Tax Exemption Certificate Section */}
      {profile !== 'GENERAL' && <div className="settings-org-section">
        <div style={{ marginBottom: 12 }}>
          <h3>Steuerbefreiungsbescheid</h3>
          <div className="helper">Gemeinnützigkeitsbescheid für Spendenbescheinigungen hinterlegen</div>
        </div>

        {taxCertificate ? (
          <div
            style={{
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 16,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'color-mix(in oklab, var(--accent) 5%, transparent)'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 'calc(20px * var(--ui-symbol-scale))' }}>📎</span>
                <strong>{taxCertificate.fileName}</strong>
              </div>
              <div className="helper">
                Hochgeladen: {new Date(taxCertificate.uploadDate).toLocaleDateString('de-DE')}
                {taxCertificate.validFrom && taxCertificate.validUntil && (
                  <> · Gültig: {new Date(taxCertificate.validFrom).toLocaleDateString('de-DE')} bis{' '}
                    {new Date(taxCertificate.validUntil).toLocaleDateString('de-DE')}</>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn"
                onClick={() => setShowTaxExemptionModal(true)}
              >
                Ansehen
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              border: '2px dashed var(--border)',
              borderRadius: 8,
              padding: 24,
              textAlign: 'center',
              color: 'var(--text-dim)'
            }}
          >
            <div style={{ marginBottom: 12 }}>Kein Bescheid hinterlegt</div>
            <button
              className="btn primary"
              onClick={() => setShowTaxExemptionModal(true)}
            >
              + Bescheid hochladen
            </button>
          </div>
        )}
      </div>}

      {/* Modal */}
      {showTaxExemptionModal && (
        <TaxExemptionModal
          onClose={() => setShowTaxExemptionModal(false)}
          onSaved={() => {
            loadTaxCertificate()
            notify('success', 'Steuerbefreiungsbescheid aktualisiert')
          }}
        />
      )}

      {showNewOrgModal && (
        <NewOrgModal
          onClose={() => setShowNewOrgModal(false)}
          onCreated={handleOrgCreated}
          notify={notify}
        />
      )}

      {showConfirmSwitch && (
        <ConfirmSwitchOrgModal
          orgName={showConfirmSwitch.name}
          onConfirm={switchToCreatedOrg}
          onCancel={() => {
            if (!switchingOrg) setShowConfirmSwitch(null)
          }}
        />
      )}
    </div>
  )
}

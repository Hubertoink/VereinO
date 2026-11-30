import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { addDataChangedListener, dispatchDataChanged } from '../utils/refresh'
import { readWorkYearSettings, workYearOptions, workYearSettingsKey, type WorkYearSettings } from '../utils/workYear'
import { WorkYearContext, type WorkYear } from './WorkYearContext'

const defaults = readWorkYearSettings(null)

export function WorkYearProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState({ settings: defaults, available: false, ready: false, loaded: false, organizationId: '', years: [] as number[], error: '' })
  const [saving, setSaving] = useState(false)
  const stateRef = useRef(state)
  stateRef.current = state
  const generation = useRef(0)
  const saveInFlight = useRef(false)
  const reload = useCallback(async () => {
    const request = ++generation.current
    try {
      const active = await window.api.organizations.active()
      const id = active.organization?.id || ''
      if (request !== generation.current) return
      if (!id) {
        setState({ settings: readWorkYearSettings(null), available: false, ready: true, loaded: true, organizationId: '', years: [], error: '' })
        return
      }
      if (stateRef.current.organizationId !== id) setState({ settings: readWorkYearSettings(null), available: false, ready: false, loaded: false, organizationId: id, years: [], error: '' })
      const [profile, config, bookings, budgets] = await Promise.all([
        window.api.classifications.primary.list(), window.api.settings.get({ key: workYearSettingsKey }),
        window.api.reports.years(), window.api.budgets.list({ includeArchived: true })
      ])
      if (request !== generation.current) return
      setState({ settings: readWorkYearSettings(config.value), available: profile.profile === 'GENERAL', ready: true, loaded: true, organizationId: id, years: [...bookings.years, ...budgets.rows.map(row => row.year)], error: '' })
    } catch {
      if (request === generation.current) setState(current => ({ ...current, ready: true, error: 'Arbeitsjahr konnte nicht geladen werden.' }))
    }
  }, [])
  useEffect(() => {
    void reload()
    const off = window.api.organizations.onSwitched(() => {
      generation.current++
      setState({ settings: readWorkYearSettings(null), available: false, ready: false, loaded: false, organizationId: '', years: [], error: '' })
      void reload()
    })
    const offData = addDataChangedListener(['settings', 'budgets', 'organizations'], () => { if (!saveInFlight.current) void reload() })
    return () => { generation.current++; off?.(); offData() }
  }, [reload])
  const update = useCallback(async (change: Partial<WorkYearSettings>) => {
    const current = stateRef.current
    if (!current.ready || !current.available || saveInFlight.current) return
    saveInFlight.current = true; setSaving(true)
    const request = ++generation.current
    try {
      const active = await window.api.organizations.active()
      if (active.organization?.id !== current.organizationId || request !== generation.current) throw new Error('Die Organisation wurde gewechselt. Bitte erneut versuchen.')
      const settings = readWorkYearSettings({ ...current.settings, ...change })
      const result = await window.api.settings.set({ key: workYearSettingsKey, value: settings })
      if (!result.ok) throw new Error('Arbeitsjahr konnte nicht gespeichert werden.')
      if (request === generation.current) setState(previous => ({ ...previous, settings, error: '' }))
      dispatchDataChanged(['settings'])
    } finally { saveInFlight.current = false; setSaving(false) }
  }, [])
  const enabled = state.available && state.settings.enabled
  const activeYear = enabled && !state.settings.showAll ? state.settings.year : undefined
  const value: WorkYear = { ...state.settings, enabled, available: state.available, ready: state.ready, error: state.error, saving,
    activeYear, movementsFrom: activeYear && !state.settings.includePreviousMovements ? `${activeYear}-01-01` : undefined,
    years: workYearOptions(new Date().getFullYear(), state.settings.year, state.years), update, reload: () => void reload() }
  return <WorkYearContext.Provider value={value}>{!state.ready ? <p role="status">Organisation wird geladen …</p> : state.error && !state.loaded ? <div role="alert">{state.error} <button className="btn" onClick={() => void reload()}>Erneut versuchen</button></div> : children}</WorkYearContext.Provider>
}

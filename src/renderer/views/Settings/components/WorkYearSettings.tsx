import { useWorkYear } from '../../../context/WorkYearContext'
import { useToast } from '../../../context/useToast'

export default function WorkYearSettings() {
  const workYear = useWorkYear()
  const { notify } = useToast()
  if (!workYear.ready) return <p role="status">Arbeitsjahr wird geladen …</p>
  if (workYear.error) return <div role="alert">{workYear.error} <button className="btn" onClick={workYear.reload}>Erneut versuchen</button></div>
  if (!workYear.available) return null
  return <section className="settings-org-section">
    <label className="settings-toggle-card">
      <span className="settings-toggle-card__copy"><strong>Mit getrennten Arbeitsjahren arbeiten</strong><span className="helper">Wähle das Arbeitsjahr in der Navigation. Buchungen, Budgets und Auswertungen werden auf dieses Jahr begrenzt. Ein Jahreswechsel übernimmt keine Budgetreste und sperrt keine Buchungen.</span></span>
      <input className="toggle" role="switch" aria-label="Mit getrennten Arbeitsjahren arbeiten" type="checkbox" checked={workYear.enabled} disabled={workYear.saving} onChange={event => void workYear.update({ enabled: event.target.checked, showAll: false }).catch(error => notify('error', String(error.message || error)))} />
    </label>
    {workYear.enabled && <label className="settings-toggle-card">
      <span className="settings-toggle-card__copy"><strong>Kontobewegungen früherer Jahre einbeziehen</strong><span className="helper">Aus: Bestände enthalten den hinterlegten Anfangsbestand und nur Buchungen des Arbeitsjahres. Ein: Frühere Buchungsbewegungen werden fortgeführt. „Alle Jahre anzeigen“ berücksichtigt immer die gesamte Historie.</span></span>
      <input className="toggle" role="switch" aria-label="Kontobewegungen früherer Jahre einbeziehen" type="checkbox" checked={workYear.includePreviousMovements} disabled={workYear.saving} onChange={event => void workYear.update({ includePreviousMovements: event.target.checked }).catch(error => notify('error', String(error.message || error)))} />
    </label>}
  </section>
}

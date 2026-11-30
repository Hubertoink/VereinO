import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconCalendar, IconChevronDown, IconX } from '@tabler/icons-react'
import { useWorkYear } from '../../context/WorkYearContext'
import { useToast } from '../../context/useToast'
import './workYearWidget.css'

export default function WorkYearWidget({ collapsed = false, top = false, onYearEnd }: { collapsed?: boolean; top?: boolean; onYearEnd: () => void }) {
  const workYear = useWorkYear()
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ top: 80, left: 12, maxHeight: 'calc(100dvh - 92px)' })
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const close = () => { setOpen(false); trigger.current?.focus() }
  useEffect(() => { setOpen(false) }, [collapsed, top, workYear.enabled])
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const anchor = trigger.current?.getBoundingClientRect(), box = panel.current?.getBoundingClientRect()
      if (!anchor || !box) return
      const panelTop = anchor.bottom + 8
      setPosition({ left: Math.max(12, Math.min(anchor.left, window.innerWidth - box.width - 12)), top: panelTop, maxHeight: `${Math.max(0, window.innerHeight - panelTop - 12)}px` })
    }
    place()
    panel.current?.querySelector<HTMLSelectElement>('select')?.focus({ preventScroll: true })
    const outside = (event: PointerEvent) => { if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus() }
    }
    const observer = new ResizeObserver(place)
    if (panel.current) observer.observe(panel.current)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true)
    return () => { observer.disconnect(); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, top])
  if (!workYear.enabled || !workYear.ready) return null
  const update = (change: Parameters<typeof workYear.update>[0]) => void workYear.update(change).catch(error => notify('error', String(error.message || error)))
  return <>
    <button ref={trigger} type="button" className={`work-year-widget${collapsed ? ' work-year-widget--collapsed' : ''}${top ? ' work-year-widget--top' : ''}`} aria-expanded={open} aria-haspopup="dialog" aria-label={`Arbeitsjahr ${workYear.year}${workYear.showAll ? ', alle Jahre' : ''}`} title={`Arbeitsjahr ${workYear.year}${workYear.showAll ? ' · Alle Jahre anzeigen' : ''}`} onClick={() => setOpen(value => !value)}>
      <IconCalendar size={19} aria-hidden="true" /><span className="work-year-widget__year">{workYear.year}</span>{!collapsed && <><span className="work-year-widget__label">{workYear.showAll ? 'Alle Jahre' : 'Arbeitsjahr'}</span><IconChevronDown size={15} aria-hidden="true" /></>}
    </button>
    {open && createPortal(<div ref={panel} style={position} className="work-year-panel" role="dialog" aria-label="Arbeitsjahr auswählen" data-shortcut-ignore onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close() }
      if (event.key === 'Tab') {
        const fields = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), input:not(:disabled)') || [])
        const first = fields[0], last = fields[fields.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }}>
      <div className="work-year-panel__heading"><strong>Arbeitsjahr</strong><button className="btn ghost" aria-label="Arbeitsjahr schließen" onClick={close}><IconX size={17} /></button></div>
      {workYear.error && <div role="alert">{workYear.error} <button className="btn" onClick={workYear.reload}>Erneut versuchen</button></div>}
      <label>Jahr<select className="input" value={workYear.year} disabled={workYear.saving} onChange={event => update({ year: Number(event.target.value), showAll: false })}>{workYear.years.map(year => <option key={year} value={year}>{year}</option>)}</select></label>
      <label className="work-year-panel__all">Alle Jahre anzeigen<input className="toggle" role="switch" type="checkbox" checked={workYear.showAll} disabled={workYear.saving} onChange={event => update({ showAll: event.target.checked })} /></label>
      <p className="helper">Hinweis: {workYear.showAll ? 'Auch frühere Jahre sind in den Übersichten sichtbar.' : `Buchungen, Budgets und Auswertungen zeigen ${workYear.year}.`} {workYear.movementsFrom ? 'Bestände enthalten den Anfangsbestand und nur Bewegungen dieses Arbeitsjahres.' : 'Kontobewegungen früherer Jahre werden einbezogen.'}</p>
      <button className="btn" onClick={() => { close(); onYearEnd() }}>Jahresabschluss öffnen</button>
    </div>, document.body)}
  </>
}

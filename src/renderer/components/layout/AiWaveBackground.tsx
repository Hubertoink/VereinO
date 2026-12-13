import { useLayoutEffect, useRef } from 'react'
import { attachWave, type WaveController, type WaveVariant } from './buttonForge/render'

export function AiWaveBackground({ running, compact = false, variant }: {
  running: boolean
  compact?: boolean
  variant: WaveVariant
}) {
  const host = useRef<HTMLSpanElement>(null)
  const controller = useRef<WaveController | null>(null)
  useLayoutEffect(() => {
    const renderer = attachWave(host.current!, compact, variant)
    controller.current = renderer
    return () => { renderer.destroy(); controller.current = null }
  }, [compact, variant])
  useLayoutEffect(() => { controller.current?.setRunning(running) }, [running, compact, variant])
  return <span ref={host} className={variant === 'panel' ? 'ai-panel-art' : 'ai-nav-art'} aria-hidden="true" />
}

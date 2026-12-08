import { AiWaveBackground } from './AiWaveBackground'

export function AiNavButtonFace({ running, compact = false }: { running: boolean; compact?: boolean }) {
  return <>
    <AiWaveBackground running={running} compact={compact} variant="navigation" />
    <span className="ai-nav-spark" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M12 0C13.6 8.6 15.4 10.4 24 12C15.4 13.6 13.6 15.4 12 24C10.4 15.4 8.6 13.6 0 12C8.6 10.4 10.4 8.6 12 0Z" /></svg>
    </span>
    {!compact && <span className="nav-label">KI</span>}
  </>
}

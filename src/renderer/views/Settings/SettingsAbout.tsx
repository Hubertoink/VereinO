import React, { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconBrandGithub, IconListDetails, IconWorld } from '@tabler/icons-react'
import CompactPopover from '../../components/CompactPopover'
import { DeveloperCredit } from '../../components/DeveloperCredit'
import { ChangelogModal } from '../../components/modals/ChangelogModal'

export function SettingsAbout({ logo, version }: { logo: string; version: string }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState<React.ComponentProps<typeof CompactPopover>['anchor'] | null>(null)
  const [showChangelog, setShowChangelog] = useState(false)

  return <>
    <button type="button" ref={trigger} className="settings-about-trigger" title="Über VereinO"
      aria-label="Über VereinO" aria-haspopup="dialog" aria-expanded={Boolean(anchor)}
      onClick={event => {
        const button = event.currentTarget
        const { left, bottom } = button.getBoundingClientRect()
        setAnchor(anchor ? null : { trigger: button, x: left, y: bottom + 6 })
      }}>
      <img src={logo} alt="" width="34" height="34" />
    </button>
    {anchor && <CompactPopover label="Über VereinO" anchor={anchor} onClose={() => setAnchor(null)} className="settings-about">
      <DeveloperCredit showFullName />
      <div className="settings-about-links">
        <a href="https://github.com/Hubertoink/VereinO" target="_blank" rel="noreferrer"><IconBrandGithub size={16} aria-hidden="true" /> GitHub-Repository</a>
        <a href="http://vereino.stato-okja.de/" target="_blank" rel="noreferrer"><IconWorld size={16} aria-hidden="true" /> VereinO-Website</a>
        <button type="button" onClick={() => { setAnchor(null); setShowChangelog(true) }}>
          <IconListDetails size={16} aria-hidden="true" /> Changelog {version && <small>v{version}</small>}
        </button>
      </div>
    </CompactPopover>}
    {showChangelog && createPortal(<ChangelogModal appVersion={version}
      onClose={() => { setShowChangelog(false); trigger.current?.focus() }} />, document.body)}
  </>
}

import React, { useId, useMemo, useRef, useState } from 'react'
import { IconPlus } from '@tabler/icons-react'
import { getContrastTextColor, resolveTagDisplayColor } from '../utils/tagColors'

type TagsEditorProps = {
  label?: string
  labelAccessory?: React.ReactNode
  value: string[]
  onChange: (tags: string[]) => void
  tagDefs: Array<{ id: number; name: string; color?: string | null }>
  className?: string
  disabled?: boolean
}

function tagKey(name: string) {
  return name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase()
}

export default function TagsEditor({ label, labelAccessory, value, onChange, tagDefs, className = '', disabled = false }: TagsEditorProps) {
  const [editing, setEditing] = useState(false)
  const [input, setInput] = useState('')
  const toggleRef = useRef<HTMLButtonElement>(null)
  const firstMatchRef = useRef<HTMLButtonElement>(null)
  const inputId = useId()
  const selected = new Set(value.map(tagKey))
  const options = useMemo(() => {
    const tags = new Map<string, { name: string; color: string }>()
    function include(name: string, color?: string | null) {
      const key = tagKey(name)
      if (key && !tags.has(key)) tags.set(key, { name: name.trim(), color: color || resolveTagDisplayColor(name)! })
    }
    for (const tag of tagDefs) include(tag.name, tag.color)
    for (const name of value) include(name)
    return tags
  }, [tagDefs, value])

  const query = tagKey(input)
  const matches = Array.from(options).filter(([key]) => key.includes(query))
  const exactMatch = options.get(query)

  function closeInput() {
    setEditing(false)
    setInput('')
    toggleRef.current?.focus()
  }

  function selectTag(name: string) {
    if (!selected.has(tagKey(name))) onChange([...value, name])
    if (editing) closeInput()
  }

  return (
    <div className={`field field-full-width tags-editor ${className}`.trim()}>
      <div className="tags-editor__header">
        {label && <strong>{label}</strong>}
        <button
          ref={toggleRef}
          type="button"
          className="tags-editor__toggle"
          aria-label="Tag suchen oder anlegen"
          title="Tag suchen oder anlegen"
          aria-expanded={editing}
          aria-controls={editing ? inputId : undefined}
          disabled={disabled}
          onClick={() => editing ? closeInput() : setEditing(true)}
        >
          <IconPlus size={16} aria-hidden="true" />
          {!label && <span>Tag</span>}
        </button>
        {labelAccessory && <div className="tags-editor__accessory">{labelAccessory}</div>}
      </div>
      {editing && (
        <div className="tags-editor__entry">
          <input
            autoFocus
            id={inputId}
            className="input"
            value={input}
            disabled={disabled}
            aria-label="Neuen Tag hinzufügen"
            placeholder="Tag suchen oder anlegen …"
            onChange={event => setInput(event.target.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                closeInput()
              }
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault()
                event.stopPropagation()
                if (!query) return
                if (exactMatch) selectTag(exactMatch.name)
                else if (matches.length) firstMatchRef.current?.focus()
                else selectTag(input.trim())
              }
            }}
          />
          {query && !exactMatch && (
            <button type="button" className="btn" disabled={disabled} onClick={() => selectTag(input.trim())} aria-label={`Tag „${input.trim()}“ anlegen`}>
              Anlegen
            </button>
          )}
        </div>
      )}
      {matches.length > 0 && (
        <div className="tags-suggestions" role="group" aria-label="Verfügbare Tags">
          {matches.map(([key, tag], index) => {
            const active = selected.has(key)
            return (
              <button
                key={key}
                ref={index === 0 ? firstMatchRef : undefined}
                type="button"
                className="tag-suggestion-btn"
                style={{ '--tag-bg': tag.color, '--tag-fg': getContrastTextColor(tag.color) } as React.CSSProperties}
                aria-pressed={active}
                aria-label={`Tag ${tag.name} ${active ? 'entfernen' : 'hinzufügen'}`}
                disabled={disabled}
                onClick={() => {
                  if (active) onChange(value.filter(name => tagKey(name) !== key))
                  else selectTag(tag.name)
                }}
              >{tag.name}</button>
            )
          })}
        </div>
      )}
    </div>
  )
}

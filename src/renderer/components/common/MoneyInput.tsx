import { forwardRef, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'type' | 'onChange'> & {
  value: number | '' | null | undefined
  onValueChange: (value: number | undefined) => void
}

const format = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

/** Keep decimal commas and trailing zeros editable while grouping the integer part. */
export default forwardRef<HTMLInputElement, Props>(function MoneyInput({ value, onValueChange, onFocus, onBlur, ...props }, ref) {
  const numeric = value === '' || value == null ? undefined : value
  const [draft, setDraft] = useState<{ text: string; number?: number }>()
  const editing = draft && (draft.number === numeric || (draft.number === undefined && numeric === 0))
  const text = editing ? draft.text : numeric == null ? '' : format.format(numeric)
  const caret = useRef<{ input: HTMLInputElement; position: number } | null>(null)
  useLayoutEffect(() => {
    if (caret.current) {
      const { input, position } = caret.current
      input.setSelectionRange(position, position)
      caret.current = null
    }
  })
  return <input {...props} ref={ref} type="text" inputMode="decimal" value={text}
    onFocus={onFocus} onBlur={event => { setDraft(undefined); onBlur?.(event) }}
    onKeyDown={event => {
      // A group separator is display-only: delete the adjacent digit in the same keystroke.
      const el = event.currentTarget
      const pos = el.selectionStart ?? 0
      if (pos === el.selectionEnd && event.key === 'Backspace' && text[pos - 1] === '.' && pos > 1) el.setSelectionRange(pos - 2, pos)
      if (pos === el.selectionEnd && event.key === 'Delete' && text[pos] === '.') el.setSelectionRange(pos, pos + 2)
    }}
    onChange={event => {
      const input = event.currentTarget
      let raw = input.value
      const positionAfterEdit = input.selectionStart ?? raw.length
      if ((event.nativeEvent as InputEvent).data === '.') {
        raw = raw.slice(0, positionAfterEdit - 1) + ',' + raw.slice(positionAfterEdit)
      }
      // Also accept an ungrouped decimal point when pasting/importing a numeric value.
      if (!raw.includes(',') && /^-?\d+\.\d{1,2}$/.test(raw) && (!text.includes('.') || (event.nativeEvent as InputEvent).data === raw)) raw = raw.replace('.', ',')
      const digits = raw.replaceAll('.', '')
      if (!/^-?\d*(?:,\d{0,2})?$/.test(digits)) return
      const number = /\d/.test(digits) ? Number(digits.replace(',', '.')) : undefined
      if (number !== undefined && !Number.isSafeInteger(Math.round(number * 100))) return
      const [whole, fraction] = digits.split(',')
      const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      const formatted = fraction === undefined ? grouped : grouped + ',' + fraction
      let remaining = raw.slice(0, input.selectionStart ?? raw.length).replaceAll('.', '').length
      let position = 0
      while (remaining && position < formatted.length) {
        if (formatted[position] !== '.') remaining--
        position++
      }
      caret.current = { input, position }
      setDraft({ text: formatted, number })
      onValueChange(number)
    }} />
})

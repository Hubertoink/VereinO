import SelectDropdown from '../common/SelectDropdown'
import './bookingAccountHeading.css'

type Props = {
  accounts: { id: number; name: string; color?: string | null }[]
  accountId: number | null
  onChange: (id: number | null) => void
}

export default function BookingAccountHeading({ accounts, accountId, onChange }: Props) {
  return (
    <h1 className="booking-account-heading">
      <SelectDropdown
        compact
        value={String(accountId ?? '')}
        placeholder={`Konto #${accountId}`}
        options={[
          { value: '', label: 'Alle Konten' },
          ...accounts.map(({ id, name, color }) => ({
            value: String(id),
            label: name,
            // Keep the account hue readable on both light and dark surfaces.
            color: color ? `light-dark(oklch(from ${color} min(l, .52) c h), oklch(from ${color} max(l, .76) c h))` : undefined
          }))
        ]}
        onChange={value => onChange(value ? Number(value) : null)}
      />
    </h1>
  )
}

const email = 'hubertoink@outlook.com'

export function DeveloperCredit({ showFullName = false }: { showFullName?: boolean }) {
  return <span className="developer-credit">
    <span>Entwickelt von <strong>{showFullName ? 'Nikolas Häfner (Hubertoink)' : 'Hubertoink'}</strong></span>
    <a href={`mailto:${email}`} target="_blank" rel="noreferrer">{email}</a>
  </span>
}

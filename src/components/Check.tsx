export function Check({ on, label, hint, onClick }: { on: boolean; label: string; hint?: string; onClick: () => void }) {
  return (
    <button type="button" className={`check ${on ? 'is-on' : ''}`} role="checkbox" aria-checked={on} onClick={onClick}>
      <span className="check-box" aria-hidden>{on ? '✓' : ''}</span>
      <span>{label}{hint && <span className="muted tiny">{hint}</span>}</span>
    </button>
  )
}

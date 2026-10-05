import { AVATARS } from '../content/avatars'
import { Avatar } from './ui'

export function AvatarPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (key: string) => void
}) {
  return (
    <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-6 gap-2">
      {AVATARS.map((a) => {
        const on = value === a.key
        return (
          <button
            key={a.key}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={a.label}
            title={a.label}
            onClick={() => onChange(a.key)}
            className={`flex aspect-square items-center justify-center rounded-[30%] transition-[box-shadow,opacity] ${on ? 'ring-ink ring-2 ring-offset-2 ring-offset-[var(--surface)]' : 'opacity-70 hover:opacity-100'}`}
          >
            <Avatar avatar={a.key} size={44} />
          </button>
        )
      })}
    </div>
  )
}

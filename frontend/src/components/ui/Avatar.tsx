import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'

const gradients = [
  'linear-gradient(135deg,#7c3aed,#a78bfa)',
  'linear-gradient(135deg,#4f46e5,#818cf8)',
  'linear-gradient(135deg,#0ea5e9,#67e8f9)',
  'linear-gradient(135deg,#db2777,#f9a8d4)',
  'linear-gradient(135deg,#059669,#6ee7b7)',
  'linear-gradient(135deg,#d97706,#fcd34d)',
  'linear-gradient(135deg,#6d3cf0,#e879f9)',
]

const sizes = {
  xs: 'size-6 text-[9px]',
  sm: 'size-8 text-[10px]',
  md: 'size-10 text-xs',
  lg: 'size-14 text-sm',
  xl: 'size-24 text-2xl',
}

function hash(value: string) {
  let result = 0
  for (let i = 0; i < value.length; i += 1) {
    result = (result * 31 + value.charCodeAt(i)) % 997
  }
  return result
}

export function Avatar({
  name,
  size = 'md',
  className,
  ring = false,
}: {
  name: string
  size?: keyof typeof sizes
  className?: string
  ring?: boolean
}) {
  return (
    <span
      aria-hidden="true"
      title={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white',
        sizes[size],
        ring && 'ring-2 ring-white',
        className,
      )}
      style={{ background: gradients[hash(name) % gradients.length] }}
    >
      {initials(name)}
    </span>
  )
}

export function AvatarStack({
  names,
  max = 4,
  size = 'sm',
  className,
}: {
  names: string[]
  max?: number
  size?: keyof typeof sizes
  className?: string
}) {
  const shown = names.slice(0, max)
  const extra = names.length - shown.length

  return (
    <span className={cn('flex items-center', className)}>
      <span className="flex -space-x-2">
        {shown.map((name, index) => (
          <Avatar key={`${name}-${index}`} name={name} size={size} ring />
        ))}
      </span>
      {extra > 0 && <span className="ml-1.5 text-[11px] font-semibold text-muted">+{extra}</span>}
      <span className="sr-only">{names.join(', ')}</span>
    </span>
  )
}

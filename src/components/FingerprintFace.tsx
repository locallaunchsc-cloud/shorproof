import { cn } from 'cn'

export type FingerprintFaceData = {
  code: string
  emojis: readonly [string, string, string, string]
  cells: readonly string[]
}

export function FingerprintFace({
  face,
  size = 'md',
}: {
  face: FingerprintFaceData
  size?: 'sm' | 'md'
}) {
  const cell = size === 'sm' ? 'size-3.5 sm:size-4' : 'size-6 sm:size-7'
  return (
    <figure className="flex flex-col gap-3" aria-label={`Fingerprint ${face.code}`}>
      <div className={cn('flex gap-1', size === 'sm' ? 'text-lg' : 'text-2xl')} aria-hidden="true">
        {face.emojis.map((emoji, index) => (
          <span key={`${emoji}-${index}`}>{emoji}</span>
        ))}
      </div>
      <div className={cn('grid w-fit grid-cols-4', size === 'sm' ? 'gap-0.5' : 'gap-1')} aria-hidden="true">
        {face.cells.map((color, index) => (
          <span key={index} className={cn('rounded-[3px]', cell)} style={{ backgroundColor: color }} />
        ))}
      </div>
      <figcaption className="font-mono text-xs tracking-wide text-foreground sm:text-sm">{face.code}</figcaption>
    </figure>
  )
}

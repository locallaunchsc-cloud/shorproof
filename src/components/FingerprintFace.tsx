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
  const cell = size === 'sm' ? 'size-5 sm:size-6' : 'size-8 sm:size-9'
  return (
    <figure className="flex flex-col gap-3" aria-label={`Fingerprint ${face.code}`}>
      <div
        className={cn(
          'w-fit rounded-2xl border border-white/10 bg-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
          size === 'sm' ? 'p-2.5' : 'p-3.5',
        )}
      >
        <div className={cn('mb-2 flex gap-1.5', size === 'sm' ? 'text-sm' : 'text-lg')} aria-hidden="true">
          {face.emojis.map((emoji, index) => (
            <span key={`${emoji}-${index}`}>{emoji}</span>
          ))}
        </div>
        <div className={cn('grid grid-cols-4', size === 'sm' ? 'gap-1' : 'gap-1.5')} aria-hidden="true">
          {face.cells.map((color, index) => (
            <span key={index} className={cn('rounded-md ring-1 ring-black/25', cell)} style={{ backgroundColor: color }} />
          ))}
        </div>
      </div>
      <figcaption className="font-mono text-[13px] tracking-wide text-foreground/90">{face.code}</figcaption>
    </figure>
  )
}

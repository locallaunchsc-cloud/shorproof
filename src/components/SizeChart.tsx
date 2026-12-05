import { LOG_MAX, SIZE_ROWS, type SizeRow } from '@/content/sizes.ts'

const BAR: Record<SizeRow['group'], string> = {
  broken: 'bg-orange-300/80',
  hybrid: 'bg-sky-300/80',
  pq: 'bg-primary',
}

export function SizeChart() {
  return (
    <div className="flex flex-col gap-3">
      {SIZE_ROWS.map((row) => {
        const width = Math.max(4, (Math.log10(row.bytes) / LOG_MAX) * 100)
        return (
          <div key={row.name} className="grid grid-cols-1 gap-1 sm:grid-cols-[16rem_1fr] sm:items-center sm:gap-4">
            <div className="min-w-0">
              <p className="text-sm text-foreground">{row.name}</p>
              <p className="text-xs text-muted-foreground">{row.detail}</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/5">
                <div className={`h-full rounded-full ${BAR[row.group]}`} style={{ width: `${width}%` }} />
              </div>
              <p className="w-20 shrink-0 text-right font-mono text-xs text-foreground">
                {row.bytes.toLocaleString('en-US')} B
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

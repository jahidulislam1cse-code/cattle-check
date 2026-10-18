export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { value: number; name: string }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <small>{label}</small>
      <strong>
        {payload[0].value}
        <span> motion intensity</span>
      </strong>
      <em>Device measurement</em>
    </div>
  )
}

import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import type { ChartData, ChartConfig } from '@/types'

interface BarChartProps {
  data: ChartData[]
  config: ChartConfig
}

export default function BarChart({ data, config }: BarChartProps) {
  const dataKeys = data.length > 0
    ? Object.keys(data[0]).filter((k) => k !== 'name' && typeof data[0][k] === 'number')
    : []

  const isHorizontal = config.type === 'horizontal_bar'

  return (
    <ResponsiveContainer width="100%" height={config.height || 400}>
      <RechartsBarChart
        data={data}
        layout={isHorizontal ? 'vertical' : 'horizontal'}
        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
      >
        {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
        {isHorizontal ? (
          <>
            <XAxis type="number" />
            <YAxis type="category" dataKey="name" width={90} />
          </>
        ) : (
          <>
            <XAxis dataKey="name" />
            <YAxis />
          </>
        )}
        <Tooltip />
        {config.showLegend && <Legend />}
        {dataKeys.map((key, i) => (
          <Bar
            key={key}
            dataKey={key}
            fill={config.colors[i % config.colors.length]}
            radius={isHorizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
          />
        ))}
      </RechartsBarChart>
    </ResponsiveContainer>
  )
}

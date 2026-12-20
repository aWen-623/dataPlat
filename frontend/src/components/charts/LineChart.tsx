import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import type { ChartData, ChartConfig } from '@/types'

interface LineChartProps {
  data: ChartData[]
  config: ChartConfig
}

export default function LineChart({ data, config }: LineChartProps) {
  const dataKeys = data.length > 0
    ? Object.keys(data[0]).filter((k) => k !== 'name' && typeof data[0][k] === 'number')
    : []

  return (
    <ResponsiveContainer width="100%" height={config.height || 400}>
      <RechartsLineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
        {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        {config.showLegend && <Legend />}
        {dataKeys.map((key, i) => (
          <Line
            key={key}
            type="monotone"
            dataKey={key}
            stroke={config.colors[i % config.colors.length]}
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 6 }}
          />
        ))}
      </RechartsLineChart>
    </ResponsiveContainer>
  )
}

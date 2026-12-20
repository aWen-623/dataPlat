import {
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import type { ChartData, ChartConfig } from '@/types'

interface PieChartProps {
  data: ChartData[]
  config: ChartConfig
}

export default function PieChart({ data, config }: PieChartProps) {
  return (
    <ResponsiveContainer width="100%" height={config.height || 400}>
      <RechartsPieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
          outerRadius={120}
          fill="#8884d8"
          dataKey="value"
        >
          {data.map((_, index) => (
            <Cell key={`cell-${index}`} fill={config.colors[index % config.colors.length]} />
          ))}
        </Pie>
        <Tooltip />
        {config.showLegend && <Legend />}
      </RechartsPieChart>
    </ResponsiveContainer>
  )
}

import {
  ScatterChart as RechartsScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import type { ChartData, ChartConfig } from '@/types'

interface ScatterChartProps {
  data: ChartData[]
  config: ChartConfig
}

export default function ScatterChart({ data, config }: ScatterChartProps) {
  return (
    <ResponsiveContainer width="100%" height={config.height || 400}>
      <RechartsScatterChart margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
        {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
        <XAxis dataKey="x" name={config.xAxis || 'X'} />
        <YAxis dataKey="y" name={config.yAxis || 'Y'} />
        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
        {config.showLegend && <Legend />}
        <Scatter
          name="数据点"
          data={data}
          fill={config.colors[0]}
        />
      </RechartsScatterChart>
    </ResponsiveContainer>
  )
}

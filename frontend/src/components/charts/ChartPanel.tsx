import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import LineChart from './LineChart'
import BarChartComponent from './BarChart'
import PieChartComponent from './PieChart'
import ScatterChartComponent from './ScatterChart'
import type { QueryResult, ChartConfig, ChartData } from '@/types'

interface ChartPanelProps {
  config: ChartConfig
  data: QueryResult | null
}

export default function ChartPanel({ config, data }: ChartPanelProps) {
  const chartData: ChartData[] = useMemo(() => {
    if (!data || !data.rows.length) return []
    const nameKey = config.xAxis || data.columns[0]
    const valueKey = config.yAxis || data.columns.find(c => {
      const sample = data.rows[0]?.[c]
      return typeof sample === 'number'
    }) || data.columns[1] || data.columns[0]

    return data.rows.map(row => ({
      name: String(row[nameKey] ?? ''),
      value: Number(row[valueKey]) || 0,
      ...Object.fromEntries(data.columns.map(c => [c, row[c] ?? ''])),
    }))
  }, [data, config.xAxis, config.yAxis])

  const renderChart = () => {
    if (chartData.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
          <BarChart3 className="mb-3 h-10 w-10" />
          <p className="text-sm">请选择数据字段以生成图表</p>
        </div>
      )
    }

    switch (config.type) {
      case 'line':
        return <LineChart data={chartData} config={config} />
      case 'bar':
        return <BarChartComponent data={chartData} config={config} />
      case 'horizontal_bar':
        return <BarChartComponent data={chartData} config={config} />
      case 'table':
        // 表格型数据不具备图形化坐标轴，用柱状图兜底展示，避免预览区域空白
        return <BarChartComponent data={chartData} config={config} />
      case 'pie':
        return <PieChartComponent data={chartData} config={config} />
      case 'scatter':
        return <ScatterChartComponent data={chartData} config={config} />
      default:
        return <BarChartComponent data={chartData} config={config} />
    }
  }

  return renderChart()
}

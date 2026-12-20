import { useState, useCallback, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import ChartPanel from '@/components/charts/ChartPanel'
import ChartCustomizer from '@/components/charts/ChartCustomizer'
import type { ChartConfig, QueryResult } from '@/types'
import { api } from '@/services/api'
import { loadLastResult } from '@/utils/lastResult'
import { toast } from '@/components/ui/use-toast'

const defaultConfig: ChartConfig = {
  type: 'bar',
  title: '',
  colors: ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899'],
  showLegend: true,
  showGrid: true,
  width: 600,
  height: 400,
}

export default function VisualizationPage() {
  const [config, setConfig] = useState<ChartConfig>(defaultConfig)
  const [data, setData] = useState<QueryResult | null>(() => loadLastResult())

  // 从「查询」页面返回时同步最新的查询结果
  useEffect(() => {
    setData(loadLastResult())
  }, [])

  const handleRecommend = useCallback(async () => {
    if (!data) {
      toast({ title: '请先执行查询', variant: 'destructive' })
      return
    }
    try {
      const columnTypes: Record<string, string> = {}
      data.columns.forEach(col => {
        const sample = data.rows[0]?.[col]
        columnTypes[col] = typeof sample === 'number' ? 'numeric' : 'text'
      })
      const rec = await api.visualization.recommend(data.columns, columnTypes, data.rows, data.row_count)
      if (rec.recommendations.length > 0) {
        const best = rec.recommendations[0]
        setConfig(prev => ({
          ...prev,
          type: best.chart_type as ChartConfig['type'],
          title: best.title,
          xAxis: best.x_column,
          yAxis: best.y_column,
        }))
        toast({ title: '已推荐图表', description: best.reason })
      }
    } catch (err: any) {
      toast({ title: '推荐失败', description: err.message, variant: 'destructive' })
    }
  }, [data])

  const handleExportPng = useCallback(() => {
    const svg = document.querySelector('.recharts-wrapper svg')
    if (!svg) return
    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const img = new Image()
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)
      const a = document.createElement('a')
      a.download = 'chart.png'
      a.href = canvas.toDataURL('image/png')
      a.click()
    }
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
  }, [])

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">数据可视化</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader><CardTitle>图表配置</CardTitle></CardHeader>
          <CardContent>
            <ChartCustomizer
              config={config}
              onChange={setConfig}
              onRecommend={handleRecommend}
              onExport={handleExportPng}
              columns={data?.columns}
            />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>图表预览</CardTitle></CardHeader>
          <CardContent>
            <ChartPanel config={config} data={data} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

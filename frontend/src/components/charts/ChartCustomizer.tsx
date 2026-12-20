import { Settings, Wand2, Download } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { ChartConfig, ChartType } from '@/types'
import { CHART_COLORS } from '@/utils/helpers'

interface ChartCustomizerProps {
  config: ChartConfig
  onChange: (config: ChartConfig) => void
  onRecommend?: () => void
  onExport?: () => void
  columns?: string[]
}

export default function ChartCustomizer({ config, onChange, onRecommend, onExport, columns = [] }: ChartCustomizerProps) {
  const update = (partial: Partial<ChartConfig>) => {
    onChange({ ...config, ...partial })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Settings className="h-5 w-5" />
          图表配置
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 标题 */}
        <div className="space-y-2">
          <label className="text-sm font-medium">标题</label>
          <Input
            value={config.title}
            onChange={(e) => update({ title: e.target.value })}
            placeholder="图表标题"
          />
        </div>

        {/* X 轴 */}
        <div className="space-y-2">
          <label className="text-sm font-medium">X 轴字段</label>
          <Select value={config.xAxis || ''} onValueChange={(v) => update({ xAxis: v })}>
            <SelectTrigger>
              <SelectValue placeholder="选择字段" />
            </SelectTrigger>
            <SelectContent>
              {columns.map((col) => (
                <SelectItem key={col} value={col}>{col}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Y 轴 */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Y 轴字段</label>
          <Select value={config.yAxis || ''} onValueChange={(v) => update({ yAxis: v })}>
            <SelectTrigger>
              <SelectValue placeholder="选择字段" />
            </SelectTrigger>
            <SelectContent>
              {columns.map((col) => (
                <SelectItem key={col} value={col}>{col}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 颜色 */}
        <div className="space-y-2">
          <label className="text-sm font-medium">配色方案</label>
          <div className="flex flex-wrap gap-2">
            {CHART_COLORS.slice(0, 6).map((color) => (
              <button
                key={color}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${
                  config.colors[0] === color ? 'border-foreground scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: color }}
                onClick={() => update({ colors: [color, ...config.colors.slice(1)] })}
              />
            ))}
          </div>
        </div>

        {/* 选项 */}
        <div className="flex gap-2">
          <Button
            variant={config.showLegend ? 'default' : 'outline'}
            size="sm"
            onClick={() => update({ showLegend: !config.showLegend })}
          >
            图例
          </Button>
          <Button
            variant={config.showGrid ? 'default' : 'outline'}
            size="sm"
            onClick={() => update({ showGrid: !config.showGrid })}
          >
            网格
          </Button>
        </div>

        {/* 尺寸 */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">宽度</label>
            <Input
              type="number"
              value={config.width}
              onChange={(e) => update({ width: parseInt(e.target.value) || 600 })}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">高度</label>
            <Input
              type="number"
              value={config.height}
              onChange={(e) => update({ height: parseInt(e.target.value) || 400 })}
            />
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="flex gap-2">
          {onRecommend && (
            <Button variant="outline" size="sm" onClick={onRecommend}>
              <Wand2 className="mr-1 h-4 w-4" />
              AI 推荐
            </Button>
          )}
          {onExport && (
            <Button variant="outline" size="sm" onClick={onExport}>
              <Download className="mr-1 h-4 w-4" />
              导出 PNG
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

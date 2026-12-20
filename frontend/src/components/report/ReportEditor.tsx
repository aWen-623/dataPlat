import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { api } from '@/services/api'
import type { DataSource, Report } from '@/types'

interface ReportEditorProps {
  report: Report
  onChange: (report: Report) => void
  onGenerate?: (dataSourceId: number, question: string) => void
  generating?: boolean
}

export default function ReportEditor({ report, onChange, onGenerate, generating }: ReportEditorProps) {
  const [dataSourceId, setDataSourceId] = useState<number | null>(null)
  const [dataSources, setDataSources] = useState<DataSource[]>([])
  const [question, setQuestion] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await api.datasources.list(0, 100)
        if (cancelled) return
        const items = res.items || []
        setDataSources(items)
        setDataSourceId((prev) => prev ?? (items.length > 0 ? items[0].id : null))
      } catch {
        // 数据源加载失败时不阻塞编辑，由生成操作给出提示
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const handleGenerateClick = () => {
    if (onGenerate) {
      if (dataSourceId == null) return
      onGenerate(dataSourceId, question)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-medium">数据源</label>
        <Select
          value={dataSourceId != null ? String(dataSourceId) : undefined}
          onValueChange={(value) => setDataSourceId(Number(value))}
        >
          <SelectTrigger>
            <SelectValue placeholder="请选择数据源" />
          </SelectTrigger>
          <SelectContent>
            {dataSources.map((ds) => (
              <SelectItem key={ds.id} value={String(ds.id)}>
                {ds.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {dataSources.length === 0 && (
          <p className="text-xs text-muted-foreground">
            暂无可用数据源，请先在「数据源」页面上传文件或连接数据库。
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">报告标题</label>
        <Input
          placeholder="输入报告标题..."
          value={report.title}
          onChange={(e) => onChange({ ...report, title: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">分析问题</label>
        <Input
          placeholder="描述你想分析的问题..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </div>

      {onGenerate && (
        <Button onClick={handleGenerateClick} disabled={generating || dataSourceId == null}>
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : null}
          生成报告
        </Button>
      )}

      <div className="space-y-2">
        <label className="text-sm font-medium">报告内容</label>
        <Textarea
          placeholder="报告内容将由 AI 自动生成..."
          value={report.content || ''}
          onChange={(e) => onChange({ ...report, content: e.target.value })}
          className="min-h-[300px] resize-y font-mono text-sm"
        />
      </div>
    </div>
  )
}

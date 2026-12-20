import { useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import ReportEditor from '@/components/report/ReportEditor'
import ReportPreview from '@/components/report/ReportPreview'
import { Report } from '@/types'
import { api } from '@/services/api'
import { toast } from '@/components/ui/use-toast'
import { FileDown } from 'lucide-react'

export default function ReportPage() {
  const [report, setReport] = useState<Report>({ title: '' })
  const [generating, setGenerating] = useState(false)
  const [exporting, setExporting] = useState(false)

  const handleGenerate = useCallback(async (dataSourceId: number, question: string) => {
    setGenerating(true)
    try {
      const title = report.title.trim() || undefined
      const res = await api.report.generate(dataSourceId, question, undefined, title)
      setReport(res)
      toast({ title: '报告生成成功' })
    } catch (err: any) {
      toast({ title: '生成失败', description: err.message, variant: 'destructive' })
    } finally {
      setGenerating(false)
    }
  }, [report.title])

  const handleExport = useCallback(async (format: 'pdf' | 'markdown') => {
    if (!report.id) {
      toast({ title: '请先生成报告', variant: 'destructive' })
      return
    }
    setExporting(true)
    try {
      const { blob, filename } = await api.report.exportFile(report.id, format)
      const ext = format === 'pdf' ? 'pdf' : 'md'
      const name = filename || `report.${ext}`
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      URL.revokeObjectURL(url)
      if (format === 'pdf' && name.toLowerCase().endsWith('.md')) {
        toast({ title: 'PDF 引擎不可用', description: '已自动降级导出 Markdown 文件' })
      }
    } catch (err: any) {
      toast({ title: '导出失败', description: err.message, variant: 'destructive' })
    } finally {
      setExporting(false)
    }
  }, [report])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">智能报告</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => handleExport('markdown')} disabled={exporting || !report.id}>
            <FileDown className="h-4 w-4 mr-2" /> 导出 Markdown
          </Button>
          <Button onClick={() => handleExport('pdf')} disabled={exporting || !report.id}>
            <FileDown className="h-4 w-4 mr-2" /> 导出 PDF
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>编辑报告</CardTitle></CardHeader>
          <CardContent>
            <ReportEditor report={report} onChange={setReport} onGenerate={handleGenerate} generating={generating} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>报告预览</CardTitle></CardHeader>
          <CardContent>
            <ReportPreview report={report} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

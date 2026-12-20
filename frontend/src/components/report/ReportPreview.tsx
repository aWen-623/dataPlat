import { Eye, FileText } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/helpers'
import type { Report } from '@/types'

interface ReportPreviewProps {
  report: Report | null
}

export default function ReportPreview({ report }: ReportPreviewProps) {
  const handleExportMarkdown = () => {
    if (!report?.content) return
    downloadFile(report.content, `${report.title || 'report'}.md`, 'text/markdown')
  }

  if (!report || !report.title) {
    return (
      <Card className="h-full">
        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <Eye className="mb-3 h-10 w-10" />
          <p className="text-sm">编辑报告以预览效果</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Eye className="h-5 w-5" />
          报告预览
        </CardTitle>
        <Button variant="outline" size="sm" onClick={handleExportMarkdown}>
          <FileText className="mr-1 h-4 w-4" />
          Markdown
        </Button>
      </CardHeader>
      <CardContent>
        <div className="prose prose-sm dark:prose-invert max-w-none">
          <h1>{report.title}</h1>
          {report.summary && (
            <div className="rounded-md bg-muted p-3 mb-4 text-sm">
              <strong>核心结论：</strong>{report.summary}
            </div>
          )}
          <div className="whitespace-pre-wrap text-sm leading-relaxed">
            {report.content}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

import { LayoutTemplate } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { ReportTemplate as ReportTemplateType } from '@/types'

interface ReportTemplateProps {
  templates?: ReportTemplateType[]
  onSelect?: (template: ReportTemplateType) => void
  selectedId?: string
}

export default function ReportTemplate({ templates = [], onSelect, selectedId }: ReportTemplateProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <LayoutTemplate className="h-5 w-5" />
          报告模板
        </CardTitle>
      </CardHeader>
      <CardContent>
        {templates.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-4">暂无模板</p>
        ) : (
          <div className="space-y-2">
            {templates.map((template) => (
              <div
                key={template.id}
                className={`cursor-pointer rounded-md border p-3 transition-colors hover:bg-accent ${
                  selectedId === template.id ? 'border-primary bg-primary/5' : ''
                }`}
                onClick={() => onSelect?.(template)}
              >
                <p className="text-sm font-medium">{template.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{template.description}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {template.sections.map((section) => (
                    <Badge key={section} variant="secondary" className="text-xs">
                      {section}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

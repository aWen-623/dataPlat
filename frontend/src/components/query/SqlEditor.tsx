import { Code, Play, Loader2, Copy, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { copyToClipboard } from '@/utils/helpers'
import { useState } from 'react'

interface SqlEditorProps {
  value: string
  onChange: (sql: string) => void
  onExecute: () => void
  loading?: boolean
}

export default function SqlEditor({ value, onChange, onExecute, loading }: SqlEditorProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const ok = await copyToClipboard(value)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Code className="h-5 w-5" />
          SQL 编辑器
        </CardTitle>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={handleCopy} title="复制">
            {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
          </Button>
          <Button size="sm" onClick={onExecute} disabled={loading || !value.trim()}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Play className="mr-1 h-4 w-4" />
                执行
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <textarea
          className="w-full rounded-md border bg-muted p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[120px] resize-y"
          placeholder="输入 SQL 查询语句..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
        />
      </CardContent>
    </Card>
  )
}

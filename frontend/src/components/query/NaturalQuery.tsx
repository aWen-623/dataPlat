import { useState } from 'react'
import { Sparkles, Loader2, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

interface NaturalQueryProps {
  onSubmit: (question: string) => void
  loading?: boolean
}

export default function NaturalQuery({ onSubmit, loading }: NaturalQueryProps) {
  const [question, setQuestion] = useState('')

  const handleSubmit = () => {
    if (!question.trim()) return
    onSubmit(question.trim())
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-5 w-5 text-yellow-500" />
          自然语言查询
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="relative">
            <Textarea
              placeholder="用自然语言描述你想查询的数据，例如：显示销售额最高的前10个产品..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={3}
              className="pr-24"
            />
            <Button
              className="absolute bottom-2 right-2"
              size="sm"
              onClick={handleSubmit}
              disabled={loading || !question.trim()}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Send className="mr-1 h-4 w-4" />
                  查询
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            提示：按 Enter 发送，Shift+Enter 换行
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

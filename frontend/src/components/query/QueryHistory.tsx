import { useState, useEffect } from 'react'
import { History, Clock, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { queryApi } from '@/services/api'
import { formatDate, formatDuration, truncate } from '@/utils/helpers'
import type { QueryHistoryItem } from '@/types'

interface QueryHistoryProps {
  history?: QueryHistoryItem[]
  onSelect?: (item: QueryHistoryItem) => void
}

export default function QueryHistory({ history: externalHistory, onSelect }: QueryHistoryProps) {
  const [internalHistory, setInternalHistory] = useState<QueryHistoryItem[]>([])
  const [loading, setLoading] = useState(true)

  const history = externalHistory ?? internalHistory

  useEffect(() => {
    if (externalHistory) {
      setLoading(false)
      return
    }
    const fetchHistory = async () => {
      try {
        const res = await queryApi.getHistory(undefined, 20)
        setInternalHistory(res)
      } catch {
        // 静默失败
      } finally {
        setLoading(false)
      }
    }
    fetchHistory()
  }, [externalHistory])

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-5 w-5" />
          查询历史
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : history.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-8">暂无查询历史</p>
        ) : (
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {history.map((item) => (
              <div
                key={item.id}
                className="cursor-pointer rounded-md border p-3 transition-colors hover:bg-accent"
                onClick={() => onSelect?.(item)}
              >
                <p className="text-sm font-medium">{truncate(item.natural_query || item.sql_query, 50)}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {truncate(item.sql_query, 60)}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    {item.row_count} 行
                  </Badge>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatDuration(item.execution_time)}
                  </span>
                  {item.created_at && (
                    <span className="text-xs text-muted-foreground ml-auto">
                      {formatDate(item.created_at)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

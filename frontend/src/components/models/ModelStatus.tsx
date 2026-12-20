import { useState, useEffect } from 'react'
import { Activity, Wifi, WifiOff, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { modelApi } from '@/services/api'
import type { ModelStatus as ModelStatusType } from '@/types'

export default function ModelStatus() {
  const [status, setStatus] = useState<ModelStatusType | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchStatus = async () => {
    try {
      const res = await modelApi.getStatus()
      setStatus(res)
    } catch {
      setStatus({ online: false, currentModel: null, models: [] })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStatus()
    const interval = setInterval(fetchStatus, 30000)
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-5 w-5" />
          Ollama 服务状态
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm">服务状态</span>
          {status?.online ? (
            <Badge variant="success" className="flex items-center gap-1">
              <Wifi className="h-3 w-3" />
              运行中
            </Badge>
          ) : (
            <Badge variant="destructive" className="flex items-center gap-1">
              <WifiOff className="h-3 w-3" />
              未连接
            </Badge>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm">当前模型</span>
          <span className="text-sm font-medium">
            {status?.currentModel || '未选择'}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm">可用模型</span>
          <span className="text-sm font-medium">
            {status?.models.length || 0} 个
          </span>
        </div>

        <Button variant="outline" size="sm" className="w-full" onClick={fetchStatus}>
          刷新状态
        </Button>
      </CardContent>
    </Card>
  )
}

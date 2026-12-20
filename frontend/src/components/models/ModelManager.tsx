import { useState, useEffect } from 'react'
import { Cpu, Download, Loader2, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { api, modelApi } from '@/services/api'
import type { ModelInfo } from '@/types'

export default function ModelManager() {
  const [models, setModels] = useState<ModelInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [pullName, setPullName] = useState('')
  const [pulling, setPulling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchModels = async () => {
    try {
      const status = await api.models.status()
      const list: ModelInfo[] = (status.models || []).map((m: any) => ({
        name: m.name,
        size: m.size || '',
        status: m.downloaded ? 'running' : 'stopped',
      }))
      setModels(list)
    } catch {
      // 静默失败
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchModels()
  }, [])

  const handlePull = async () => {
    if (!pullName.trim()) return
    setPulling(true)
    setError(null)

    try {
      await modelApi.download(pullName.trim())
      setPullName('')
      // 轮询刷新
      const interval = setInterval(fetchModels, 3000)
      setTimeout(() => clearInterval(interval), 60000)
    } catch (err) {
      setError(err instanceof Error ? err.message : '下载失败')
    } finally {
      setPulling(false)
    }
  }

  const getStatusBadge = (status: ModelInfo['status']) => {
    switch (status) {
      case 'running':
        return <Badge variant="success">运行中</Badge>
      case 'stopped':
        return <Badge variant="secondary">已停止</Badge>
      case 'downloading':
        return <Badge variant="warning">下载中</Badge>
      case 'error':
        return <Badge variant="destructive">错误</Badge>
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Cpu className="h-5 w-5" />
          模型管理
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 下载模型 */}
        <div className="flex gap-2">
          <Input
            placeholder="输入模型名称，如 llama3、qwen2..."
            value={pullName}
            onChange={(e) => setPullName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handlePull()}
          />
          <Button onClick={handlePull} disabled={pulling || !pullName.trim()}>
            {pulling ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Download className="mr-1 h-4 w-4" />
                下载
              </>
            )}
          </Button>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}

        {/* 模型列表 */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : models.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-4">暂无已安装的模型</p>
        ) : (
          <div className="space-y-2">
            {models.map((model) => (
              <div
                key={model.name}
                className="flex items-center justify-between rounded-md border p-3"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{model.name}</span>
                    {getStatusBadge(model.status)}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{model.size}</span>
                    {model.parameterSize && <span>参数: {model.parameterSize}</span>}
                    {model.quantization && <span>量化: {model.quantization}</span>}
                  </div>
                  {model.status === 'downloading' && model.downloadProgress != null && (
                    <Progress value={model.downloadProgress} className="mt-2 h-2" />
                  )}
                </div>
                <div className="flex items-center gap-1 ml-4" />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

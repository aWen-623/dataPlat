import { useCallback, useState, useRef } from 'react'
import { Upload, FileSpreadsheet, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { dataSourceApi } from '@/services/api'
import { formatFileSize } from '@/utils/helpers'
import type { DataSource } from '@/types'

interface FileUploadProps {
  onUploadComplete?: (result: DataSource) => void
}

export default function FileUpload({ onUploadComplete }: FileUploadProps) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<DataSource | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped) {
      processFile(dropped)
    }
  }, [])

  const processFile = async (selectedFile: File) => {
    const ext = selectedFile.name.split('.').pop()?.toLowerCase()
    if (!['csv', 'xlsx', 'xls'].includes(ext || '')) {
      setError('仅支持 CSV、Excel 文件')
      return
    }

    setFile(selectedFile)
    setError(null)
    setUploading(true)

    try {
      const res = await dataSourceApi.upload(selectedFile)
      setResult(res)
      onUploadComplete?.(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : '上传失败')
    } finally {
      setUploading(false)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) processFile(selected)
  }

  const handleRemove = () => {
    setFile(null)
    setResult(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">文件上传</CardTitle>
      </CardHeader>
      <CardContent>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileSelect}
          className="hidden"
        />

        {!file ? (
          <div
            className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors cursor-pointer ${
              dragging
                ? 'border-primary bg-primary/5'
                : 'border-muted-foreground/25 hover:border-primary/50'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="mb-3 h-10 w-10 text-muted-foreground" />
            <p className="text-sm font-medium">拖拽文件到此处或点击上传</p>
            <p className="mt-1 text-xs text-muted-foreground">支持 CSV、Excel 格式</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-md border p-3">
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="h-8 w-8 text-green-500" />
                <div>
                  <p className="text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                {result && <Badge variant="success">已导入</Badge>}
                <Button variant="ghost" size="icon" onClick={handleRemove}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {result && (
              <div className="rounded-md bg-muted p-3 text-sm">
                <p>行数：<span className="font-medium">{result.row_count}</span></p>
                <p>列数：<span className="font-medium">{result.column_info?.length ?? 0}</span></p>
                <p className="mt-1 text-xs text-muted-foreground">
                  列名：{result.column_info?.map(c => c.name).join('、') ?? ''}
                </p>
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="mt-2 text-sm text-destructive">{error}</p>
        )}
      </CardContent>
    </Card>
  )
}

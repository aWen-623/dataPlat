import { useState, useRef } from 'react'
import { ScanText, Loader2, X, FileImage } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ocrApi } from '@/services/api'
import type { OcrResult } from '@/types'

interface OcrUploadProps {
  onOcrComplete?: (result: OcrResult) => void
}

export default function OcrUpload({ onOcrComplete }: OcrUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<OcrResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const processFile = async (selectedFile: File) => {
    const ext = selectedFile.name.split('.').pop()?.toLowerCase()
    if (!['png', 'jpg', 'jpeg', 'bmp', 'tiff'].includes(ext || '')) {
      setError('仅支持 PNG、JPG、BMP、TIFF 图片格式')
      return
    }

    setFile(selectedFile)
    setError(null)
    setUploading(true)

    try {
      const res = await ocrApi.upload(selectedFile)
      setResult(res)
      onOcrComplete?.(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OCR 识别失败')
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
        <CardTitle className="flex items-center gap-2 text-base">
          <ScanText className="h-5 w-5" />
          OCR 图片识别
        </CardTitle>
      </CardHeader>
      <CardContent>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />

        {!file ? (
          <div
            className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => inputRef.current?.click()}
          >
            <FileImage className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">上传包含表格的图片</p>
            <p className="mt-1 text-xs text-muted-foreground">支持 PNG、JPG、BMP、TIFF</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-md border p-3">
              <div className="flex items-center gap-3">
                <FileImage className="h-6 w-6 text-blue-500" />
                <div>
                  <p className="text-sm font-medium">{file.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                {result && (
                  <Badge variant="success">
                    置信度 {Math.round(result.confidence * 100)}%
                  </Badge>
                )}
                <Button variant="ghost" size="icon" onClick={handleRemove}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {result && (
              <div className="rounded-md bg-muted p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">识别结果：</p>
                <p className="whitespace-pre-wrap text-sm">{result.text}</p>
                {result.tables && result.tables.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    已识别 {result.tables.length} 行表格数据
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  )
}

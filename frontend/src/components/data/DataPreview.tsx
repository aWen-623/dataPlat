import { useState, useEffect } from 'react'
import { Loader2, TableIcon } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { dataSourceApi } from '@/services/api'

interface DataPreviewProps {
  dataSourceId: string | null
}

export default function DataPreview({ dataSourceId }: DataPreviewProps) {
  const [loading, setLoading] = useState(false)
  const [columns, setColumns] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!dataSourceId) {
      setColumns([])
      setRows([])
      return
    }

    const fetchPreview = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await dataSourceApi.preview(Number(dataSourceId), 50)
        setColumns(res.columns)
        setRows(res.rows)
      } catch (err) {
        setError(err instanceof Error ? err.message : '加载预览失败')
      } finally {
        setLoading(false)
      }
    }

    fetchPreview()
  }, [dataSourceId])

  if (!dataSourceId) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <TableIcon className="mb-3 h-10 w-10" />
          <p className="text-sm">选择数据源以预览数据</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">数据预览</CardTitle>
        {!loading && columns.length > 0 && (
          <Badge variant="secondary">{rows.length} 行</Badge>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <p className="text-center text-sm text-destructive">{error}</p>
        ) : columns.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">暂无数据</p>
        ) : (
          <div className="max-h-[400px] overflow-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((col) => (
                    <TableHead key={col} className="whitespace-nowrap">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, i) => (
                  <TableRow key={i}>
                    {columns.map((col) => (
                      <TableCell key={col} className="whitespace-nowrap">
                        {row[col] != null ? String(row[col]) : '-'}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

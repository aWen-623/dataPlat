import { Clock, TableIcon, Download } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDuration, downloadFile } from '@/utils/helpers'
import type { QueryResult } from '@/types'

interface QueryResultsProps {
  results: QueryResult | null
  loading?: boolean
}

export default function QueryResults({ results, loading }: QueryResultsProps) {
  const handleExportCsv = () => {
    if (!results) return
    const header = results.columns.join(',')
    const body = results.rows
      .map((row) => results.columns.map((col) => JSON.stringify(row[col] ?? '')).join(','))
      .join('\n')
    downloadFile(`${header}\n${body}`, 'query_result.csv', 'text/csv')
  }

  if (!results && !loading) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <TableIcon className="mb-3 h-10 w-10" />
          <p className="text-sm">执行查询以查看结果</p>
        </CardContent>
      </Card>
    )
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="ml-2 text-sm text-muted-foreground">查询执行中...</span>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <CardTitle className="text-base">查询结果</CardTitle>
          <Badge variant="secondary">{results!.row_count} 行</Badge>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {formatDuration(results!.execution_time)}
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportCsv}>
          <Download className="mr-1 h-4 w-4" />
          导出 CSV
        </Button>
      </CardHeader>
      <CardContent>
        <div className="max-h-[400px] overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {results!.columns.map((col) => (
                  <TableHead key={col} className="whitespace-nowrap">
                    {col}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {results!.rows.map((row, i) => (
                <TableRow key={i}>
                  {results!.columns.map((col) => (
                    <TableCell key={col} className="whitespace-nowrap">
                      {row[col] != null ? String(row[col]) : '-'}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

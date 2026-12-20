import { useState, useCallback, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import NaturalQuery from '@/components/query/NaturalQuery'
import SqlEditor from '@/components/query/SqlEditor'
import QueryResults from '@/components/query/QueryResults'
import QueryHistory from '@/components/query/QueryHistory'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { api } from '@/services/api'
import { DataSource, QueryResult, QueryHistoryItem } from '@/types'
import { toast } from '@/components/ui/use-toast'
import { saveLastResult } from '@/utils/lastResult'

export default function QueryPage() {
  const [sql, setSql] = useState('')
  const [results, setResults] = useState<QueryResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<QueryHistoryItem[]>([])
  const [dataSources, setDataSources] = useState<DataSource[]>([])
  const [selectedDsId, setSelectedDsId] = useState<number | null>(null)

  // 加载数据源列表，默认选中第一个可用数据源
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await api.datasources.list(0, 100)
        if (cancelled) return
        const items = res.items || []
        setDataSources(items)
        setSelectedDsId((prev) => prev ?? (items.length > 0 ? items[0].id : null))
      } catch (err: any) {
        if (!cancelled) {
          toast({ title: '数据源加载失败', description: err.message, variant: 'destructive' })
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.query.getHistory(undefined, 20)
      setHistory(res || [])
    } catch (err: any) {
      toast({ title: '历史记录加载失败', description: err.message, variant: 'destructive' })
    }
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const ensureDataSource = useCallback(() => {
    if (selectedDsId == null) {
      toast({ title: '请先选择数据源', description: '可在数据源页面上传文件或连接数据库', variant: 'destructive' })
      return false
    }
    return true
  }, [selectedDsId])

  const handleNlQuery = useCallback(async (question: string) => {
    if (!ensureDataSource()) return
    setLoading(true)
    try {
      const res = await api.query.nl2sql(question, selectedDsId as number)
      setSql(res.sql)
      const execRes = await api.query.execute(res.sql, selectedDsId as number, question)
      setResults(execRes)
      saveLastResult(execRes)
      toast({ title: '查询成功', description: `返回 ${execRes.row_count} 行` })
      loadHistory()
    } catch (err: any) {
      toast({ title: '查询失败', description: err.message, variant: 'destructive' })
      loadHistory()
    } finally {
      setLoading(false)
    }
  }, [selectedDsId, ensureDataSource, loadHistory])

  const handleExecuteSql = useCallback(async () => {
    if (!sql.trim()) return
    if (!ensureDataSource()) return
    setLoading(true)
    try {
      const execRes = await api.query.execute(sql, selectedDsId as number)
      setResults(execRes)
      saveLastResult(execRes)
      toast({ title: '执行成功', description: `返回 ${execRes.row_count} 行` })
      loadHistory()
    } catch (err: any) {
      toast({ title: '执行失败', description: err.message, variant: 'destructive' })
      loadHistory()
    } finally {
      setLoading(false)
    }
  }, [sql, selectedDsId, ensureDataSource, loadHistory])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">自然语言查询</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">数据源</span>
          <Select
            value={selectedDsId != null ? String(selectedDsId) : undefined}
            onValueChange={(value) => setSelectedDsId(Number(value))}
          >
            <SelectTrigger className="w-[240px]">
              <SelectValue placeholder="请选择数据源" />
            </SelectTrigger>
            <SelectContent>
              {dataSources.map((ds) => (
                <SelectItem key={ds.id} value={String(ds.id)}>
                  {ds.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {dataSources.length === 0 && (
        <p className="text-sm text-muted-foreground">
          暂无可用数据源，请先在「数据源」页面上传文件或连接数据库。
        </p>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-6">
          <Card>
            <CardHeader><CardTitle>输入问题</CardTitle></CardHeader>
            <CardContent>
              <NaturalQuery onSubmit={handleNlQuery} loading={loading} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>SQL 语句</CardTitle></CardHeader>
            <CardContent>
              <SqlEditor value={sql} onChange={setSql} onExecute={handleExecuteSql} loading={loading} />
            </CardContent>
          </Card>
          <QueryResults results={results} loading={loading} />
        </div>
        <div>
          <Card>
            <CardHeader><CardTitle>查询历史</CardTitle></CardHeader>
            <CardContent>
              <QueryHistory
                history={history}
                onSelect={(item) => {
                  setSql(item.sql_query)
                  if (item.datasource_id) setSelectedDsId(item.datasource_id)
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
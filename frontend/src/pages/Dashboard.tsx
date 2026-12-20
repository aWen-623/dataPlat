import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Database,
  Search,
  FileText,
  Cpu,
  ArrowRight,
  Clock,
  Loader2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { dashboardApi } from '@/services/api'
import { formatDuration, truncate } from '@/utils/helpers'
import type { DashboardStats, QueryHistoryItem } from '@/types'

export default function Dashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentQueries, setRecentQueries] = useState<QueryHistoryItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, queriesRes] = await Promise.all([
          dashboardApi.getStats(),
          dashboardApi.getRecentQueries(5),
        ])
        setStats(statsRes)
        setRecentQueries(queriesRes)
      } catch {
        // 使用默认值
        setStats({
          datasource_count: 0,
          query_count: 0,
          report_count: 0,
          model_online: false,
        })
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const statCards = [
    {
      title: '数据源',
      value: stats?.datasource_count ?? 0,
      icon: Database,
      color: 'text-blue-500',
      path: '/datasources',
    },
    {
      title: '查询次数',
      value: stats?.query_count ?? 0,
      icon: Search,
      color: 'text-green-500',
      path: '/query',
    },
    {
      title: '报告数量',
      value: stats?.report_count ?? 0,
      icon: FileText,
      color: 'text-purple-500',
      path: '/reports',
    },
    {
      title: '模型状态',
      value: stats?.model_online ? '在线' : '离线',
      icon: Cpu,
      color: stats?.model_online ? 'text-green-500' : 'text-red-500',
      path: '/settings',
    },
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">仪表盘</h1>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <Card
            key={card.title}
            className="cursor-pointer transition-shadow hover:shadow-md"
            onClick={() => navigate(card.path)}
          >
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <p className="text-sm text-muted-foreground">{card.title}</p>
                <p className="mt-1 text-2xl font-bold">{card.value}</p>
              </div>
              <card.icon className={`h-8 w-8 ${card.color}`} />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 最近查询 + 快速操作 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 最近查询 */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">最近查询</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/query')}>
              查看全部 <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {recentQueries.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-8">暂无查询记录</p>
            ) : (
              <div className="space-y-3">
                {recentQueries.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-start justify-between rounded-md border p-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{truncate(q.natural_query || q.sql_query, 40)}</p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground truncate">
                        {truncate(q.sql_query, 50)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 ml-3 shrink-0">
                      <Badge variant="secondary">{q.row_count} 行</Badge>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDuration(q.execution_time)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 快速操作 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">快速操作</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: '上传数据', desc: '导入 CSV/Excel 文件', path: '/datasources', icon: Database },
                { label: '自然语言查询', desc: '用中文描述查询需求', path: '/query', icon: Search },
                { label: '创建图表', desc: '数据可视化分析', path: '/visualization', icon: FileText },
                { label: '生成报告', desc: '自动生成分析报告', path: '/reports', icon: FileText },
              ].map((action) => (
                <Button
                  key={action.label}
                  variant="outline"
                  className="h-auto flex-col items-start gap-1 p-4"
                  onClick={() => navigate(action.path)}
                >
                  <action.icon className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm font-medium">{action.label}</span>
                  <span className="text-xs text-muted-foreground">{action.desc}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

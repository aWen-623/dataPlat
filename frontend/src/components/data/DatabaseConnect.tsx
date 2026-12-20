import { useState } from 'react'
import { Database, Loader2, CheckCircle, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { dataSourceApi } from '@/services/api'
import type { DatabaseConnectForm, DataSource } from '@/types'

interface DatabaseConnectProps {
  onConnect?: (ds: DataSource) => void
}

export default function DatabaseConnect({ onConnect }: DatabaseConnectProps) {
  const [form, setForm] = useState<DatabaseConnectForm>({
    name: '',
    db_type: 'mysql',
    host: 'localhost',
    port: 3306,
    database: '',
    user: '',
    password: '',
  })
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleChange = (field: keyof DatabaseConnectForm, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setError(null)
    setSuccess(false)
  }

  const handleTypeChange = (type: DatabaseConnectForm['db_type']) => {
    const defaultPorts: Record<string, number> = {
      mysql: 3306,
      postgresql: 5432,
      sqlite: 0,
    }
    setForm((prev) => ({ ...prev, db_type: type, port: defaultPorts[type] || 3306 }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.database) {
      setError('请填写必填字段')
      return
    }

    setConnecting(true)
    setError(null)

    try {
      const res = await dataSourceApi.connectDatabase(form)
      setSuccess(true)
      onConnect?.(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : '连接失败')
      setSuccess(false)
    } finally {
      setConnecting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Database className="h-5 w-5" />
          数据库连接
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">连接名称 *</label>
              <Input
                placeholder="我的数据库"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">数据库类型</label>
              <Select value={form.db_type} onValueChange={handleTypeChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mysql">MySQL</SelectItem>
                  <SelectItem value="postgresql">PostgreSQL</SelectItem>
                  <SelectItem value="sqlite">SQLite</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.db_type !== 'sqlite' && (
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-2">
                <label className="text-sm font-medium">主机</label>
                <Input
                  placeholder="localhost"
                  value={form.host}
                  onChange={(e) => handleChange('host', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">端口</label>
                <Input
                  type="number"
                  value={form.port}
                  onChange={(e) => handleChange('port', parseInt(e.target.value) || 0)}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">数据库名 *</label>
            <Input
              placeholder={form.db_type === 'sqlite' ? '/path/to/database.db' : 'database_name'}
              value={form.database}
              onChange={(e) => handleChange('database', e.target.value)}
            />
          </div>

          {form.db_type !== 'sqlite' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">用户名</label>
                <Input
                  placeholder="root"
                  value={form.user}
                  onChange={(e) => handleChange('user', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">密码</label>
                <Input
                  type="password"
                  placeholder="••••••"
                  value={form.password}
                  onChange={(e) => handleChange('password', e.target.value)}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <XCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle className="h-4 w-4" />
              连接成功
            </div>
          )}

          <Button type="submit" disabled={connecting} className="w-full">
            {connecting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                连接中...
              </>
            ) : (
              '测试连接'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

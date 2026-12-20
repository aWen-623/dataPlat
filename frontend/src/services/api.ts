import axios from 'axios'
import type {
  DataSource,
  DataSourceList,
  DatabaseConnectForm,
  DataPreviewResponse,
  QueryRequest,
  QueryResult,
  QueryHistoryItem,
  ChartRecommendResponse,
  Report,
  ModelStatus,
  DashboardStats,
  MessageResponse,
  OcrResult,
} from '@/types'

const http = axios.create({
  // 默认走相对路径：开发环境由 vite proxy 转发，生产环境由 nginx 反代 /api
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

// 报告导出需要读取响应头（真实文件名），因此使用不走响应拦截器的实例
const rawHttp = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 60000,
})

function parseFilename(disposition?: string): string {
  if (!disposition) return ''
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (utf8Match?.[1]) {
    try { return decodeURIComponent(utf8Match[1].trim()) } catch { return utf8Match[1].trim() }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(disposition)
  return plainMatch?.[1]?.trim() || ''
}

// 响应拦截器：直接返回 response.data
http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.detail || error.message || '请求失败'
    console.error('API Error:', message)
    return Promise.reject(new Error(message))
  }
)

// ==================== 仪表盘 ====================
export const dashboardApi = {
  getStats: () => http.get<any, DashboardStats>('/dashboard/stats'),
  getRecentQueries: (limit = 10) =>
    http.get<any, QueryHistoryItem[]>('/dashboard/recent-queries', { params: { limit } }),
}

// ==================== 数据源 ====================
export const dataSourceApi = {
  list: (skip = 0, limit = 20) =>
    http.get<any, DataSourceList>('/datasources', { params: { skip, limit } }),

  upload: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return http.post<any, DataSource>('/datasources/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
  },

  connectDatabase: (form: DatabaseConnectForm) =>
    http.post<any, DataSource>('/datasources/connect', form),

  get: (id: number) => http.get<any, DataSource>(`/datasources/${id}`),

  delete: (id: number) => http.delete<any, MessageResponse>(`/datasources/${id}`),

  preview: (id: number, limit = 50) =>
    http.get<any, DataPreviewResponse>(`/datasources/${id}/preview`, { params: { limit } }),
}

// ==================== OCR ====================
export const ocrApi = {
  upload: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return http.post<any, OcrResult>('/report/ocr', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
  },
}

// ==================== 查询 ====================
export const queryApi = {
  nl2sql: (request: QueryRequest) =>
    http.post<any, { sql: string; explanation?: string }>('/query/nl2sql', request),

  execute: (request: QueryRequest) =>
    http.post<any, QueryResult>('/query/execute', request),

  getHistory: (datasourceId?: number, limit = 50) =>
    http.get<any, QueryHistoryItem[]>('/query/history', {
      params: { datasource_id: datasourceId, limit },
    }),
}

// ==================== 可视化 ====================
export const visualizationApi = {
  recommend: (data: {
    columns: string[]
    column_types: Record<string, string>
    sample_data: Record<string, unknown>[]
    row_count: number
  }) => http.post<any, ChartRecommendResponse>('/visualization/recommend', data),
}

// ==================== 报告 ====================
export const reportApi = {
  list: (datasourceId?: number, limit = 20) =>
    http.get<any, Report[]>('/report/list', { params: { datasource_id: datasourceId, limit } }),

  generate: (data: { datasource_id: number; title?: string; sql?: string; question?: string }) =>
    http.post<any, Report>('/report/generate', data),

  export: (data: { report_id: number; format: 'pdf' | 'markdown' }) =>
    http.post<any, Blob>('/report/export', data, { responseType: 'blob' as any }),
}

// 导出报告并取回真实文件名（后端按 format 可能降级为 .md）
export async function exportReportFile(reportId: number, format: 'pdf' | 'markdown') {
  const res = await rawHttp.post('/report/export', { report_id: reportId, format }, { responseType: 'blob' })
  const name = parseFilename(res.headers['content-disposition'] as string)
  return { blob: res.data as Blob, filename: name }
}
export const modelApi = {
  getStatus: () => http.get<any, ModelStatus>('/models/status'),
  download: (modelName: string) =>
    http.post<any, { taskId: string }>('/models/download', { model_name: modelName }),
  health: () => http.get<any, { status: string; models: string[] }>('/models/health'),
}

// ==================== 统一 api 对象 ====================
export const api = {
  dashboard: dashboardApi,
  datasources: dataSourceApi,
  query: {
    nl2sql: async (question: string, dataSourceId: number) => {
      return queryApi.nl2sql({ datasource_id: dataSourceId, question })
    },
    execute: async (sql: string, dataSourceId: number, question?: string) => {
      return queryApi.execute({ datasource_id: dataSourceId, sql, question })
    },
    getHistory: queryApi.getHistory,
  },
  visualization: {
    recommend: async (columns: string[], columnTypes: Record<string, string>, sampleData: Record<string, unknown>[], rowCount: number) => {
      return visualizationApi.recommend({ columns, column_types: columnTypes, sample_data: sampleData, row_count: rowCount })
    },
  },
  report: {
    generate: async (dataSourceId: number, question?: string, sql?: string, title?: string) => {
      return reportApi.generate({ datasource_id: dataSourceId, question, sql, title })
    },
    exportFile: exportReportFile,
    list: reportApi.list,
  },
  models: {
    status: modelApi.getStatus,
    download: modelApi.download,
    health: modelApi.health,
  },
}

export default api

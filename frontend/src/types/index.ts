// ========== 数据源 ==========
export interface DataSource {
  id: number
  name: string
  source_type: 'file' | 'database'
  table_name?: string
  row_count: number
  column_info?: ColumnInfo[]
  created_at?: string
}

export interface ColumnInfo {
  name: string
  type: string
  nullable?: boolean
  unique_count?: number
}

export interface DataSourceList {
  total: number
  items: DataSource[]
}

// ========== 数据库连接 ==========
export interface DatabaseConnectForm {
  name: string
  db_type: 'mysql' | 'postgresql' | 'sqlite'
  host: string
  port: number
  database: string
  user: string
  password: string
  table_name?: string
}

// ========== 查询 ==========
export interface QueryRequest {
  datasource_id: number
  question?: string
  sql?: string
}

export interface QueryResult {
  columns: string[]
  rows: Record<string, unknown>[]
  row_count: number
  execution_time: number
}

export interface QueryHistoryItem {
  id: number
  datasource_id: number
  natural_query?: string
  sql_query: string
  row_count: number
  execution_time: number
  success: boolean
  error_message?: string
  created_at?: string
}

// ========== 图表 ==========
export type ChartType = 'line' | 'bar' | 'pie' | 'scatter' | 'horizontal_bar' | 'table'

export interface ChartConfig {
  type: ChartType
  title: string
  xAxis?: string
  yAxis?: string
  xLabel?: string
  yLabel?: string
  dataKey?: string
  nameKey?: string
  colors: string[]
  showLegend?: boolean
  showGrid?: boolean
  width?: number
  height?: number
}

export interface ChartData {
  name: string
  value: number
  [key: string]: string | number
}

export interface ChartRecommendation {
  chart_type: string
  title: string
  x_column?: string
  y_column?: string
  reason: string
  config?: Record<string, unknown>
}

export interface ChartRecommendResponse {
  recommendations: ChartRecommendation[]
}

// ========== 报告 ==========
export interface Report {
  id?: number
  title: string
  content?: string
  summary?: string
  created_at?: string
}

export interface ReportTemplate {
  id: string
  name: string
  description: string
  sections: string[]
}

// ========== 模型 ==========
export interface ModelInfo {
  name: string
  status: 'running' | 'stopped' | 'downloading' | 'error'
  downloaded?: boolean
  size?: string
  parameterSize?: string
  quantization?: string
  downloadProgress?: number
}

export interface ModelStatus {
  online: boolean
  currentModel: string | null
  models: ModelInfo[]
}

// ========== 仪表盘 ==========
export interface DashboardStats {
  datasource_count: number
  query_count: number
  report_count: number
  model_online: boolean
}

// ========== 数据预览 ==========
export interface DataPreviewResponse {
  columns: string[]
  rows: Record<string, unknown>[]
  total: number
}

// ========== OCR ==========
export interface OcrResult {
  text: string
  tables: Record<string, unknown>[]
  confidence: number
}

// ========== 通用 ==========
export interface MessageResponse {
  message: string
  success: boolean
}

// Keep for backward compatibility with components that use it
export type ApiResponse<T> = T

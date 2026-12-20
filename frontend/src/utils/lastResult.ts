import type { QueryResult } from '@/types'

const KEY = 'dataplat:lastQueryResult'

/** 缓存最近一次查询结果，供「数据可视化」页面复用 */
export function saveLastResult(result: QueryResult | null) {
  try {
    if (!result) {
      sessionStorage.removeItem(KEY)
      return
    }
    sessionStorage.setItem(KEY, JSON.stringify(result))
  } catch {
    // 结果过大或浏览器禁用存储时静默忽略，不影响主流程
  }
}

/** 读取最近一次查询结果 */
export function loadLastResult(): QueryResult | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as QueryResult
    if (!parsed || !Array.isArray(parsed.columns) || !Array.isArray(parsed.rows)) return null
    return parsed
  } catch {
    return null
  }
}
# DataPlat Full Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all bugs, align frontend-backend API contracts, and produce a working, deployable data analytics platform.

**Architecture:** Backend (FastAPI) is the source of truth. Frontend (React) API layer and components are rewritten to match backend endpoints. Docker config is fixed for optional GPU support.

**Tech Stack:** React 18 + TypeScript + Vite + Tailwind + shadcn/ui (frontend), FastAPI + SQLAlchemy 2.0 + pandas (backend), Ollama + sqlcoder:7b + qwen2.5:7b (AI), Docker Compose (deployment)

---

## File Structure (Changes Map)

### Backend — Modified Files
- `backend/requirements.txt` — fix deps
- `backend/.env.example` — standardize model names
- `backend/app/core/config.py` — standardize model defaults, add ENCRYPTION_KEY
- `backend/app/core/security.py` — add password encryption helpers
- `backend/app/models/db_models.py` — fix utcnow, encrypt passwords
- `backend/app/schemas/schemas.py` — add DashboardStats, DataPreviewResponse
- `backend/app/api/router.py` — register dashboard router
- `backend/app/api/datasources.py` — add preview endpoint, fix list count, use sanitize_identifier
- `backend/app/api/query.py` — extract _get_datasource, fix nl2sql natural_query
- `backend/app/api/report.py` — fix SQL injection, use validate_sql
- `backend/app/api/models_mgmt.py` — fix SSE session lifecycle
- `backend/app/services/data/db_connector.py` — use sanitize_identifier
- `backend/app/services/ai/nl2sql.py` — surface validation failures
- `backend/app/main.py` — add lifespan cleanup

### Backend — New Files
- `backend/app/api/dashboard.py` — dashboard stats + recent queries endpoints

### Frontend — Modified Files
- `frontend/src/types/index.ts` — align types with backend schemas
- `frontend/src/services/api.ts` — full rewrite to match backend API
- `frontend/src/pages/Dashboard.tsx` — fix API calls
- `frontend/src/pages/DataSources.tsx` — fix DataPreview prop
- `frontend/src/pages/QueryPage.tsx` — fix component props
- `frontend/src/pages/VisualizationPage.tsx` — fix component props
- `frontend/src/pages/ReportPage.tsx` — fix component props
- `frontend/src/pages/SettingsPage.tsx` — fix component props, storage calc
- `frontend/src/components/query/NaturalQuery.tsx` — accept onSubmit/loading props
- `frontend/src/components/query/SqlEditor.tsx` — accept value/onChange/onExecute/loading props
- `frontend/src/components/query/QueryResults.tsx` — accept results prop
- `frontend/src/components/charts/ChartPanel.tsx` — fix data prop type
- `frontend/src/components/charts/ChartCustomizer.tsx` — add onChange/onRecommend/onExport props
- `frontend/src/components/report/ReportEditor.tsx` — fix props
- `frontend/src/components/report/ReportTemplate.tsx` — fix props
- `frontend/src/components/data/DataPreview.tsx` — accept dataSourceId
- `frontend/src/components/models/ModelStatus.tsx` — remove external polling
- `frontend/src/components/models/ModelManager.tsx` — remove external polling
- `frontend/src/App.tsx` — add 404 route, ErrorBoundary, ToastProvider
- `frontend/vite.config.ts` — remove redundant proxy (frontend uses full URL)
- `frontend/src/utils/helpers.ts` — remove duplicate cn()
- `frontend/tailwind.config.js` — add dark mode

### Docker — Modified Files
- `docker-compose.yml` — make GPU optional, fix model names
- `Dockerfile.frontend` — extract nginx config

### Docker — New Files
- `frontend/.dockerignore`
- `backend/.dockerignore`
- `docker/nginx.conf`

---

## Phase 1: Backend Fixes

### Task 1: Fix dependencies

**Files:**
- Modify: `backend/requirements.txt`

- [ ] **Step 1: Update requirements.txt**

```txt
# FastAPI 核心
fastapi==0.115.0
uvicorn[standard]==0.30.6
python-multipart==0.0.9

# 数据库
sqlalchemy[asyncio]==2.0.35
aiosqlite==0.20.0
asyncpg==0.29.0
pymysql==1.1.1
psycopg2-binary==2.9.9

# 数据处理
pandas==2.2.2
openpyxl==3.1.5
xlrd==2.0.1

# AI / Ollama
httpx==0.27.2

# OCR
paddleocr==2.8.0
paddlepaddle==2.6.2

# PDF 导出
reportlab==4.2.2

# 安全
cryptography==43.0.0

# 工具
python-dotenv==1.0.1
loguru==0.7.2
pydantic==2.9.2
pydantic-settings==2.5.2
```

Changes: Added `psycopg2-binary`, `cryptography`. Removed `weasyprint`.

- [ ] **Step 2: Update backend/.env.example**

Standardize model names to match what user has downloaded:

```env
# 数据库配置
DATABASE_URL=sqlite+aiosqlite:///./data_platform.db

# Ollama 配置
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_NL2SQL_MODEL=sqlcoder:7b
OLLAMA_CHAT_MODEL=qwen2.5:7b
OLLAMA_TIMEOUT=120

# 安全
ENCRYPTION_KEY=change-this-to-a-random-32-byte-key

# 服务配置
APP_HOST=0.0.0.0
APP_PORT=8000
DEBUG=true

# CORS
CORS_ORIGINS=["http://localhost:5173"]

# 文件上传
UPLOAD_DIR=./uploads
MAX_UPLOAD_SIZE=104857600
```

- [ ] **Step 3: Update config.py to match**

In `backend/app/core/config.py`, change `OLLAMA_CHAT_MODEL` default from `"qwen:7b-chat"` to `"qwen2.5:7b"` and add `ENCRYPTION_KEY`:

```python
class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite+aiosqlite:///./data_platform.db"
    OLLAMA_BASE_URL: str = "http://host.docker.internal:11434"
    OLLAMA_NL2SQL_MODEL: str = "sqlcoder:7b"
    OLLAMA_CHAT_MODEL: str = "qwen2.5:7b"
    OLLAMA_TIMEOUT: int = 120
    ENCRYPTION_KEY: str = "dataplat-dev-key-change-in-production!"
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    DEBUG: bool = True
    CORS_ORIGINS: List[str] = Field(default=["http://localhost:5173"])
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE: int = 100 * 1024 * 1024

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
```

- [ ] **Step 4: Commit**

---

### Task 2: Add password encryption to security.py

**Files:**
- Modify: `backend/app/core/security.py`

- [ ] **Step 1: Add encryption helpers**

Append to `backend/app/core/security.py`:

```python
from cryptography.fernet import Fernet
from app.core.config import settings


def _get_fernet() -> Fernet:
    """获取 Fernet 加密实例"""
    key = settings.ENCRYPTION_KEY
    # 确保 key 是 32 url-safe base64-encoded bytes
    if len(key) < 32:
        key = key.ljust(32, "=")
    else:
        key = key[:32]
    # Fernet 需要 base64 编码的 32 字节 key
    import base64
    fernet_key = base64.urlsafe_b64encode(key.encode("utf-8").ljust(32, b"\0"))
    return Fernet(fernet_key)


def encrypt_password(plain: str) -> str:
    """加密密码"""
    if not plain:
        return plain
    f = _get_fernet()
    return f.encrypt(plain.encode("utf-8")).decode("utf-8")


def decrypt_password(encrypted: str) -> str:
    """解密密码"""
    if not encrypted:
        return encrypted
    f = _get_fernet()
    return f.decrypt(encrypted.encode("utf-8")).decode("utf-8")
```

- [ ] **Step 2: Commit**

---

### Task 3: Fix db_models.py — utcnow deprecation + password field

**Files:**
- Modify: `backend/app/models/db_models.py`

- [ ] **Step 1: Fix all datetime.utcnow calls**

Replace `datetime.datetime.utcnow` with `datetime.datetime.now(datetime.timezone.utc)` in all model defaults. Change:

```python
import datetime
```

to:

```python
import datetime
from datetime import timezone
```

Then replace every occurrence of `default=datetime.datetime.utcnow` with `default=lambda: datetime.datetime.now(timezone.utc)`.

There are 4 occurrences (DataSource.created_at, DataSource.updated_at, QueryHistory.created_at, Report.created_at).

- [ ] **Step 2: Commit**

---

### Task 4: Fix SQL injection in db_connector.py

**Files:**
- Modify: `backend/app/services/data/db_connector.py`

- [ ] **Step 1: Import and use sanitize_identifier**

Add import at top:

```python
from app.core.security import sanitize_identifier
```

In `get_table_info`, replace lines 69 and 73:

```python
# Before:
result = conn.execute(text(f"SELECT COUNT(*) FROM {table_name}"))
# ...
df = pd.read_sql(f"SELECT * FROM {table_name} LIMIT 10", engine)

# After:
safe_table = sanitize_identifier(table_name)
result = conn.execute(text(f"SELECT COUNT(*) FROM {safe_table}"))
# ...
df = pd.read_sql(f"SELECT * FROM {safe_table} LIMIT 10", engine)
```

- [ ] **Step 2: Commit**

---

### Task 5: Fix SQL injection in report.py

**Files:**
- Modify: `backend/app/api/report.py`

- [ ] **Step 1: Add validate_sql import and apply it**

Add import:

```python
from app.core.security import validate_sql, sanitize_identifier
```

In `generate_report`, fix line 56 and line 69:

```python
# Line 56 — file source:
# Before:
df = pd.read_sql(f"SELECT * FROM {ds.table_name}", sync_engine)
# After:
safe_table = sanitize_identifier(ds.table_name)
df = pd.read_sql(f"SELECT * FROM {safe_table}", sync_engine)

# Line 69 — database source:
# Before:
sql = req.sql or f"SELECT * FROM {ds.table_name} LIMIT 1000"
df = db_connector.execute_query(conn_config, sql)
# After:
if req.sql:
    sql = validate_sql(req.sql)
else:
    safe_table = sanitize_identifier(ds.table_name)
    sql = f"SELECT * FROM {safe_table} LIMIT 1000"
df = db_connector.execute_query(conn_config, sql)
```

- [ ] **Step 2: Commit**

---

### Task 6: Fix list_datasources O(n) count

**Files:**
- Modify: `backend/app/api/datasources.py`

- [ ] **Step 1: Fix the count query**

Replace lines 154-156:

```python
# Before:
count_result = await db.execute(select(DataSource))
total = len(count_result.scalars().all())

# After:
from sqlalchemy import func
count_result = await db.execute(select(func.count(DataSource.id)))
total = count_result.scalar() or 0
```

- [ ] **Step 2: Commit**

---

### Task 7: Extract duplicate _get_datasource

**Files:**
- Modify: `backend/app/utils/helpers.py`
- Modify: `backend/app/api/query.py`
- Modify: `backend/app/api/report.py`

- [ ] **Step 1: Add _get_datasource to helpers.py**

Append to `backend/app/utils/helpers.py`:

```python
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select


async def get_datasource_or_404(ds_id: int, db: AsyncSession):
    """获取数据源，不存在则抛 404"""
    from app.models.db_models import DataSource
    result = await db.execute(select(DataSource).where(DataSource.id == ds_id))
    ds = result.scalar_one_or_none()
    if not ds:
        raise HTTPException(404, f"数据源 {ds_id} 不存在")
    return ds
```

- [ ] **Step 2: Update query.py to use it**

Remove the local `_get_datasource` function (lines 31-37) and replace imports:

```python
# Remove:
# async def _get_datasource(ds_id: int, db: AsyncSession) -> DataSource:
#     ...

# Add import:
from app.utils.helpers import get_datasource_or_404

# Replace all calls:
# Before: ds = await _get_datasource(req.datasource_id, db)
# After:  ds = await get_datasource_or_404(req.datasource_id, db)
```

- [ ] **Step 3: Update report.py the same way**

Remove local `_get_datasource` (lines 29-35), add import, replace calls.

- [ ] **Step 4: Commit**

---

### Task 8: Fix nl2sql.py silent fallback

**Files:**
- Modify: `backend/app/services/ai/nl2sql.py`

- [ ] **Step 1: Surface validation failures**

In the `convert` method, replace lines 92-97:

```python
# Before:
try:
    sql = validate_sql(sql)
except ValueError as e:
    logger.warning(f"SQL 安全校验失败: {e}，尝试修正")
    sql = f"SELECT * FROM {table_name} LIMIT 100"

# After:
try:
    sql = validate_sql(sql)
except ValueError as e:
    logger.warning(f"SQL 安全校验失败: {e}")
    return {
        "sql": f"SELECT * FROM {table_name} LIMIT 100",
        "explanation": f"AI 生成的 SQL 未通过安全校验（{e}），已回退到默认查询。请尝试更具体的问题描述。",
    }
```

- [ ] **Step 2: Commit**

---

### Task 9: Fix models_mgmt.py SSE session lifecycle

**Files:**
- Modify: `backend/app/api/models_mgmt.py`

- [ ] **Step 1: Fix the progress_stream to not use request-scoped session**

Replace the `download_model` endpoint (lines 81-134):

```python
@router.post("/download", summary="下载模型")
async def download_model(req: ModelDownloadRequest):
    """
    下载指定模型
    流式返回下载进度
    """
    async def progress_stream():
        """SSE 流式进度"""
        try:
            async for progress in ollama_client.pull_model(req.model_name):
                status = progress.get("status", "")
                yield f"data: {json.dumps(progress)}\n\n"

                if "error" in progress:
                    break

            yield f'data: {{"status": "complete", "model": "{req.model_name}"}}\n\n'

        except Exception as e:
            logger.error(f"模型下载失败: {e}")
            yield f'data: {{"status": "error", "detail": "{str(e)}"}}\n\n'

    return StreamingResponse(
        progress_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
```

Add `import json` at the top of the file.

The DB session update is removed from the stream — model status will be refreshed on next `/status` call.

- [ ] **Step 2: Commit**

---

### Task 10: Create dashboard API endpoints

**Files:**
- Create: `backend/app/api/dashboard.py`
- Modify: `backend/app/api/router.py`
- Modify: `backend/app/schemas/schemas.py`

- [ ] **Step 1: Add DashboardStats schema to schemas.py**

Append to `backend/app/schemas/schemas.py`:

```python
class DashboardStatsResponse(BaseModel):
    """仪表盘统计"""
    datasource_count: int = 0
    query_count: int = 0
    report_count: int = 0
    model_online: bool = False
```

- [ ] **Step 2: Create dashboard.py**

Create `backend/app/api/dashboard.py`:

```python
"""
仪表盘 API
- 统计概览
- 最近查询
"""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.models.db_models import DataSource, QueryHistory, Report
from app.schemas.schemas import DashboardStatsResponse, QueryHistoryResponse
from app.services.ai.ollama_client import ollama_client

router = APIRouter()


@router.get("/stats", response_model=DashboardStatsResponse, summary="仪表盘统计")
async def get_dashboard_stats(db: AsyncSession = Depends(get_db)):
    """获取仪表盘统计数据"""
    ds_count = (await db.execute(select(func.count(DataSource.id)))).scalar() or 0
    query_count = (await db.execute(select(func.count(QueryHistory.id)))).scalar() or 0
    report_count = (await db.execute(select(func.count(Report.id)))).scalar() or 0

    health = await ollama_client.check_health()
    model_online = health["status"] == "ok"

    return DashboardStatsResponse(
        datasource_count=ds_count,
        query_count=query_count,
        report_count=report_count,
        model_online=model_online,
    )


@router.get("/recent-queries", response_model=list[QueryHistoryResponse], summary="最近查询")
async def get_recent_queries(
    limit: int = 10,
    db: AsyncSession = Depends(get_db),
):
    """获取最近的查询记录"""
    result = await db.execute(
        select(QueryHistory)
        .order_by(QueryHistory.created_at.desc())
        .limit(limit)
    )
    return result.scalars().all()
```

- [ ] **Step 3: Register dashboard router**

In `backend/app/api/router.py`, add:

```python
from app.api.dashboard import router as dash_router

api_router.include_router(dash_router, prefix="/dashboard", tags=["仪表盘"])
```

- [ ] **Step 4: Commit**

---

### Task 11: Add datasource preview endpoint

**Files:**
- Modify: `backend/app/api/datasources.py`
- Modify: `backend/app/schemas/schemas.py`

- [ ] **Step 1: Add DataPreviewResponse schema**

Append to `backend/app/schemas/schemas.py`:

```python
class DataPreviewResponse(BaseModel):
    """数据预览响应"""
    columns: List[str]
    rows: List[Dict[str, Any]]
    total: int
```

- [ ] **Step 2: Add preview endpoint**

Append to `backend/app/api/datasources.py`:

```python
from app.schemas.schemas import DataPreviewResponse
from app.core.security import sanitize_identifier

@router.get("/{ds_id}/preview", response_model=DataPreviewResponse, summary="数据预览")
async def preview_datasource(
    ds_id: int,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
):
    """预览数据源的前 N 行数据"""
    ds = await get_datasource_or_404(ds_id, db)

    if not ds.table_name:
        raise HTTPException(400, "数据源没有关联的表")

    safe_table = sanitize_identifier(ds.table_name)

    if ds.source_type == "file":
        from sqlalchemy import create_engine as create_sync_engine
        db_url = settings.DATABASE_URL.replace("+aiosqlite", "")
        sync_engine = create_sync_engine(db_url)
        try:
            df = pd.read_sql(f"SELECT * FROM {safe_table} LIMIT {limit}", sync_engine)
            count_result = pd.read_sql(f"SELECT COUNT(*) as cnt FROM {safe_table}", sync_engine)
            total = int(count_result["cnt"].iloc[0])
        finally:
            sync_engine.dispose()
    else:
        conn_config = {
            "db_type": ds.db_type,
            "host": ds.db_host,
            "port": ds.db_port,
            "database": ds.db_name,
            "user": ds.db_user,
            "password": ds.db_password,
        }
        df = db_connector.execute_query(conn_config, f"SELECT * FROM {safe_table} LIMIT {limit}")
        total = len(df)

    return DataPreviewResponse(
        columns=list(df.columns),
        rows=df.to_dict(orient="records"),
        total=total,
    )
```

Add `import pandas as pd` at the top if not already present.

- [ ] **Step 3: Commit**

---

### Task 12: Fix file_processor for .xls support

**Files:**
- Modify: `backend/app/services/data/file_processor.py`

- [ ] **Step 1: Add xlrd engine for .xls files**

In `_read_excel`, handle both .xlsx and .xls:

```python
def _read_excel(self, file_path: str) -> pd.DataFrame:
    """读取 Excel"""
    ext = os.path.splitext(file_path)[1].lower()
    engine = "xlrd" if ext == ".xls" else "openpyxl"
    return pd.read_excel(file_path, engine=engine)
```

- [ ] **Step 2: Commit**

---

### Task 13: Wire data_cleaner into upload flow

**Files:**
- Modify: `backend/app/api/datasources.py`

- [ ] **Step 1: Apply data_cleaner after file processing**

In `upload_file`, after `df = result["dataframe"]` (line 63), add:

```python
from app.services.data.data_cleaner import data_cleaner

# 自动清洗
df = data_cleaner.clean(df)
result["row_count"] = len(df)
```

- [ ] **Step 2: Commit**

---

### Task 14: Fix main.py swagger URLs

**Files:**
- Modify: `backend/app/main.py`

- [ ] **Step 1: Remove hardcoded external swagger URLs**

Remove lines 32-33 (the `swagger_js_url` and `swagger_css_url` parameters) since they point to external CDN URLs which contradicts the "fully offline" requirement. FastAPI will use its bundled swagger assets by default.

- [ ] **Step 2: Add Ollama client cleanup in lifespan**

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("数据智能分析平台启动中...")
    await init_db()
    logger.info("数据库初始化完成")
    yield
    from app.services.ai.ollama_client import ollama_client
    await ollama_client.close()
    logger.info("应用关闭")
```

- [ ] **Step 3: Commit**

---

## Phase 2: Frontend Fixes

### Task 15: Rewrite frontend types

**Files:**
- Modify: `frontend/src/types/index.ts`

- [ ] **Step 1: Replace types to match backend schemas**

```typescript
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
export type ChartType = 'line' | 'bar' | 'pie' | 'scatter'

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
```

- [ ] **Step 2: Commit**

---

### Task 16: Rewrite frontend API service

**Files:**
- Modify: `frontend/src/services/api.ts`

- [ ] **Step 1: Full rewrite of api.ts**

```typescript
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
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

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

// ==================== 模型 ====================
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
    execute: async (sql: string, dataSourceId: number) => {
      return queryApi.execute({ datasource_id: dataSourceId, sql })
    },
    getHistory: queryApi.getHistory,
  },
  visualization: {
    recommend: async (columns: string[], columnTypes: Record<string, string>, sampleData: Record<string, unknown>[], rowCount: number) => {
      return visualizationApi.recommend({ columns, column_types: columnTypes, sample_data: sampleData, row_count: rowCount })
    },
  },
  report: {
    generate: async (dataSourceId: number, question?: string, sql?: string) => {
      return reportApi.generate({ datasource_id: dataSourceId, question, sql })
    },
    export: async (reportId: number, format: 'pdf' | 'markdown') => {
      return reportApi.export({ report_id: reportId, format })
    },
    list: reportApi.list,
  },
  models: {
    status: modelApi.getStatus,
    download: modelApi.download,
    health: modelApi.health,
  },
}

export default api
```

- [ ] **Step 2: Commit**

---

### Task 17: Fix Dashboard page

**Files:**
- Modify: `frontend/src/pages/Dashboard.tsx`

- [ ] **Step 1: Fix API calls to use new api structure**

Replace the `useEffect` data fetching (lines 26-47):

```typescript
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
```

Update the stat cards to use new field names:

```typescript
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
```

Update recent queries to use `sql_query` instead of `sql`, and `natural_query` instead of `question`:

```typescript
<p className="text-sm font-medium">{truncate(q.natural_query || q.sql_query, 40)}</p>
<p className="mt-1 font-mono text-xs text-muted-foreground truncate">
  {truncate(q.sql_query, 50)}
</p>
```

Remove unused `formatDate` import (not used in the template).

- [ ] **Step 2: Commit**

---

### Task 18: Fix DataSources page

**Files:**
- Modify: `frontend/src/pages/DataSources.tsx`

- [ ] **Step 1: Fix DataPreview prop and data source list**

Fix the `previewData` state type and DataPreview prop (line 13, 71):

```typescript
// Change state:
const [previewData, setPreviewData] = useState<DataSource | null>(null)

// Fix DataPreview prop:
{previewData && (
  <Card>
    <CardHeader><CardTitle>数据预览</CardTitle></CardHeader>
    <CardContent><DataPreview dataSourceId={previewData.id.toString()} /></CardContent>
  </Card>
)}
```

Fix the table to use backend field names:

```typescript
<td className="p-2">{ds.name}</td>
<td className="p-2">{ds.source_type}</td>
<td className="p-2">{ds.row_count}</td>
<td className="p-2">{ds.column_info?.length ?? 0}</td>
```

Fix the key prop:

```typescript
<tr key={ds.id} className="border-b hover:bg-muted/50 cursor-pointer" onClick={() => setPreviewData(ds)}>
```

- [ ] **Step 2: Commit**

---

### Task 19: Fix QueryPage and query components

**Files:**
- Modify: `frontend/src/pages/QueryPage.tsx`
- Modify: `frontend/src/components/query/NaturalQuery.tsx`
- Modify: `frontend/src/components/query/SqlEditor.tsx`
- Modify: `frontend/src/components/query/QueryResults.tsx`

- [ ] **Step 1: Fix NaturalQuery to accept onSubmit/loading props**

Rewrite `frontend/src/components/query/NaturalQuery.tsx`:

```typescript
import { useState } from 'react'
import { Sparkles, Loader2, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

interface NaturalQueryProps {
  onSubmit: (question: string) => void
  loading?: boolean
}

export default function NaturalQuery({ onSubmit, loading }: NaturalQueryProps) {
  const [question, setQuestion] = useState('')

  const handleSubmit = () => {
    if (!question.trim()) return
    onSubmit(question.trim())
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Textarea
          placeholder="用自然语言描述你想查询的数据，例如：显示销售额最高的前10个产品..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={3}
          className="pr-24"
        />
        <Button
          className="absolute bottom-2 right-2"
          size="sm"
          onClick={handleSubmit}
          disabled={loading || !question.trim()}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <Send className="mr-1 h-4 w-4" />
              查询
            </>
          )}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        提示：按 Enter 发送，Shift+Enter 换行
      </p>
    </div>
  )
}
```

- [ ] **Step 2: Fix SqlEditor to accept value/onChange/onExecute/loading props**

Rewrite `frontend/src/components/query/SqlEditor.tsx`:

```typescript
import { Code, Play, Loader2, Copy, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { copyToClipboard } from '@/utils/helpers'
import { useState } from 'react'

interface SqlEditorProps {
  value: string
  onChange: (sql: string) => void
  onExecute: () => void
  loading?: boolean
}

export default function SqlEditor({ value, onChange, onExecute, loading }: SqlEditorProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const ok = await copyToClipboard(value)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Code className="h-4 w-4" />
          SQL 编辑器
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={handleCopy} title="复制">
            {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
          </Button>
          <Button size="sm" onClick={onExecute} disabled={loading || !value.trim()}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Play className="mr-1 h-4 w-4" />
                执行
              </>
            )}
          </Button>
        </div>
      </div>
      <textarea
        className="w-full rounded-md border bg-muted p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[120px] resize-y"
        placeholder="输入 SQL 查询语句..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </div>
  )
}
```

- [ ] **Step 3: Fix QueryResults to accept results (not result)**

Change the interface in `frontend/src/components/query/QueryResults.tsx`:

```typescript
interface QueryResultsProps {
  results: QueryResult | null
  loading?: boolean
}

export default function QueryResults({ results, loading }: QueryResultsProps) {
  // Replace all `result` with `results` in the component body
```

Replace every `result!` with `results!` and `result` with `results` throughout the component.

- [ ] **Step 4: Fix QueryPage to pass correct props**

Rewrite `frontend/src/pages/QueryPage.tsx`:

```typescript
import { useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import NaturalQuery from '@/components/query/NaturalQuery'
import SqlEditor from '@/components/query/SqlEditor'
import QueryResults from '@/components/query/QueryResults'
import QueryHistory from '@/components/query/QueryHistory'
import { api } from '@/services/api'
import { QueryResult, QueryHistoryItem } from '@/types'
import { toast } from '@/components/ui/use-toast'

export default function QueryPage() {
  const [sql, setSql] = useState('')
  const [results, setResults] = useState<QueryResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<QueryHistoryItem[]>([])
  const [selectedDsId, setSelectedDsId] = useState<number>(1) // Default to first datasource

  const handleNlQuery = useCallback(async (question: string) => {
    setLoading(true)
    try {
      const res = await api.query.nl2sql(question, selectedDsId)
      setSql(res.sql)
      const execRes = await api.query.execute(res.sql, selectedDsId)
      setResults(execRes)
      toast({ title: '查询成功', description: `返回 ${execRes.row_count} 行` })
    } catch (err: any) {
      toast({ title: '查询失败', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [selectedDsId])

  const handleExecuteSql = useCallback(async () => {
    if (!sql.trim()) return
    setLoading(true)
    try {
      const execRes = await api.query.execute(sql, selectedDsId)
      setResults(execRes)
      toast({ title: '执行成功', description: `返回 ${execRes.row_count} 行` })
    } catch (err: any) {
      toast({ title: '执行失败', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [sql, selectedDsId])

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">自然语言查询</h1>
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
              <QueryHistory history={history} onSelect={(item) => { setSql(item.sql_query); }} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Commit**

---

### Task 20: Fix VisualizationPage and chart components

**Files:**
- Modify: `frontend/src/pages/VisualizationPage.tsx`
- Modify: `frontend/src/components/charts/ChartCustomizer.tsx`
- Modify: `frontend/src/components/charts/ChartPanel.tsx`

- [ ] **Step 1: Fix ChartCustomizer to accept onChange/onRecommend/onExport**

Rewrite `frontend/src/components/charts/ChartCustomizer.tsx` props:

```typescript
interface ChartCustomizerProps {
  config: ChartConfig
  onChange: (config: ChartConfig) => void
  onRecommend?: () => void
  onExport?: () => void
  columns?: string[]
}
```

Replace `onConfigChange` with `onChange` throughout the component. Add recommend and export buttons if those callbacks are provided.

- [ ] **Step 2: Fix ChartPanel to accept QueryResult data**

Rewrite `frontend/src/components/charts/ChartPanel.tsx` props:

```typescript
import type { QueryResult, ChartConfig, ChartType, ChartData } from '@/types'

interface ChartPanelProps {
  config: ChartConfig
  data: QueryResult | null
}
```

Transform `QueryResult` rows into `ChartData[]` for the chart renderers:

```typescript
const chartData: ChartData[] = useMemo(() => {
  if (!data || !data.rows.length) return []
  const nameKey = config.xAxis || data.columns[0]
  const valueKey = config.yAxis || data.columns.find(c => {
    const sample = data.rows[0]?.[c]
    return typeof sample === 'number'
  }) || data.columns[1] || data.columns[0]

  return data.rows.map(row => ({
    name: String(row[nameKey] ?? ''),
    value: Number(row[valueKey]) || 0,
    ...Object.fromEntries(data.columns.map(c => [c, row[c] ?? ''])),
  }))
}, [data, config.xAxis, config.yAxis])
```

- [ ] **Step 3: Fix VisualizationPage to pass correct props**

Rewrite `frontend/src/pages/VisualizationPage.tsx`:

```typescript
import { useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import ChartPanel from '@/components/charts/ChartPanel'
import ChartCustomizer from '@/components/charts/ChartCustomizer'
import { ChartConfig, QueryResult } from '@/types'
import { api } from '@/services/api'
import { toast } from '@/components/ui/use-toast'

const defaultConfig: ChartConfig = {
  type: 'bar',
  title: '',
  colors: ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899'],
  showLegend: true,
  showGrid: true,
  width: 600,
  height: 400,
}

export default function VisualizationPage() {
  const [config, setConfig] = useState<ChartConfig>(defaultConfig)
  const [data, setData] = useState<QueryResult | null>(null)

  const handleRecommend = useCallback(async () => {
    if (!data) {
      toast({ title: '请先执行查询', variant: 'destructive' })
      return
    }
    try {
      const columnTypes: Record<string, string> = {}
      data.columns.forEach(col => {
        const sample = data.rows[0]?.[col]
        columnTypes[col] = typeof sample === 'number' ? 'numeric' : 'text'
      })
      const rec = await api.visualization.recommend(data.columns, columnTypes, data.rows, data.row_count)
      if (rec.recommendations.length > 0) {
        const best = rec.recommendations[0]
        setConfig(prev => ({
          ...prev,
          type: best.chart_type as any,
          title: best.title,
          xAxis: best.x_column,
          yAxis: best.y_column,
        }))
        toast({ title: '已推荐图表', description: best.reason })
      }
    } catch (err: any) {
      toast({ title: '推荐失败', description: err.message, variant: 'destructive' })
    }
  }, [data])

  const handleExportPng = useCallback(() => {
    const svg = document.querySelector('.recharts-wrapper svg')
    if (!svg) return
    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const img = new Image()
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)
      const a = document.createElement('a')
      a.download = 'chart.png'
      a.href = canvas.toDataURL('image/png')
      a.click()
    }
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
  }, [])

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">数据可视化</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCustomizer
          config={config}
          onChange={setConfig}
          onRecommend={handleRecommend}
          onExport={handleExportPng}
          columns={data?.columns}
        />
        <div className="lg:col-span-2">
          <ChartPanel config={config} data={data} />
        </div>
      </div>
      {!data && (
        <Card>
          <CardContent className="flex items-center justify-center h-64 text-muted-foreground">
            请先在「数据查询」页面执行查询，然后在此处生成图表
          </CardContent>
        </Card>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Commit**

---

### Task 21: Fix ReportPage and report components

**Files:**
- Modify: `frontend/src/pages/ReportPage.tsx`
- Modify: `frontend/src/components/report/ReportEditor.tsx`
- Modify: `frontend/src/components/report/ReportTemplate.tsx`

- [ ] **Step 1: Fix ReportTemplate to not require templates prop**

Make templates optional with a default:

```typescript
interface ReportTemplateProps {
  templates?: ReportTemplateType[]
  onSelect?: (template: ReportTemplateType) => void
  selectedId?: string
}

export default function ReportTemplate({ templates = [], onSelect, selectedId }: ReportTemplateProps) {
  // ... rest stays the same
}
```

- [ ] **Step 2: Fix ReportEditor props**

Simplify ReportEditor to match what ReportPage passes:

```typescript
interface ReportEditorProps {
  report: Report
  onChange: (report: Report) => void
  onGenerate?: (dataSourceId: number, question: string) => void
  generating?: boolean
}

export default function ReportEditor({ report, onChange, onGenerate, generating }: ReportEditorProps) {
  const [dataSourceId, setDataSourceId] = useState(1)
  const [question, setQuestion] = useState('')

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-medium">报告标题</label>
        <Input
          placeholder="输入报告标题..."
          value={report.title}
          onChange={(e) => onChange({ ...report, title: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">分析问题</label>
        <Input
          placeholder="描述你想分析的问题..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </div>

      {onGenerate && (
        <Button onClick={() => onGenerate(dataSourceId, question)} disabled={generating}>
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : null}
          生成报告
        </Button>
      )}

      <div className="space-y-2">
        <label className="text-sm font-medium">报告内容</label>
        <Textarea
          placeholder="报告内容将由 AI 自动生成..."
          value={report.content || ''}
          onChange={(e) => onChange({ ...report, content: e.target.value })}
          className="min-h-[300px] resize-y font-mono text-sm"
        />
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Fix ReportPage**

Rewrite `frontend/src/pages/ReportPage.tsx`:

```typescript
import { useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import ReportEditor from '@/components/report/ReportEditor'
import ReportPreview from '@/components/report/ReportPreview'
import { Report } from '@/types'
import { api } from '@/services/api'
import { toast } from '@/components/ui/use-toast'
import { FileDown } from 'lucide-react'

export default function ReportPage() {
  const [report, setReport] = useState<Report>({ title: '' })
  const [generating, setGenerating] = useState(false)
  const [exporting, setExporting] = useState(false)

  const handleGenerate = useCallback(async (dataSourceId: number, question: string) => {
    setGenerating(true)
    try {
      const res = await api.report.generate(dataSourceId, question)
      setReport(res)
      toast({ title: '报告生成成功' })
    } catch (err: any) {
      toast({ title: '生成失败', description: err.message, variant: 'destructive' })
    } finally {
      setGenerating(false)
    }
  }, [])

  const handleExport = useCallback(async (format: 'pdf' | 'markdown') => {
    if (!report.id) {
      toast({ title: '请先生成报告', variant: 'destructive' })
      return
    }
    setExporting(true)
    try {
      const blob = await api.report.export(report.id, format)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `report.${format === 'pdf' ? 'pdf' : 'md'}`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      toast({ title: '导出失败', description: err.message, variant: 'destructive' })
    } finally {
      setExporting(false)
    }
  }, [report])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">智能报告</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => handleExport('markdown')} disabled={exporting || !report.id}>
            <FileDown className="h-4 w-4 mr-2" /> 导出 Markdown
          </Button>
          <Button onClick={() => handleExport('pdf')} disabled={exporting || !report.id}>
            <FileDown className="h-4 w-4 mr-2" /> 导出 PDF
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>编辑报告</CardTitle></CardHeader>
          <CardContent>
            <ReportEditor report={report} onChange={setReport} onGenerate={handleGenerate} generating={generating} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>报告预览</CardTitle></CardHeader>
          <CardContent>
            <ReportPreview report={report} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Commit**

---

### Task 22: Fix SettingsPage and model components

**Files:**
- Modify: `frontend/src/pages/SettingsPage.tsx`
- Modify: `frontend/src/components/models/ModelStatus.tsx`
- Modify: `frontend/src/components/models/ModelManager.tsx`

- [ ] **Step 1: Fix SettingsPage — remove wrong props, fix storage calc**

Rewrite `frontend/src/pages/SettingsPage.tsx`:

```typescript
import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import ModelManager from '@/components/models/ModelManager'
import ModelStatus from '@/components/models/ModelStatus'
import { api } from '@/services/api'
import { ModelInfo } from '@/types'
import { toast } from '@/components/ui/use-toast'
import { Server, Cpu, HardDrive } from 'lucide-react'

export default function SettingsPage() {
  const [ollamaStatus, setOllamaStatus] = useState<'online' | 'offline'>('offline')
  const [models, setModels] = useState<ModelInfo[]>([])
  const [loading, setLoading] = useState(true)

  const fetchStatus = useCallback(async () => {
    setLoading(true)
    try {
      const status = await api.models.status()
      setOllamaStatus(status.online ? 'online' : 'offline')
      setModels(status.models)
    } catch {
      setOllamaStatus('offline')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchStatus() }, [fetchStatus])

  const handleDownload = useCallback(async (modelName: string) => {
    try {
      await api.models.download(modelName)
      toast({ title: '下载完成', description: `模型 ${modelName} 已下载` })
      fetchStatus()
    } catch (err: any) {
      toast({ title: '下载失败', description: err.message, variant: 'destructive' })
    }
  }, [fetchStatus])

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">系统设置</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Ollama 服务</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant={ollamaStatus === 'online' ? 'default' : 'destructive'}>
                {ollamaStatus === 'online' ? '运行中' : '离线'}
              </Badge>
              <Button variant="ghost" size="sm" onClick={fetchStatus}>刷新</Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">已加载模型</CardTitle>
            <Cpu className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{models.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">存储占用</CardTitle>
            <HardDrive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {models.length} 个模型
            </div>
          </CardContent>
        </Card>
      </div>

      <ModelStatus />
      <ModelManager />
    </div>
  )
}
```

- [ ] **Step 2: Fix ModelStatus — self-contained, no external props**

Remove the `ModelStatus` interface import and props. The component already fetches its own data. Just make sure it uses `modelApi.getStatus()` correctly:

```typescript
// In ModelStatus.tsx, line 15-16:
const res = await modelApi.getStatus()
setStatus(res)  // res is already ModelStatus after interceptor unwraps
```

- [ ] **Step 3: Fix ModelManager — self-contained, no external props**

The component already fetches its own data. Just make sure it uses `api.models.status()` correctly:

```typescript
// In ModelManager.tsx, line 20-21:
const status = await api.models.status()
const list: ModelInfo[] = (status.models || []).map((m: any) => ({
  name: m.name,
  size: m.size || '',
  status: m.downloaded ? 'running' : 'stopped',
}))
```

- [ ] **Step 4: Commit**

---

### Task 23: Fix toast system

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/ui/use-toast.tsx`

- [ ] **Step 1: Fix use-toast to export toast function directly**

The current `use-toast.tsx` exports `useToast` hook. Many pages import `toast` as a direct function. Fix by also exporting a standalone `toast` function:

```typescript
// At the bottom of use-toast.tsx, add:
export const toast = ({ title, description, variant }: {
  title: string
  description?: string
  variant?: 'default' | 'destructive'
}) => {
  // For now, use browser notification as fallback
  if (variant === 'destructive') {
    console.error(`${title}: ${description}`)
  } else {
    console.log(`${title}: ${description}`)
  }
  // TODO: integrate with shadcn toast UI
}
```

- [ ] **Step 2: Update imports in pages**

Change all pages that do `import { useToast } from '@/components/ui/use-toast'` and then `const { toast } = useToast()` to instead do `import { toast } from '@/components/ui/use-toast'` and remove the hook call.

Files to update: QueryPage, VisualizationPage, ReportPage, SettingsPage.

- [ ] **Step 3: Commit**

---

### Task 24: Fix App.tsx — add 404 route

**Files:**
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Add 404 catch-all route**

```typescript
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from '@/components/layout/Layout'
import Dashboard from '@/pages/Dashboard'
import DataSources from '@/pages/DataSources'
import QueryPage from '@/pages/QueryPage'
import VisualizationPage from '@/pages/VisualizationPage'
import ReportPage from '@/pages/ReportPage'
import SettingsPage from '@/pages/SettingsPage'

function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-full py-20">
      <h1 className="text-4xl font-bold text-muted-foreground">404</h1>
      <p className="mt-2 text-muted-foreground">页面不存在</p>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="datasources" element={<DataSources />} />
          <Route path="query" element={<QueryPage />} />
          <Route path="visualization" element={<VisualizationPage />} />
          <Route path="reports" element={<ReportPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
```

- [ ] **Step 2: Commit**

---

### Task 25: Fix helpers.ts — remove duplicate cn

**Files:**
- Modify: `frontend/src/utils/helpers.ts`

- [ ] **Step 1: Remove cn() from helpers.ts**

Remove lines 1-7 (the `cn` function and its imports). All shadcn/ui components import from `@/lib/utils`, and application code should too.

- [ ] **Step 2: Update any imports that use cn from helpers**

Search for `import { cn } from '@/utils/helpers'` and change to `import { cn } from '@/lib/utils'`. The Sidebar already imports from `@/lib/utils`.

- [ ] **Step 3: Commit**

---

### Task 26: Fix vite.config.ts

**Files:**
- Modify: `frontend/vite.config.ts`

- [ ] **Step 1: Keep proxy for dev, but use env var for API URL**

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
```

The proxy is actually useful for dev — it lets the frontend use relative `/api` paths. But since the API service uses the full URL, the proxy is redundant. Keep it for potential future use.

- [ ] **Step 2: Commit**

---

### Task 27: Fix QueryHistory component

**Files:**
- Modify: `frontend/src/components/query/QueryHistory.tsx`

- [ ] **Step 1: Fix field names and API response handling**

The component uses `item.question`, `item.sql`, `item.rowCount`, `item.executionTime`, `item.createdAt` but the backend returns `natural_query`, `sql_query`, `row_count`, `execution_time`, `created_at`. Also `res.data.data` should be just `res` after the interceptor.

```typescript
import { useState, useEffect } from 'react'
import { History, Clock, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { queryApi } from '@/services/api'
import { formatDate, formatDuration, truncate } from '@/utils/helpers'
import type { QueryHistoryItem } from '@/types'

interface QueryHistoryProps {
  history?: QueryHistoryItem[]
  onSelect?: (item: QueryHistoryItem) => void
}

export default function QueryHistory({ history: externalHistory, onSelect }: QueryHistoryProps) {
  const [internalHistory, setInternalHistory] = useState<QueryHistoryItem[]>([])
  const [loading, setLoading] = useState(true)

  const history = externalHistory ?? internalHistory

  useEffect(() => {
    if (externalHistory) {
      setLoading(false)
      return
    }
    const fetchHistory = async () => {
      try {
        const res = await queryApi.getHistory(undefined, 20)
        setInternalHistory(res)
      } catch {
        // 静默失败
      } finally {
        setLoading(false)
      }
    }
    fetchHistory()
  }, [externalHistory])

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-5 w-5" />
          查询历史
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : history.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-8">暂无查询历史</p>
        ) : (
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {history.map((item) => (
              <div
                key={item.id}
                className="cursor-pointer rounded-md border p-3 transition-colors hover:bg-accent"
                onClick={() => onSelect?.(item)}
              >
                <p className="text-sm font-medium">{truncate(item.natural_query || item.sql_query, 50)}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {truncate(item.sql_query, 60)}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    {item.row_count} 行
                  </Badge>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatDuration(item.execution_time)}
                  </span>
                  {item.created_at && (
                    <span className="text-xs text-muted-foreground ml-auto">
                      {formatDate(item.created_at)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Commit**

---

### Task 28: Fix ReportPreview component

**Files:**
- Modify: `frontend/src/components/report/ReportPreview.tsx`

- [ ] **Step 1: Fix export to use new API**

```typescript
import { Eye, Download, FileText } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { api } from '@/services/api'
import { downloadFile } from '@/utils/helpers'
import type { Report } from '@/types'

interface ReportPreviewProps {
  report: Report | null
}

export default function ReportPreview({ report }: ReportPreviewProps) {
  const handleExportMarkdown = () => {
    if (!report?.content) return
    downloadFile(report.content, `${report.title || 'report'}.md`, 'text/markdown')
  }

  if (!report || !report.title) {
    return (
      <Card className="h-full">
        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <Eye className="mb-3 h-10 w-10" />
          <p className="text-sm">编辑报告以预览效果</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Eye className="h-5 w-5" />
          报告预览
        </CardTitle>
        <Button variant="outline" size="sm" onClick={handleExportMarkdown}>
          <FileText className="mr-1 h-4 w-4" />
          Markdown
        </Button>
      </CardHeader>
      <CardContent>
        <div className="prose prose-sm dark:prose-invert max-w-none">
          <h1>{report.title}</h1>
          {report.summary && (
            <div className="rounded-md bg-muted p-3 mb-4 text-sm">
              <strong>核心结论：</strong>{report.summary}
            </div>
          )}
          <div className="whitespace-pre-wrap text-sm leading-relaxed">
            {report.content}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Commit**

---

### Task 29: Fix FileUpload component

**Files:**
- Modify: `frontend/src/components/data/FileUpload.tsx`

- [ ] **Step 1: Fix type and API response handling**

The component uses `FileUploadResponse` type which no longer exists, and uses `res.data` pattern. Fix:

Change the interface:
```typescript
import type { DataSource } from '@/types'

interface FileUploadProps {
  onUploadComplete?: (result: DataSource) => void
}
```

Fix the API call (remove `.data` since interceptor already unwraps):
```typescript
const res = await dataSourceApi.upload(selectedFile)
setResult(res)
onUploadComplete?.(res)
```

Fix the result display (use backend field names):
```typescript
{result && (
  <div className="rounded-md bg-muted p-3 text-sm">
    <p>行数：<span className="font-medium">{result.row_count}</span></p>
    <p>列数：<span className="font-medium">{result.column_info?.length ?? 0}</span></p>
    <p className="mt-1 text-xs text-muted-foreground">
      列名：{result.column_info?.map(c => c.name).join('、') ?? ''}
    </p>
  </div>
)}
```

Also fix the Badge variant — `variant="success"` should be `variant="default"` since it's not a standard shadcn variant (though it works, it's better to be consistent).

- [ ] **Step 2: Commit**

---

### Task 30: Fix DatabaseConnect component

**Files:**
- Modify: `frontend/src/components/data/DatabaseConnect.tsx`

- [ ] **Step 1: Fix type and API response handling**

Change the callback type:
```typescript
import type { DatabaseConnectForm, DataSource } from '@/types'

interface DatabaseConnectProps {
  onConnect?: (ds: DataSource) => void
}
```

Fix the form state to match backend schema:
```typescript
const [form, setForm] = useState<DatabaseConnectForm>({
  name: '',
  db_type: 'mysql',
  host: 'localhost',
  port: 3306,
  database: '',
  user: '',
  password: '',
})
```

Fix the type change handler:
```typescript
const handleTypeChange = (type: DatabaseConnectForm['db_type']) => {
  const defaultPorts: Record<string, number> = {
    mysql: 3306,
    postgresql: 5432,
    sqlite: 0,
  }
  setForm((prev) => ({ ...prev, db_type: type, port: defaultPorts[type] || 3306 }))
}
```

Fix the API call:
```typescript
const res = await dataSourceApi.connectDatabase(form)
setSuccess(true)
onConnect?.(res)
```

Fix form field references from `form.type` to `form.db_type`, `form.username` to `form.user`.

- [ ] **Step 2: Commit**

---

### Task 31: Fix OcrUpload component

**Files:**
- Modify: `frontend/src/components/data/OcrUpload.tsx`

- [ ] **Step 1: Fix API response handling**

Fix the API call (remove `.data`):
```typescript
const res = await ocrApi.upload(selectedFile)
setResult(res)
onOcrComplete?.(res)
```

Fix the result display — backend OCR returns `{ text, tables, confidence }`:
```typescript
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
```

- [ ] **Step 2: Fix DataSources.tsx OcrUpload callback name**

In `frontend/src/pages/DataSources.tsx`, line 63:
```typescript
// Before:
<OcrUpload onRecognized={handleUploadComplete} />
// After:
<OcrUpload onOcrComplete={(result) => {
  // Convert OCR result to a DataSource-like object for preview
  // For now, just show a notification
  toast({ title: 'OCR 识别完成', description: `识别到 ${result.tables?.length ?? 0} 行数据` })
}} />
```

Add `import { toast } from '@/components/ui/use-toast'` to DataSources.tsx.

- [ ] **Step 3: Commit**

---

### Task 32: Add dark theme

**Files:**
- Modify: `frontend/tailwind.config.js`
- Modify: `frontend/src/index.css`

- [ ] **Step 1: Enable dark mode in tailwind.config.js**

Add `darkMode: 'class'` to the config:

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  // ... rest stays the same
}
```

- [ ] **Step 2: Add dark theme CSS variables**

In `frontend/src/index.css`, add dark theme overrides to the `:root` section. The shadcn/ui CSS variables already support dark mode — just add the `dark` class to `<html>`.

In `frontend/src/components/layout/Layout.tsx`, add dark class to the root div:

```typescript
<div className="dark">
  {/* or toggle it dynamically */}
</div>
```

- [ ] **Step 3: Commit**

---

## Phase 3: Docker Fixes

### Task 33: Make GPU optional in docker-compose

**Files:**
- Modify: `docker-compose.yml`
- Create: `docker-compose.gpu.yml`

- [ ] **Step 1: Remove GPU reservation from main compose**

In `docker-compose.yml`, remove the `deploy` block from the `ollama` service:

```yaml
  ollama:
    image: ollama/ollama:latest
    container_name: dataplat-ollama
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama
```

- [ ] **Step 2: Create GPU override file**

Create `docker-compose.gpu.yml`:

```yaml
services:
  ollama:
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

Users with GPU: `docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d`
Users without GPU: `docker compose up -d`

- [ ] **Step 3: Fix model names in ollama-init**

Change `qwen:7b-chat` to `qwen2.5:7b`:

```yaml
  ollama-init:
    command:
      - |
        echo "等待 Ollama 服务启动..."
        sleep 10
        echo "下载 sqlcoder:7b 模型..."
        ollama pull sqlcoder:7b
        echo "下载 qwen2.5:7b 模型..."
        ollama pull qwen2.5:7b
        echo "模型下载完成！"
```

- [ ] **Step 4: Commit**

---

### Task 34: Add .dockerignore files

**Files:**
- Create: `frontend/.dockerignore`
- Create: `backend/.dockerignore`

- [ ] **Step 1: Create frontend/.dockerignore**

```
node_modules
dist
.env
.env.local
*.log
.git
```

- [ ] **Step 2: Create backend/.dockerignore**

```
__pycache__
*.pyc
.env
*.db
uploads/
.git
__pycache__/
```

- [ ] **Step 3: Commit**

---

### Task 35: Extract nginx config

**Files:**
- Create: `docker/nginx.conf`
- Modify: `Dockerfile.frontend`

- [ ] **Step 1: Create docker/nginx.conf**

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://backend:8000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

- [ ] **Step 2: Update Dockerfile.frontend**

Replace the inline nginx config with a COPY:

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

Note: The build context for the frontend Dockerfile is `./frontend`, so the nginx.conf needs to be accessible. Adjust the docker-compose build context or move the nginx.conf into `frontend/` directory.

Actually, since the Dockerfile build context is `./frontend`, we should put nginx.conf there:

- [ ] **Step 3: Move nginx.conf to frontend/nginx.conf**

Create `frontend/nginx.conf` instead and update the Dockerfile:

```dockerfile
COPY nginx.conf /etc/nginx/conf.d/default.conf
```

- [ ] **Step 4: Commit**

---

### Task 36: Fix docker-compose.yml backend environment

**Files:**
- Modify: `docker-compose.yml`

- [ ] **Step 1: Add missing environment variables to backend service**

```yaml
  backend:
    environment:
      DATABASE_URL: postgresql+asyncpg://dataplat:${POSTGRES_PASSWORD:-dataplat123}@postgres:5432/dataplat
      OLLAMA_BASE_URL: http://ollama:11434
      OLLAMA_NL2SQL_MODEL: sqlcoder:7b
      OLLAMA_CHAT_MODEL: qwen2.5:7b
      CORS_ORIGINS: '["http://localhost:5173"]'
      ENCRYPTION_KEY: ${ENCRYPTION_KEY:-dataplat-change-this-in-production}
```

- [ ] **Step 2: Commit**

---

## Phase 4: Integration Verification

### Task 37: Verify backend starts and endpoints work

- [ ] **Step 1: Start backend**

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- [ ] **Step 2: Test endpoints via /docs**

Verify:
- `GET /health` returns `{"status": "healthy"}`
- `GET /api/dashboard/stats` returns stats
- `POST /api/datasources/upload` with a CSV file works
- `GET /api/datasources` returns list
- `GET /api/datasources/1/preview` returns data preview
- `POST /api/query/nl2sql` works (requires Ollama running)
- `POST /api/query/execute` works
- `GET /api/query/history` returns history
- `POST /api/visualization/recommend` works
- `GET /api/models/status` returns model status

- [ ] **Step 3: Fix any remaining issues**

---

### Task 38: Verify frontend builds and pages load

- [ ] **Step 1: Install dependencies and build**

```bash
cd frontend
npm install
npm run build
```

- [ ] **Step 2: Start dev server and verify pages**

```bash
npm run dev
```

Verify each page loads without errors:
- `/` — Dashboard shows stats
- `/datasources` — File upload works
- `/query` — NL2SQL works
- `/visualization` — Chart renders
- `/reports` — Report generation works
- `/settings` — Model status shows

- [ ] **Step 3: Fix any remaining TypeScript errors**

---

### Task 39: Docker compose verification

- [ ] **Step 1: Build and start**

```bash
cd dataPlat
docker compose up -d --build
```

- [ ] **Step 2: Verify all services**

- Frontend at `http://localhost:5173`
- Backend at `http://localhost:8000/docs`
- PostgreSQL accessible
- Ollama accessible at `http://localhost:11434`

- [ ] **Step 3: Fix any Docker-specific issues**

---

### Task 40: Final cleanup

- [ ] **Step 1: Remove test files**

Delete `backend/test.db`, `backend/uploads/test.csv`, `backend/uploads/test_data.csv`, `backend/uploads/附件1：样例数据.xlsx`

- [ ] **Step 2: Add .gitignore**

Create `backend/.gitignore`:

```
__pycache__/
*.pyc
.env
*.db
uploads/
```

Create `frontend/.gitignore` (if not exists, or update):

```
node_modules/
dist/
.env
.env.local
```

Create root `.gitignore`:

```
.env
*.db
__pycache__/
node_modules/
dist/
uploads/
```

- [ ] **Step 3: Commit all cleanup**

# 智能数据分析与可视化平台

零代码、完全离线的智能数据分析平台，让业务人员通过自然语言完成数据上传、查询、可视化和报告生成。

## 功能特性

- **数据源管理**：支持 CSV/Excel 文件上传、MySQL/PostgreSQL/SQLite 数据库连接、截图表格 OCR 识别
- **自然语言查询**：输入中文问题自动生成 SQL（本地 sqlcoder:7b 模型）
- **智能可视化**：根据数据类型自动推荐图表（折线/柱状/饼图/散点/条形/表格）
- **报告生成**：一键生成包含图表和文字解读的分析报告（本地 qwen2.5:7b 模型）
- **完全离线**：所有 AI 功能在本地运行，数据永远不会离开你的服务器

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui + Recharts |
| 后端 | FastAPI + pandas + SQLAlchemy 2.0 |
| AI 引擎 | Ollama (sqlcoder:7b + qwen2.5:7b) |
| OCR | PaddleOCR + LayoutLMv3 |
| 数据库 | SQLite (开发) / PostgreSQL (生产) |
| 部署 | Docker + Docker Compose |

## 硬件要求

| 配置 | 最低要求 | 推荐配置 |
|------|---------|---------|
| 内存 | 8GB | 16GB |
| 显存 | 无（CPU 可运行） | 4GB+ (NVIDIA GPU) |
| 磁盘 | 20GB | 50GB |
| CPU | 4 核 | 8 核 |

## 快速开始

### 方式一：Docker 一键部署（推荐）

```bash
# 1. 克隆项目
cd dataPlat

# 2. 复制环境配置
copy .env.example .env

# 3. 启动服务
docker-compose up -d

# 4. 首次使用：下载 AI 模型（约 10GB，需要网络）
docker-compose --profile setup run ollama-init

# 5. 访问
# 前端：http://localhost:5173
# 后端 API：http://localhost:8000/docs
```

**GPU 加速（可选）：** 如有 NVIDIA GPU，使用 GPU 覆盖文件启动以加速 AI 推理：

```bash
docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d
```

容器与端口对应关系：

| 服务 | 容器名 | 宿主端口 → 容器端口 |
|------|--------|--------------------|
| 前端（nginx 静态站 + /api 反代） | dataplat-frontend | 5173 → 80 |
| 后端（FastAPI） | dataplat-backend | 8000 → 8000 |
| PostgreSQL | dataplat-postgres | 5432 → 5432 |
| Ollama | dataplat-ollama | 11434 → 11434 |

### 方式二：本地开发

**后端**（Python 3.11，与 `Dockerfile.backend` 基础镜像一致）：

```bash
cd backend
pip install -r requirements.txt
copy .env.example .env
# 确保 Ollama 已安装并运行
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

启动后可验证：`http://localhost:8000/health` 返回 `{"status": "healthy"}`，交互式文档在 `http://localhost:8000/docs`。

> 若暂时不需要 OCR 功能，可先注释 `requirements.txt` 中的 `paddleocr` / `paddlepaddle` 两行以加快安装；未安装时 OCR 接口会按文末「已知限制与降级行为」中的约定报错，不影响其他功能。

**前端**（Node.js 20）：

```bash
cd frontend
npm install
npm run dev
```

Vite 开发服务器监听 `5173`，并把 `/api` 代理到 `http://localhost:8000`（见 `frontend/vite.config.ts`）。

## 环境变量配置

后端使用 `pydantic-settings` 读取环境变量，配置文件为**启动时工作目录**下的 `.env`（`backend/app/core/config.py` 中 `env_file = ".env"`）。因此本地开发必须在 `backend/` 目录内启动服务，否则 `backend/.env` 不会被加载，程序将退回全部代码默认值。

### 后端环境变量（`backend/.env`）

| 变量 | 代码默认值（`config.py`） | 说明 |
|------|--------------------------|------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./data_platform.db` | 平台自身元数据库（数据源/查询历史/报告/模型状态）。异步驱动 URL，文件数据源的表也导入到这里。相对路径基于启动工作目录 |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama 服务地址（Docker 内部为 `http://ollama:11434`） |
| `OLLAMA_NL2SQL_MODEL` | `sqlcoder:7b` | 自然语言转 SQL 使用的模型 |
| `OLLAMA_CHAT_MODEL` | `qwen2.5:7b` | 报告生成使用的模型 |
| `OLLAMA_TIMEOUT` | `120` | HTTP 请求总超时（秒）；连接超时在 `ollama_client.py` 中固定为 10 秒 |
| `ENCRYPTION_KEY` | `dataplat-dev-key-change-in-production!` | 加密外部数据库连接密码的密钥，生产环境必须更换（见「已知限制与降级行为」） |
| `APP_HOST` | `0.0.0.0` | 预留配置项，当前 `backend/main.py` 的 `uvicorn.run` 硬编码为 `0.0.0.0`，未读取该值 |
| `APP_PORT` | `8000` | 预留配置项，同上，`main.py` 硬编码为 `8000` |
| `DEBUG` | `true` | 传给 SQLAlchemy 引擎的 `echo`，为 `true` 时控制台打印所有 SQL |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | 允许跨域的前端地址，必须是 **JSON 数组字符串**（如 `["http://localhost:5173","http://192.168.1.10:5173"]`） |
| `UPLOAD_DIR` | `./uploads` | 上传文件、OCR 图片、报告导出文件的存放目录，相对启动工作目录 |
| `MAX_UPLOAD_SIZE` | `104857600` | 上传文件大小上限（100MB），超过时上传接口返回 400 |

### 前端环境变量（`frontend/.env`，可选）

| 变量 | 代码回退值 | 说明 |
|------|-----------|------|
| `VITE_API_BASE_URL` | `/api` | 前端 axios 的 baseURL（`frontend/src/services/api.ts`）。默认走相对路径：开发环境由 Vite proxy 转发，生产环境由 nginx 反代 `/api/`。注意该变量在 `npm run build` 时注入，Docker 构建未传 build-arg，因此容器部署时始终使用相对路径 `/api` |

`frontend/.env` 需自行创建，仓库中未提供该模板。

### Docker Compose 注入的变量

`docker-compose.yml` 的 `backend.environment` 段显式覆盖了容器内配置，**根目录 `.env.example` 中的 `DATABASE_URL`、`OLLAMA_*` 仅为模板，compose 未引用它们**：

| 变量 | compose 中的取值 | 说明 |
|------|-----------------|------|
| `POSTGRES_PASSWORD` | `${POSTGRES_PASSWORD:-dataplat123}` | PostgreSQL 密码，同时拼接到后端的 `DATABASE_URL` |
| `DATABASE_URL` | `postgresql+asyncpg://dataplat:${POSTGRES_PASSWORD}@postgres:5432/dataplat` | 容器内部使用 PostgreSQL 作为元数据库 |
| `OLLAMA_BASE_URL` | `http://ollama:11434` | 通过 compose 服务名访问 Ollama |
| `OLLAMA_NL2SQL_MODEL` / `OLLAMA_CHAT_MODEL` | `sqlcoder:7b` / `qwen2.5:7b` | 固定值 |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | JSON 数组字符串 |
| `ENCRYPTION_KEY` | `${ENCRYPTION_KEY:-dataplat-change-this-in-production}` | 未在 `.env` 中设置时使用该默认值，生产环境请务必覆盖 |

## Ollama 模型安装

```bash
# 安装 Ollama（如果尚未安装）
# Windows: https://ollama.com/download
# Linux: curl -fsSL https://ollama.com/install.sh | sh

# 下载推荐模型
ollama pull sqlcoder:7b
ollama pull qwen2.5:7b
```

## 使用指南

### 1. 上传数据
- 进入「数据源」页面
- 拖拽上传 CSV/Excel 文件，或配置数据库连接
- 支持截图表格 OCR 识别

### 2. 自然语言查询
- 进入「查询」页面
- 输入中文问题，如「帮我找出销售额最高的5个产品」
- 系统自动生成 SQL 并执行

### 3. 可视化
- 查询结果自动推荐图表类型
- 支持手动切换图表类型、自定义样式
- 可导出为 PNG 图片

### 4. 生成报告
- 进入「报告」页面
- 基于查询和图表一键生成分析报告
- 支持导出 PDF 和 Markdown

## 项目结构

```
dataPlat/
├── frontend/                # React 前端
│   ├── src/
│   │   ├── components/      # UI 组件（data/query/charts/report/models/layout/ui）
│   │   ├── pages/           # 页面（Dashboard/DataSources/Query/Report/Visualization/Settings）
│   │   ├── services/        # API 服务（api.ts）
│   │   ├── types/           # TypeScript 类型定义
│   │   ├── utils/           # 工具函数
│   │   └── lib/             # shadcn/ui 工具库
│   ├── nginx.conf           # Nginx 配置（Docker 部署用，反代 /api/ 到 backend:8000）
│   ├── vite.config.ts       # 开发端口 5173 + /api 代理
│   ├── .dockerignore
│   └── package.json
├── backend/                 # FastAPI 后端
│   ├── app/
│   │   ├── api/             # API 路由（datasources/query/visualization/report/models_mgmt/dashboard/router）
│   │   ├── core/            # 核心配置（config/database/security）
│   │   ├── models/          # SQLAlchemy 数据库模型（db_models.py）
│   │   ├── schemas/         # Pydantic 请求/响应模型（schemas.py）
│   │   ├── services/        # 业务逻辑
│   │   │   ├── ai/          # ollama_client/nl2sql/report_generator/chart_recommender/ocr_service
│   │   │   ├── data/        # file_processor/data_cleaner/db_connector
│   │   │   └── report/      # pdf_export
│   │   └── utils/           # 工具函数（helpers.py）
│   ├── main.py              # 入口文件（uvicorn 启动 app.main:app）
│   ├── requirements.txt
│   ├── .env.example
│   └── .dockerignore
├── docker-compose.yml       # Docker 部署（CPU）
├── docker-compose.gpu.yml   # Docker 部署（GPU 覆盖）
├── Dockerfile.frontend
├── Dockerfile.backend
├── .env.example             # 环境变量模板（供 docker compose 使用）
├── .gitignore
└── README.md
```

## API 接口清单

业务接口统一挂载在 `/api` 前缀下（`app/main.py` 中 `include_router(api_router, prefix="/api")`），完整交互式文档见 `http://localhost:8000/docs`。

### 基础

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | 服务信息，返回 `{"message": ..., "version": "1.0.0"}` |
| GET | `/health` | 健康检查，返回 `{"status": "healthy"}` |
| GET | `/docs` / `/redoc` | Swagger UI / ReDoc |

### 数据源

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/datasources/upload` | 上传 CSV/Excel 并导入元数据库。`multipart/form-data`：`file`（必填，`.csv/.xlsx/.xls`）、`name`（可选，缺省用文件名）。表名自动生成为 `ds_{文件名}_{6位随机}` |
| POST | `/api/datasources/connect` | 注册数据库连接。JSON：`name`、`db_type`(`mysql`/`postgresql`/`sqlite`)、`database`、`host`?、`port`?、`user`?、`password`?、`table_name`?（不传则自动选第一张业务表）。SQLite 只需 `database` 文件路径 |
| GET | `/api/datasources/` | 数据源列表。参数：`skip`（默认 0）、`limit`（默认 20）。返回 `{total, items}` |
| GET | `/api/datasources/{ds_id}` | 数据源详情，不存在返回 404 |
| DELETE | `/api/datasources/{ds_id}` | 删除数据源记录；文件数据源会同时删除上传的物理文件并 `DROP TABLE IF EXISTS` 对应表 |
| GET | `/api/datasources/{ds_id}/preview` | 数据预览。参数：`limit`（默认 50，范围 1–1000）。返回 `{columns, rows, total}` |

### 查询

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/query/nl2sql` | 自然语言转 SQL。JSON：`datasource_id`、`question`。返回 `{sql, explanation}`；数据源缺少 `column_info` 时返回 400 |
| POST | `/api/query/execute` | 执行只读 SQL。JSON：`datasource_id`、`sql`、`question`?（用于查询历史回填）。返回 `{columns, rows, row_count, execution_time}`；SQL 未通过只读校验返回 400 |
| GET | `/api/query/history` | 查询历史。参数：`datasource_id`（可选）、`limit`（默认 50，范围 1–500），按时间倒序 |

### 可视化

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/visualization/recommend` | 图表推荐。JSON：`columns`、`column_types`（`{列名: 类型}`）、`sample_data`、`row_count`。返回 `{recommendations: [{chart_type, title, x_column, y_column, reason, config}]}` |

### 报告

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/report/generate` | 生成报告。JSON：`datasource_id`、`title`?、`sql`?、`question`?。文件数据源读取全表，外部数据库按 `sql`（经只读校验）或 `SELECT * ... LIMIT 1000` 取数，返回含 `content`（Markdown）与 `summary` 的报告对象 |
| POST | `/api/report/export` | 导出报告。JSON：`report_id`、`format`（`pdf` 或 `markdown`）。返回文件流（`application/octet-stream`，文件名由 `Content-Disposition` 给出），并回写 `reports.file_path` |
| GET | `/api/report/list` | 报告列表。参数：`datasource_id`（可选）、`limit`（默认 20，范围 1–200） |
| POST | `/api/report/ocr` | 表格截图识别。`multipart/form-data`：`file`（`.png/.jpg/.jpeg/.bmp/.webp/.tiff`）。返回 `{text, tables, confidence}`；文件缺失 404，识别异常 500 |

### 模型管理

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/models/status` | 模型状态。返回 `{online, currentModel, models: [{name, status: running/stopped, downloaded}]}`，同时把跟踪的两个模型 upsert 到 `model_status` 表 |
| POST | `/api/models/download` | 拉取模型，`text/event-stream`（SSE）。JSON：`model_name`。逐条推送 Ollama 进度，结束时推送 `complete` 事件 |
| GET | `/api/models/health` | 直接透传 Ollama 健康检查结果 `{status: ok/error, models: [...], detail?}` |

### 仪表盘

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/dashboard/stats` | 统计卡片数据：`{datasource_count, query_count, report_count, model_online}` |
| GET | `/api/dashboard/recent-queries` | 最近查询。参数：`limit`（默认 10，范围 1–200） |

## 数据库表结构

表结构由 `app/core/database.py` 的 `init_db()` 在应用启动时通过 `Base.metadata.create_all` 自动创建（只建缺失的表，不做迁移）。

### `data_sources` 数据源

| 字段 | 类型 | 约束/默认 | 说明 |
|------|------|-----------|------|
| `id` | Integer | 主键、自增 | |
| `name` | String(200) | 非空 | 数据源名称 |
| `source_type` | String(50) | 非空 | `file` / `database` |
| `file_path` | String(500) | 可空 | 上传文件的落地路径 |
| `file_type` | String(20) | 可空 | `csv` / `xlsx` / `xls` |
| `db_type` | String(50) | 可空 | `mysql` / `postgresql` / `sqlite` |
| `db_host` / `db_port` / `db_name` / `db_user` | String(200) / Integer / String(200) / String(200) | 可空 | 连接信息 |
| `db_password` | String(500) | 可空 | Fernet 加密后的密码 |
| `table_name` | String(200) | 可空 | 文件数据源在元数据库中的表名，或外部数据库的业务表名 |
| `row_count` | Integer | 默认 0 | 行数 |
| `column_info` | JSON | 可空 | 列信息（列名、类型、可空、唯一值数） |
| `created_at` / `updated_at` | DateTime | 默认当前 UTC 时间；`updated_at` 自动更新 | |

### `query_history` 查询历史

| 字段 | 类型 | 约束/默认 | 说明 |
|------|------|-----------|------|
| `id` | Integer | 主键、自增 | |
| `datasource_id` | Integer | 非空 | 关联数据源 id |
| `natural_query` | Text | 可空 | 来源自然语言问题 |
| `sql_query` | Text | 非空 | 实际执行的 SQL（经只读校验后） |
| `result_preview` | Text | 可空 | 前 5 行结果 JSON |
| `row_count` | Integer | 默认 0 | 返回行数 |
| `execution_time` | Float | 默认 0.0 | 耗时（秒） |
| `success` | Boolean | 默认 true | 是否成功 |
| `error_message` | Text | 可空 | 失败信息（失败也会落库） |
| `created_at` | DateTime | 默认当前 UTC 时间 | |

### `reports` 报告

| 字段 | 类型 | 约束/默认 | 说明 |
|------|------|-----------|------|
| `id` | Integer | 主键、自增 | |
| `title` | String(500) | 非空 | 报告标题 |
| `datasource_id` | Integer | 非空 | 关联数据源 id |
| `content` | Text | 可空 | 报告正文（Markdown） |
| `summary` | Text | 可空 | 核心结论 |
| `file_path` | String(500) | 可空 | 最近一次导出的文件路径 |
| `created_at` | DateTime | 默认当前 UTC 时间 | |

### `model_status` 模型状态

| 字段 | 类型 | 约束/默认 | 说明 |
|------|------|-----------|------|
| `id` | Integer | 主键、自增 | |
| `model_name` | String(200) | 非空、唯一 | 模型名 |
| `status` | String(50) | 默认 `unknown` | `available` / `downloading` / `ready` / `error`（当前实现写入 `ready` 或 `down`） |
| `size` | String(50) | 可空 | 模型大小 |
| `downloaded` | Boolean | 默认 false | 是否已下载 |
| `last_check` | DateTime | 可空 | 最后检查时间 |
| `error_message` | Text | 可空 | 错误信息 |

## 已知限制与降级行为

| 序号 | 限制项 | 具体行为 | 影响与建议 |
|---|---|---|---|
| 1 | PDF 导出依赖 `reportlab`（可选依赖） | `reportlab` 在 `app/services/report/pdf_export.py` 的 `_generate_pdf` 内部延迟导入。未安装或生成过程中出现任何异常时，服务不会报错，而是自动降级导出 Markdown：文件名同为 `report_YYYYMMDD_HHMMSS`，扩展名变为 `.md`，并写入 `UPLOAD_DIR`。中文字体按 `C:/Windows/Fonts/msyh.ttc`、`C:/Windows/Fonts/simsun.ttc`、`/usr/share/fonts/truetype/wqy/wqy-microhei.ttc` 顺序查找，都找不到时退回 Helvetica。 | 前端请求 `format=pdf` 时拿到的可能是 `.md` 文件，需根据 `Content-Disposition` 中的真实文件名判断；退回 Helvetica 时中文可能显示为方块。 |
| 2 | Ollama 不可用时的降级 | 健康检查（`/api/models/health`、`/api/models/status`、`/api/dashboard/stats`）不会抛错，返回 `status: error` / `online: false`，`model_status` 表中状态写为 `down`。<br>自然语言转 SQL：`nl2sql.py` 捕获异常后回退为 `SELECT * FROM <table_name> LIMIT 100`，并在 `explanation` 中说明「AI 转换失败/安全校验失败已回退默认查询」。<br>报告生成：`report_generator.py` 回退为基础统计报告（数据集行数、列数、逐列统计、数据概况），正文末尾注明「AI 模型不可用，已生成基础统计报告。」 | 模型调用失败会重试 2 次（共 3 次请求，指数退避 1s、2s），单次请求超时由 `OLLAMA_TIMEOUT` 控制（默认 120 秒），因此 Ollama 挂起时一次 NL2SQL/报告请求最坏可能等待数分钟。 |
| 3 | OCR 依赖 PaddleOCR | `paddleocr`、`paddlepaddle` 采用延迟导入。未安装时调用 `/api/report/ocr` 返回 500，错误信息为「PaddleOCR 未安装，请执行: pip install paddleocr paddlepaddle」。模型已加载但单张图片识别过程抛异常时，接口仍返回 200，但 `text` 为空、`confidence` 为 0。 | `paddlepaddle==2.6.2` 对 Python 版本有约束，官方后端镜像固定为 Python 3.11 正是为此；在 Python 3.12 及以上环境直接 `pip install` 可能失败。 |
| 4 | Excel / CSV 解析依赖 | `.xls` 走 `xlrd` 引擎，`.xlsx` 走 `openpyxl` 引擎，缺失对应库时上传接口返回 400（错误信息包含 pandas 的 import 报错）。CSV 依次尝试 `utf-8`、`gbk`、`gb2312`、`latin-1` 编码，全部失败时抛「无法识别 CSV 文件编码」。 | 只支持 `.csv` / `.xlsx` / `.xls`，其他扩展名直接拒绝。 |
| 5 | SQL 只读校验规则（`app/core/security.py`） | 去空白、去末尾分号后必须为空之外的单条语句；剥离字符串字面量后若仍出现分号 → 拒绝（「仅允许单条 SQL 语句」）。<br>必须以 `SELECT` 开头，或以 `WITH` 开头的 CTE；CTE 内出现 `INSERT/UPDATE/DELETE/DROP/ALTER/CREATE/TRUNCATE/REPLACE/MERGE/ATTACH/DETACH/PRAGMA/VACUUM/GRANT/REVOKE/EXEC/EXECUTE` → 拒绝。<br>注入黑名单：`; DROP/DELETE/INSERT/UPDATE/ALTER/CREATE/TRUNCATE/EXEC/EXECUTE`、`--` 注释、`/* */` 块注释、`UNION ALL SELECT`、`INTO OUTFILE`、`INTO DUMPFILE`、`LOAD_FILE(`、`BENCHMARK(`、`SLEEP(`、`WAITFOR DELAY`。<br>校验前会先把单引号/双引号字符串字面量替换为 `''`，避免字段值里的分号或关键字被误判。 | 这是关键字级防护而非完整 SQL 解析器，仍可能存在绕过方式。对外部生产库，强烈建议使用只读账号连接。 |
| 6 | `ENCRYPTION_KEY` 变更对历史密码的影响 | 外部数据库密码用 Fernet 加密后存入 `data_sources.db_password`。密钥由 `ENCRYPTION_KEY` 派生：先截取/补齐到 32 个字符（超过 32 字符只取前 32 个），再做 URL-safe Base64，因此只有 `ENCRYPTION_KEY` 的前 32 个字符参与加密，改动第 33 个及之后的字符不会改变密文密钥。更换密钥后，`decrypt_password` 解密失败不会抛错，而是把库里的密文原样当作明文返回。 | 表现为数据源列表正常、连接测试失败（认证错误/密码错误），不会出现「解密异常」提示。此时需重新录入该数据源密码；反向迁移（换回旧密钥）即可恢复。 |
| 7 | SQLite 相对路径依赖工作目录 | 默认 `DATABASE_URL=sqlite+aiosqlite:///./data_platform.db`、`UPLOAD_DIR=./uploads` 都是相对路径，相对**进程启动时的工作目录**：在 `backend/` 内启动 → 使用 `backend/data_platform.db`、`backend/uploads`；在仓库根目录启动 → 会在根目录新建一个空库。 | 表现为「数据源列表为空、查询历史丢失、预览 500（表不存在）」，而旧数据仍在 `backend/` 下。需要固定位置时请写成绝对路径，例如 `sqlite+aiosqlite:///D:/dataPlat/backend/data_platform.db`（三个斜杠 + 盘符，正斜杠）。同理，`UPLOAD_DIR` 改变后历史记录的 `file_path` 仍指向旧目录。 |
| 8 | 文件数据源的表建在主库，查询走同步引擎 | 上传 CSV/Excel 时通过 `pandas.to_sql` 把数据写入 `DATABASE_URL` 指向的主库，后续查询/预览/报告同样从主库读取，因此文件数据源与平台元数据共用同一个库（SQLite 下即同一个 `.db` 文件）。这条链路用的是同步 SQLAlchemy 引擎，URL 统一经 `app/utils/helpers.py` 的 `normalize_sync_url` 转换（`+aiosqlite → 无`、`+asyncpg → +psycopg2`、`+aiomysql/+asyncmy → +pymysql`）。 | 库文件很大时查询会变慢。Docker 部署的 `postgresql+asyncpg://` 依赖 `requirements.txt` 中的 `psycopg2-binary`，若自行裁剪依赖后删除该包，文件数据源查询会因缺少同步驱动而报错。 |
| 9 | 前端 API 地址在构建期确定 | `VITE_API_BASE_URL` 只在 `npm run build` 时注入，运行时无法修改。Docker 构建未传该参数，容器内前端固定使用相对路径 `/api`，由 nginx 反代到 `backend:8000`。 | 若把前端单独部署到其他域名，需要重新构建或调整 nginx 配置。 |
| 10 | 无身份认证 | 后端未实现用户/登录/权限体系，任何能访问 8000 端口的人都可以读取数据源、执行查询、导出报告、删除数据源（含 `DROP TABLE`）。 | 生产环境必须放置在受信网络内，或在前面加一层带认证的反向代理。 |

## 常见问题

### Q1: Ollama 连接失败？

**A:** 确保 Ollama 服务正在运行：`ollama serve`。默认地址 `http://localhost:11434`。

### Q2: 没有 GPU 能用吗？

**A:** 可以。Ollama 支持 CPU 运行，只是速度较慢。推荐使用 GPU 加速。

### Q3: 支持哪些文件格式？

**A:** CSV、Excel（`.xlsx`、`.xls`）、包含表格的图片（PNG、JPG）。

### Q4: 数据安全吗？

**A:** 所有数据和 AI 处理都在本地完成，不会上传到任何第三方服务器。

### Q5: 模型文件多大？

**A:** `sqlcoder:7b` 约 4GB，`qwen2.5:7b` 约 4.5GB，总计约 8.5GB。

## 故障排查

| 现象 | 原因 | 处理命令 |
|---|---|---|
| `npm install` 报 `ECONNREFUSED`，或连接 `127.0.0.1:xxxx` 被拒 | 此前设置过公司/本地代理，代理进程已退出 | 清理 npm 代理配置（见下方「命令 1」） |
| 出现 `npm error Exit handler never called!` / `This is an error with npm itself.`（`frontend/npm-install.log` 记录过该错误） | npm 自身异常，而非项目依赖问题 | 删除 `node_modules` 与 `package-lock.json` 后重装、升级 npm，或换用 `pnpm`（见下方「命令 2」） |
| 上传 `.xls` 报 400，错误含 `Missing optional dependency 'xlrd'` | 缺少 `xlrd` | `pip install xlrd==2.0.1` |
| 导出 PDF 却下载到 `.md` 文件，日志有「PDF 导出失败」 | 缺少 `reportlab`，触发 Markdown 降级 | `pip install reportlab==4.2.2` |
| `/api/report/ocr` 返回 500「PaddleOCR 未安装」 | 缺少 `paddleocr` / `paddlepaddle` | `pip install paddleocr==2.8.0 paddlepaddle==2.6.2`（建议 Python 3.11 环境） |
| 数据源列表为空 / 预览报 `no such table` | 启动工作目录不同，`DATABASE_URL` 指向了另一份库文件 | `sqlite3 backend/data_platform.db ".tables"` |
| Ollama 已启动但仍显示离线 | 地址错误（Docker 内应为 `http://ollama:11434`），或模型未 pull | `curl http://localhost:11434/api/tags`；`ollama pull sqlcoder:7b`、`ollama pull qwen2.5:7b` |
| 容器或本地服务启动失败 | `8000` / `5173` / `5432` / `11434` 端口被占用 | `netstat -ano \| findstr :8000` |
| 前端请求被 CORS 拦截 | `CORS_ORIGINS` 不是 JSON 数组字符串，或未包含浏览器完整来源 | 修改后端 `.env` 后重启服务 |
| 上传报「文件大小超过限制」 | 超过 `MAX_UPLOAD_SIZE`（默认 100MB，`104857600`） | 调大该值；经 nginx 反代还需同步调整 `client_max_body_size` |

**命令 1：清理 npm 代理配置**

```bash
npm config get proxy
npm config get https-proxy
npm config delete proxy
npm config delete https-proxy
npm config set registry https://registry.npmmirror.com   # 国内网络可切换镜像
npm cache clean --force
```

**命令 2：npm 自身异常的恢复步骤**

```powershell
Remove-Item -Recurse -Force node_modules, package-lock.json
npm cache clean --force
npm install
npm i -g npm@latest
```

**数据源列表为空 / `no such table`**

先确认服务的启动工作目录，并检查 `DATABASE_URL` 指向的库文件是否是同一份（见「已知限制与降级行为」第 7 条）。用 `sqlite3 backend/data_platform.db ".tables"` 可确认表是否建在该文件里。

**Ollama 已启动但仍显示离线**

先在浏览器或 `curl http://localhost:11434/api/tags` 验证；Docker 内部地址应为 `http://ollama:11434` 而非 `localhost`。Ollama 启动后还需要 `ollama pull sqlcoder:7b` 与 `ollama pull qwen2.5:7b`，仅服务在线但模型缺失时，`/api/models/status` 会显示 `downloaded: false`。

**端口被占用**

`8000` / `5173` / `5432` / `11434` 任一被占用时容器或本地服务启动失败。Windows 下可用 `netstat -ano | findstr :8000` 定位进程后结束，或修改 `docker-compose.yml` 的端口映射（前端 5173 映射变更后需同步调整 `CORS_ORIGINS`）。

**前端请求被 CORS 拦截**

`CORS_ORIGINS` 必须是 JSON 数组字符串，且包含浏览器的完整来源（协议+域名+端口）。修改后端 `.env` 后需重启服务。

**上传报「文件大小超过限制」**

默认上限 100MB（`MAX_UPLOAD_SIZE=104857600`）。调大该值的同时，若经 nginx 反代还需同步调整 `client_max_body_size`。

## License

MIT
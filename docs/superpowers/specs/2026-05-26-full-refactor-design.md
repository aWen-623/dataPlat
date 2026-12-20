# DataPlat Full Refactor Design

## Context

The dataPlat project is a "zero-code intelligent data analysis platform" where business users can upload data, query with natural language, visualize results, and generate reports — all powered by local AI models via Ollama.

The frontend (React 18 + TS + Vite + shadcn/ui) and backend (FastAPI + SQLAlchemy) were developed independently and never integrated. The result: pervasive API endpoint mismatches, prop-type errors in every page, SQL injection vulnerabilities, missing dependencies, and a non-functional Docker configuration.

**Goal:** Full refactor to produce a working, deployable platform.

## Environment

- GPU available, Docker deployment
- Ollama installed with `sqlcoder:7b` and `qwen:7b-chat` (will standardize to `qwen2.5:7b`)
- SQLite for local dev, PostgreSQL for production
- UI style: dark premium theme

## API Contract (Backend as Source of Truth)

### Dashboard (NEW)

| Endpoint | Method | Response |
|----------|--------|----------|
| `/api/dashboard/stats` | GET | `{ datasources: number, queries: number, reports: number, models_online: boolean }` |
| `/api/dashboard/recent-queries` | GET | `QueryHistory[]` (last 10) |

### Datasources

| Endpoint | Method | Request | Response |
|----------|--------|---------|----------|
| `/api/datasources` | GET | - | `DataSource[]` |
| `/api/datasources/upload` | POST | `multipart/form-data` (file) | `DataSource` |
| `/api/datasources/connect` | POST | `{ db_type, host, port, db_name, user, password }` | `DataSource` |
| `/api/datasources/{id}` | GET | - | `DataSource` |
| `/api/datasources/{id}` | DELETE | - | `{ success: boolean }` |
| `/api/datasources/{id}/preview` | GET | - | `{ columns: string[], rows: any[], total: number }` |

### Query

| Endpoint | Method | Request | Response |
|----------|--------|---------|----------|
| `/api/query/nl2sql` | POST | `{ datasource_id, question }` | `{ sql: string, explanation?: string }` |
| `/api/query/execute` | POST | `{ datasource_id, sql }` | `{ columns: string[], rows: any[], row_count: number, execution_time: number }` |
| `/api/query/history` | GET | - | `QueryHistory[]` |

### Visualization

| Endpoint | Method | Request | Response |
|----------|--------|---------|----------|
| `/api/visualization/recommend` | POST | `{ columns: ColumnInfo[], data_sample: any[] }` | `{ chart_type: string, x_axis: string, y_axis: string, reason: string }` |

### Report

| Endpoint | Method | Request | Response |
|----------|--------|---------|----------|
| `/api/report/generate` | POST | `{ datasource_id, sql, question }` | `Report` |
| `/api/report/export` | POST | `{ report_id, format: "pdf" | "markdown" }` | `FileResponse` |
| `/api/report/list` | GET | - | `Report[]` |
| `/api/report/ocr` | POST | `multipart/form-data` (image) | `{ columns: string[], rows: any[] }` |

### Models

| Endpoint | Method | Request | Response |
|----------|--------|---------|----------|
| `/api/models/status` | GET | - | `{ online: boolean, models: ModelInfo[] }` |
| `/api/models/download` | POST | `{ model_name }` | SSE stream of progress |
| `/api/models/health` | GET | - | `{ status: "ok" | "error" }` |

## Backend Fixes

### Security (CRITICAL)

1. **SQL injection in `db_connector.py`**: All `table_name` interpolation → use `sanitize_identifier()`
2. **SQL injection in `report.py`**: User `req.sql` must pass `validate_sql()` before execution
3. **Plaintext DB passwords in `db_models.py`**: Encrypt with Fernet symmetric encryption, store key in env var

### Dependencies

4. Add `psycopg2-binary` to requirements.txt (for PostgreSQL sync connections)
5. Add `cryptography` to requirements.txt (for password encryption)
6. Remove `weasyprint` (unused, heavy)
7. Remove `xlrd` (unused, openpyxl handles .xlsx; add xlrd for .xls support if needed)
8. Standardize model name: `qwen2.5:7b` everywhere

### New Features

9. Create `app/api/dashboard.py` with stats and recent-queries endpoints
10. Add `GET /api/datasources/{id}/preview` endpoint to `datasources.py`
11. Wire `data_cleaner` into the upload flow (auto-clean on upload, return suggestions)

### Code Quality

12. Fix `datetime.datetime.utcnow` → `datetime.datetime.now(datetime.timezone.utc)`
13. Fix `list_datasources` O(n) count → `SELECT COUNT(*)`
14. Extract duplicate `_get_datasource` to `app/utils/helpers.py`
15. Remove dead code: unused imports, empty files
16. Fix `nl2sql.py` to surface validation failures instead of silent fallback
17. Fix `models_mgmt.py` SSE session lifecycle issue

## Frontend Fixes

### API Layer (Full Rewrite)

18. Rewrite `src/services/api.ts` to match backend API contract exactly
19. Use `import.meta.env.VITE_API_BASE_URL` instead of hardcoded localhost
20. Fix `api.models.status()` to return unwrapped data

### Page-Component Prop Fixes

21. **QueryPage**: Fix props for NaturalQuery, SqlEditor, QueryResults
22. **VisualizationPage**: Fix props for ChartPanel, ChartCustomizer
23. **DataSources**: Fix DataPreview prop (dataSource → dataSourceId)
24. **ReportPage**: Fix props for ReportEditor, ReportTemplate
25. **SettingsPage**: Remove unnecessary props from ModelManager, ModelStatus

### UI/UX Fixes

26. Fix toast system — connect shadcn/ui ToastProvider in App.tsx
27. Fix storage calculation bug in SettingsPage
28. Add 404 catch-all route
29. Add React ErrorBoundary wrapper
30. Remove duplicate `cn()` from `utils/helpers.ts`
31. Apply dark theme (Tailwind dark class + CSS variables)

### Chart Fixes

32. Fix ScatterChart to use consistent data keys with ChartData type
33. Ensure chart components handle empty/null data gracefully

## Docker Fixes

34. Move GPU reservation to `docker-compose.gpu.yml` override (base compose works without GPU)
35. Standardize model names to `qwen2.5:7b` and `sqlcoder:7b`
36. Add `.dockerignore` to both `frontend/` and `backend/`
37. Extract Nginx config from Dockerfile.frontend to `docker/nginx.conf`
38. Fix README clone path

## Implementation Order

### Phase 1: Backend (fix first, it's the ground truth)

1. Fix security issues (SQL injection, password encryption)
2. Fix dependencies
3. Add dashboard endpoints
4. Add datasource preview endpoint
5. Wire data_cleaner
6. Fix all code quality issues
7. Verify backend starts and all endpoints work via /docs

### Phase 2: Frontend (rewrite to match backend)

1. Rewrite api.ts
2. Fix all page-component prop mismatches
3. Fix toast system
4. Add 404 route + ErrorBoundary
5. Apply dark theme
6. Fix chart components

### Phase 3: Docker

1. Add .dockerignore files
2. Extract nginx config
3. Make GPU optional
4. Fix model names
5. Update README

### Phase 4: Integration Testing

1. Start backend, verify all endpoints
2. Start frontend, verify all pages load
3. Test file upload → query → visualize → report flow
4. Test database connection flow
5. Docker compose up — full stack verification

## Key Design Decisions

1. **Backend is source of truth**: Frontend adapts to backend, not vice versa
2. **No auth for now**: The spec doesn't mention user auth, and adding it would significantly increase scope. Can be added later.
3. **SQLite for dev, PostgreSQL for prod**: Both supported via SQLAlchemy. Connection string in .env controls which.
4. **Ollama model names**: Standardize to `qwen2.5:7b` (the chat model) and `sqlcoder:7b` (NL2SQL)
5. **Dark theme**: Apply via Tailwind `dark` class on root element + shadcn/ui dark CSS variables
6. **OCR stays**: PaddleOCR integration preserved as-is, with minor fixes

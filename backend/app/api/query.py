"""
查询 API
- 自然语言转 SQL
- 执行 SQL 查询
- 查询历史
"""
import time
import json
from typing import Optional
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from loguru import logger

from app.core.database import get_db
from app.core.config import settings
from app.core.security import validate_sql
from app.models.db_models import QueryHistory
from app.schemas.schemas import (
    NL2SQLRequest, NL2SQLResponse,
    QueryExecuteRequest, QueryExecuteResponse,
    QueryHistoryResponse,
)
from app.services.ai.nl2sql import nl2sql_service
from app.services.data.db_connector import db_connector
from app.utils.helpers import (
    get_datasource_or_404, build_conn_config, create_sync_engine, normalize_sync_url,
)

router = APIRouter()



@router.post("/nl2sql", response_model=NL2SQLResponse, summary="自然语言转SQL")
async def natural_language_to_sql(
    req: NL2SQLRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    将自然语言问题转换为 SQL 查询
    使用 sqlcoder 模型
    """
    ds = await get_datasource_or_404(req.datasource_id, db)

    if not ds.column_info:
        raise HTTPException(400, "数据源缺少列信息")

    result = await nl2sql_service.convert(
        question=req.question,
        table_name=ds.table_name or "data",
        column_info=ds.column_info,
        db_type=ds.db_type or "sqlite",
    )

    return NL2SQLResponse(sql=result["sql"], explanation=result.get("explanation"))


@router.post("/execute", response_model=QueryExecuteResponse, summary="执行SQL查询")
async def execute_query(
    req: QueryExecuteRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    执行 SQL 查询并返回结果
    仅支持 SELECT 语句
    """
    ds = await get_datasource_or_404(req.datasource_id, db)

    # 安全校验
    try:
        validated_sql = validate_sql(req.sql)
    except ValueError as e:
        raise HTTPException(400, f"SQL 安全校验失败: {e}")

    start_time = time.time()

    try:
        if ds.source_type == "file":
            # 文件数据源 → 主库（使用同步引擎）
            # 统一走 normalize_sync_url，兼容 sqlite+aiosqlite / postgresql+asyncpg 等异步 URL
            db_url = normalize_sync_url(settings.DATABASE_URL)
            sync_engine = create_sync_engine(db_url)
            try:
                df = pd.read_sql(validated_sql, sync_engine)
            finally:
                # SQL 执行异常时也要释放连接，避免连接泄漏
                sync_engine.dispose()
        else:
            # 外部数据库
            conn_config = build_conn_config(ds)
            df = db_connector.execute_query(conn_config, validated_sql)

        execution_time = time.time() - start_time

        # 记录历史
        history = QueryHistory(
            datasource_id=req.datasource_id,
            natural_query=req.question,
            sql_query=validated_sql,
            result_preview=json.dumps(df.head(5).to_dict(orient="records"), ensure_ascii=False, default=str),
            row_count=len(df),
            execution_time=round(execution_time, 3),
            success=True,
        )
        db.add(history)

        return QueryExecuteResponse(
            columns=list(df.columns),
            rows=df.to_dict(orient="records"),
            row_count=len(df),
            execution_time=round(execution_time, 3),
        )

    except Exception as e:
        execution_time = time.time() - start_time
        # 记录失败历史
        history = QueryHistory(
            datasource_id=req.datasource_id,
            natural_query=req.question,
            sql_query=validated_sql,
            row_count=0,
            execution_time=round(execution_time, 3),
            success=False,
            error_message=str(e),
        )
        db.add(history)
        logger.error(f"SQL 执行失败: {e}")
        # 异常路径下 get_db 会回滚，这里先显式提交，保证失败记录也能落库
        try:
            await db.commit()
        except Exception as commit_err:  # pragma: no cover - 提交失败不应掩盖原始错误
            logger.warning(f"失败查询历史写入失败: {commit_err}")
            await db.rollback()
        raise HTTPException(400, f"SQL 执行失败: {e}")


@router.get("/history", response_model=list[QueryHistoryResponse], summary="查询历史")
async def get_query_history(
    datasource_id: Optional[int] = Query(None, description="按数据源过滤"),
    limit: int = Query(50, ge=1, le=500, description="返回条数"),
    db: AsyncSession = Depends(get_db),
):
    """获取查询历史"""
    query = select(QueryHistory).order_by(QueryHistory.created_at.desc())
    if datasource_id:
        query = query.where(QueryHistory.datasource_id == datasource_id)
    query = query.limit(limit)

    result = await db.execute(query)
    return result.scalars().all()

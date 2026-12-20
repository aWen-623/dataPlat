"""
仪表盘 API
- 统计概览
- 最近查询
"""
from fastapi import APIRouter, Depends, Query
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
    limit: int = Query(10, ge=1, le=200, description="返回条数"),
    db: AsyncSession = Depends(get_db),
):
    """获取最近的查询记录"""
    result = await db.execute(
        select(QueryHistory)
        .order_by(QueryHistory.created_at.desc())
        .limit(limit)
    )
    return result.scalars().all()

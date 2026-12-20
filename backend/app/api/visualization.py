"""
可视化 API
- 图表推荐
"""
from fastapi import APIRouter, HTTPException
from loguru import logger

from app.schemas.schemas import (
    ChartRecommendRequest, ChartRecommendResponse,
)
from app.services.ai.chart_recommender import chart_recommender

router = APIRouter()


@router.post("/recommend", response_model=ChartRecommendResponse, summary="图表推荐")
async def recommend_charts(req: ChartRecommendRequest):
    """
    根据数据特征智能推荐图表类型

    规则引擎：
    - 时间序列 → 折线图
    - 分类对比 → 柱状图
    - 占比分析 → 饼图
    - 排名数据 → 条形图
    - 两数值列 → 散点图
    - 超过5维度 → 表格
    """
    try:
        recommendations = chart_recommender.recommend(
            columns=req.columns,
            column_types=req.column_types,
            sample_data=req.sample_data,
            row_count=req.row_count,
        )
        return ChartRecommendResponse(recommendations=recommendations)
    except Exception as e:
        logger.error(f"图表推荐失败: {e}")
        raise HTTPException(500, f"图表推荐失败: {e}")

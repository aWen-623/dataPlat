"""
总路由注册
"""
from fastapi import APIRouter

from app.api.datasources import router as ds_router
from app.api.query import router as query_router
from app.api.visualization import router as viz_router
from app.api.report import router as report_router
from app.api.models_mgmt import router as models_router
from app.api.dashboard import router as dash_router

api_router = APIRouter()

api_router.include_router(ds_router, prefix="/datasources", tags=["数据源管理"])
api_router.include_router(query_router, prefix="/query", tags=["查询"])
api_router.include_router(viz_router, prefix="/visualization", tags=["可视化"])
api_router.include_router(report_router, prefix="/report", tags=["报告"])
api_router.include_router(models_router, prefix="/models", tags=["模型管理"])
api_router.include_router(dash_router, prefix="/dashboard", tags=["仪表盘"])

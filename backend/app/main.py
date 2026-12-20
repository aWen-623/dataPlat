"""
FastAPI 应用主入口
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from app.core.config import settings
from app.core.database import init_db
from app.api.router import api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    logger.info("🚀 数据智能分析平台启动中...")
    # 初始化数据库
    await init_db()
    logger.info("✅ 数据库初始化完成")
    yield
    from app.services.ai.ollama_client import ollama_client
    await ollama_client.close()
    logger.info("应用关闭")


app = FastAPI(
    title="数据智能分析平台",
    description="基于 AI 的数据可视化与智能分析后端服务",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    swagger_ui_parameters={"defaultModelsExpandDepth": -1},
)

# CORS 配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    # 前端导出报告时需要读取后端返回的真实文件名
    expose_headers=["Content-Disposition"],
)

# 注册路由
app.include_router(api_router, prefix="/api")


@app.get("/")
async def root():
    return {"message": "数据智能分析平台 API", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}

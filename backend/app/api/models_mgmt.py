"""
模型管理 API
- 查看模型状态
- 下载模型
"""
import datetime
import json
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from loguru import logger

from app.core.database import get_db
from app.core.config import settings
from app.models.db_models import ModelStatus
from app.schemas.schemas import ModelDownloadRequest
from app.services.ai.ollama_client import ollama_client

router = APIRouter()

# 关注的模型列表
TRACKED_MODELS = [
    settings.OLLAMA_NL2SQL_MODEL,
    settings.OLLAMA_CHAT_MODEL,
]


@router.get("/status", summary="模型状态")
async def get_models_status(db: AsyncSession = Depends(get_db)):
    """
    获取 Ollama 服务及模型状态
    返回 {online, currentModel, models}
    """
    health = await ollama_client.check_health()
    is_online = health["status"] == "ok"
    available_models = health.get("models", [])

    # 构建模型列表
    model_list = []
    now = datetime.datetime.now(datetime.timezone.utc)

    for model_name in TRACKED_MODELS:
        is_available = any(model_name in m or m in model_name for m in available_models)

        result = await db.execute(
            select(ModelStatus).where(ModelStatus.model_name == model_name)
        )
        db_model = result.scalar_one_or_none()

        if db_model:
            db_model.status = "ready" if is_available else "down"
            # 已成功拉取过的模型不应因暂时连不上服务而被标记为未下载
            db_model.downloaded = is_available or bool(db_model.downloaded)
            db_model.last_check = now
            if not is_online:
                db_model.error_message = health.get("detail")
        else:
            db_model = ModelStatus(
                model_name=model_name,
                status="ready" if is_available else "down",
                downloaded=is_available,
                last_check=now,
                error_message=health.get("detail") if not is_online else None,
            )
            db.add(db_model)

        model_list.append({
            "name": model_name,
            "status": "running" if is_available else "stopped",
            "downloaded": is_available,
        })

    return {
        "online": is_online,
        "currentModel": TRACKED_MODELS[0] if TRACKED_MODELS else None,
        "models": model_list,
    }


@router.post("/download", summary="下载模型")
async def download_model(
    req: ModelDownloadRequest,
):
    """
    下载指定模型
    流式返回下载进度
    """
    async def progress_stream():
        """SSE 流式进度"""
        try:
            async for progress in ollama_client.pull_model(req.model_name):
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


@router.get("/health", summary="Ollama 服务健康检查")
async def ollama_health():
    """检查 Ollama 服务状态"""
    health = await ollama_client.check_health()
    return health

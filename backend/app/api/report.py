"""
报告 API
- 生成分析报告
- 导出报告 (PDF/Markdown)
"""
import os
import datetime
import pandas as pd
from typing import Optional
from fastapi import (
    APIRouter, Depends, File, HTTPException, Query, UploadFile,
)
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from loguru import logger

from app.core.database import get_db
from app.core.config import settings
from app.models.db_models import Report
from app.schemas.schemas import (
    ReportGenerateRequest, ReportExportRequest, ReportResponse,
)
from app.services.ai.report_generator import report_generator
from app.services.report.pdf_export import pdf_exporter
from app.services.data.file_processor import file_processor
from app.core.security import validate_sql, sanitize_identifier
from app.utils.helpers import (
    ensure_dir, get_datasource_or_404, safe_filename, build_conn_config,
    create_sync_engine,
)

router = APIRouter()


@router.post("/generate", response_model=ReportResponse, summary="生成报告")
async def generate_report(
    req: ReportGenerateRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    基于数据源生成 AI 分析报告
    - 自动统计关键指标
    - 使用 qwen 模型生成解读
    """
    ds = await get_datasource_or_404(req.datasource_id, db)

    # 获取数据统计信息
    try:
        if ds.source_type == "file":
            # 使用同步引擎读取 SQLite（URL 由 create_sync_engine 统一归一化）
            sync_engine = create_sync_engine(settings.DATABASE_URL)
            safe_table = sanitize_identifier(ds.table_name)
            try:
                df = pd.read_sql(f"SELECT * FROM {safe_table}", sync_engine)
            finally:
                # 读取异常时同样释放连接，避免连接泄漏
                sync_engine.dispose()
        else:
            # 外部数据库
            from app.services.data.db_connector import db_connector
            conn_config = build_conn_config(ds)
            if req.sql:
                sql = validate_sql(req.sql)
            else:
                safe_table = sanitize_identifier(ds.table_name)
                sql = f"SELECT * FROM {safe_table} LIMIT 1000"
            df = db_connector.execute_query(conn_config, sql)

        # 构建数据摘要
        data_summary = {
            "columns": list(df.columns),
            "row_count": len(df),
            "stats": file_processor.get_stats(df),
            "sample": df.head(5).to_dict(orient="records"),
            "sql": req.sql,
        }
    except Exception as e:
        raise HTTPException(400, f"获取数据失败: {e}")

    # AI 生成报告
    title = req.title or f"{ds.name} 数据分析报告"
    result = await report_generator.generate(
        data_summary=data_summary,
        title=title,
        question=req.question,
    )

    # 保存报告
    report = Report(
        title=title,
        datasource_id=req.datasource_id,
        content=result["content"],
        summary=result["summary"],
    )
    db.add(report)
    await db.flush()
    await db.refresh(report)

    return report


@router.post("/export", summary="导出报告")
async def export_report(
    req: ReportExportRequest,
    db: AsyncSession = Depends(get_db),
):
    """导出报告为 PDF 或 Markdown"""
    result = await db.execute(select(Report).where(Report.id == req.report_id))
    report = result.scalar_one_or_none()
    if not report:
        raise HTTPException(404, "报告不存在")

    if req.format == "pdf":
        file_path = pdf_exporter.export(
            content=report.content or "",
            title=report.title,
        )
    elif req.format == "markdown":
        output_dir = ensure_dir(settings.UPLOAD_DIR)
        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"report_{timestamp}.md"
        file_path = os.path.join(output_dir, filename)
        content = (report.content or "").lstrip()
        # 报告正文通常已以 "# 标题" 开头，避免导出时重复写入标题
        if content.startswith(f"# {report.title}"):
            body = content
        else:
            body = f"# {report.title}\n\n{content}"
        if not body.endswith("\n"):
            body += "\n"
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(body)
    else:
        raise HTTPException(400, f"不支持的格式: {req.format}")

    # 更新报告记录
    report.file_path = file_path

    return FileResponse(
        path=file_path,
        filename=os.path.basename(file_path),
        media_type="application/octet-stream",
    )


@router.get("/list", response_model=list[ReportResponse], summary="报告列表")
async def list_reports(
    datasource_id: Optional[int] = Query(None, description="按数据源过滤"),
    limit: int = Query(20, ge=1, le=200, description="返回条数"),
    db: AsyncSession = Depends(get_db),
):
    """获取报告列表"""
    query = select(Report).order_by(Report.created_at.desc())
    if datasource_id:
        query = query.where(Report.datasource_id == datasource_id)
    query = query.limit(limit)

    result = await db.execute(query)
    return result.scalars().all()


@router.post("/ocr", summary="OCR 识别")
async def ocr_recognize(file: UploadFile = File(...)):
    """
    图片 OCR 文字识别
    支持表格结构解析

    前端以 multipart/form-data 上传图片（字段名 file），这里落盘后交给 OCR 服务识别。
    """
    from app.services.ai.ocr_service import ocr_service

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in {".png", ".jpg", ".jpeg", ".bmp", ".webp", ".tiff"}:
        raise HTTPException(400, f"不支持的图片格式: {ext or '未知'}")

    content = await file.read()
    if not content:
        raise HTTPException(400, "上传文件为空")

    upload_dir = ensure_dir(os.path.join(settings.UPLOAD_DIR, "ocr"))
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    saved_path = os.path.join(
        upload_dir, f"ocr_{timestamp}_{safe_filename(file.filename or 'image')}"
    )
    with open(saved_path, "wb") as f:
        f.write(content)

    try:
        result = await ocr_service.recognize(saved_path)
        return result
    except FileNotFoundError as e:
        raise HTTPException(404, str(e))
    except Exception as e:
        logger.error(f"OCR 识别失败: {e}")
        raise HTTPException(500, f"OCR 识别失败: {e}")
    finally:
        await file.close()

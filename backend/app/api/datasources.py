"""
数据源管理 API
- 文件上传 (CSV/Excel)
- 数据库连接
- 数据源列表
"""
import os
import re
import uuid
import pandas as pd
from typing import Any, Dict, Optional
from fastapi import (
    APIRouter, Depends, UploadFile, File, Form, HTTPException, Query,
)
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, text
from loguru import logger

from app.core.database import get_db
from app.core.config import settings
from app.core.security import sanitize_identifier, encrypt_password
from app.models.db_models import DataSource
from app.schemas.schemas import (
    DataSourceCreate, DataSourceResponse, DataSourceList, MessageResponse,
    DataPreviewResponse,
)
from app.services.data.file_processor import file_processor
from app.services.data.db_connector import db_connector
from app.utils.helpers import (
    safe_filename, ensure_dir, get_datasource_or_404, create_sync_engine,
    build_conn_config, normalize_sync_url,
)

router = APIRouter()


@router.post("/upload", response_model=DataSourceResponse, summary="上传文件")
async def upload_file(
    file: UploadFile = File(...),
    name: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
):
    """
    上传 CSV/Excel 文件作为数据源
    - 自动检测文件类型和编码
    - 解析列信息和数据类型
    - 存入 SQLite 数据库
    """
    # 校验文件类型
    original_name = file.filename or "upload"
    ext = os.path.splitext(original_name)[1].lower()
    if ext not in file_processor.SUPPORTED_TYPES:
        raise HTTPException(400, f"不支持的文件类型: {ext}")

    # 保存文件（文件名加唯一后缀，避免同名上传覆盖已有数据源的源文件）
    upload_dir = ensure_dir(settings.UPLOAD_DIR)
    stem, ext = os.path.splitext(safe_filename(original_name))
    save_name = f"{stem}_{uuid.uuid4().hex[:8]}{ext}"
    save_path = os.path.join(upload_dir, save_name)

    with open(save_path, "wb") as f:
        content = await file.read()
        if len(content) > settings.MAX_UPLOAD_SIZE:
            raise HTTPException(400, f"文件大小超过限制 ({settings.MAX_UPLOAD_SIZE // 1024 // 1024}MB)")
        f.write(content)

    # 解析文件
    try:
        result = file_processor.process(save_path)
    except Exception as e:
        if os.path.exists(save_path):
            os.remove(save_path)
        raise HTTPException(400, f"文件解析失败: {e}")

    df = result["dataframe"]

    from app.services.data.data_cleaner import data_cleaner
    # 自动清洗
    df = data_cleaner.clean(df)
    result["row_count"] = len(df)

    # 导入到 SQLite：表名唯一且只保留 ASCII 字符，
    # 避免中文/特殊字符文件名导致后续 SELECT 语句失效，也避免同名文件覆盖其他数据源的表
    base = os.path.splitext(save_name)[0]
    base = re.sub(r"[^0-9a-zA-Z_]+", "_", base).strip("_").lower()[:40] or "data"
    table_name = f"ds_{base}_{uuid.uuid4().hex[:6]}"

    db_url = normalize_sync_url(settings.DATABASE_URL)
    sync_engine = create_sync_engine(db_url)
    try:
        df.to_sql(table_name, sync_engine, if_exists="replace", index=False)
    except Exception as e:
        # 入库失败时清理已落盘的文件，避免留下孤儿文件
        if os.path.exists(save_path):
            os.remove(save_path)
        raise HTTPException(400, f"数据入库失败: {e}")
    finally:
        sync_engine.dispose()

    # 保存数据源记录
    ds = DataSource(
        name=name or original_name,
        source_type="file",
        file_path=save_path,
        file_type=result["file_type"],
        table_name=table_name,
        row_count=result["row_count"],
        column_info=result["column_info"],
    )
    db.add(ds)
    await db.flush()
    await db.refresh(ds)

    return ds


def _first_user_table(conn_config: Dict[str, Any]) -> Optional[str]:
    """连接外部数据库时未指定表，自动选取第一张业务表"""
    db_type = (conn_config.get("db_type") or "").lower()
    if db_type == "sqlite":
        sql = (
            "SELECT name FROM sqlite_master "
            "WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        )
    elif db_type == "mysql":
        sql = (
            "SELECT table_name AS name FROM information_schema.tables "
            "WHERE table_schema = DATABASE() ORDER BY table_name"
        )
    elif db_type == "postgresql":
        sql = (
            "SELECT table_name AS name FROM information_schema.tables "
            "WHERE table_schema = 'public' ORDER BY table_name"
        )
    else:
        return None

    try:
        df = db_connector.execute_query(conn_config, sql)
        if df is None or df.empty:
            return None
        return str(df.iloc[0]["name"])
    except Exception as exc:  # noqa: BLE001
        logger.warning(f"自动获取数据库表失败: {exc}")
        return None


@router.post("/connect", response_model=DataSourceResponse, summary="连接数据库")
async def connect_database(
    config: DataSourceCreate,
    db: AsyncSession = Depends(get_db),
):
    """连接外部数据库作为数据源"""
    # SQLite 只需 database（文件路径）；其他数据库类型要求连接参数完整
    db_type = (config.db_type or "").strip().lower()
    if db_type != "sqlite":
        missing = [
            field_name for field_name in ("host", "port", "database", "user", "password")
            if getattr(config, field_name) in (None, "")
        ]
        if missing:
            raise HTTPException(400, f"{db_type or '数据库'} 数据源缺少必填字段: {', '.join(missing)}")

    # 测试连接
    conn_config = {
        "db_type": config.db_type,
        "host": config.host,
        "port": config.port,
        "database": config.database,
        "user": config.user,
        "password": config.password,
    }
    test_result = db_connector.test_connection(conn_config)

    if not test_result["success"]:
        raise HTTPException(400, f"数据库连接失败: {test_result['detail']}")

    # 获取表信息（如果指定了表名）
    table_name = config.table_name
    column_info = None
    row_count = 0

    # 未指定表时自动选取第一张业务表，保证预览与查询可用
    if not table_name:
        table_name = _first_user_table(conn_config)

    if table_name:
        try:
            table_info = db_connector.get_table_info(conn_config, table_name)
            column_info = table_info["columns"]
            row_count = table_info["row_count"]
        except Exception as e:
            logger.warning(f"获取表信息失败: {e}")

    # 保存记录
    ds = DataSource(
        name=config.name,
        source_type="database",
        db_type=config.db_type,
        db_host=config.host,
        db_port=config.port,
        db_name=config.database,
        db_user=config.user,
        db_password=encrypt_password(config.password),
        table_name=table_name,
        row_count=row_count,
        column_info=column_info,
    )
    db.add(ds)
    await db.flush()
    await db.refresh(ds)

    return ds


@router.get("/", response_model=DataSourceList, summary="数据源列表")
async def list_datasources(
    skip: int = 0,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
):
    """获取所有数据源"""
    # 总数
    count_result = await db.execute(select(func.count(DataSource.id)))
    total = count_result.scalar() or 0

    # 分页
    result = await db.execute(
        select(DataSource).order_by(DataSource.created_at.desc()).offset(skip).limit(limit)
    )
    items = result.scalars().all()

    return DataSourceList(total=total, items=items)


@router.get("/{ds_id}", response_model=DataSourceResponse, summary="数据源详情")
async def get_datasource(ds_id: int, db: AsyncSession = Depends(get_db)):
    """获取数据源详情"""
    result = await db.execute(select(DataSource).where(DataSource.id == ds_id))
    ds = result.scalar_one_or_none()
    if not ds:
        raise HTTPException(404, "数据源不存在")
    return ds


@router.delete("/{ds_id}", response_model=MessageResponse, summary="删除数据源")
async def delete_datasource(ds_id: int, db: AsyncSession = Depends(get_db)):
    """删除数据源"""
    result = await db.execute(select(DataSource).where(DataSource.id == ds_id))
    ds = result.scalar_one_or_none()
    if not ds:
        raise HTTPException(404, "数据源不存在")

    # 删除上传文件的物理副本
    if ds.file_path and os.path.exists(ds.file_path):
        try:
            os.remove(ds.file_path)
        except OSError as e:
            logger.warning(f"删除数据源文件失败 {ds.file_path}: {e}")

    # 删除文件数据源对应的落库表，避免残留孤儿表
    if ds.source_type == "file" and ds.table_name:
        safe_table = sanitize_identifier(ds.table_name)
        engine = None
        try:
            engine = create_sync_engine(settings.DATABASE_URL)
            with engine.begin() as conn:
                conn.execute(text(f"DROP TABLE IF EXISTS {safe_table}"))
        except Exception as e:
            logger.warning(f"删除数据源表失败 {ds.table_name}: {e}")
        finally:
            if engine is not None:
                engine.dispose()

    await db.delete(ds)
    return MessageResponse(message=f"数据源 '{ds.name}' 已删除")


@router.get("/{ds_id}/preview", response_model=DataPreviewResponse, summary="数据预览")
async def preview_datasource(
    ds_id: int,
    limit: int = Query(50, ge=1, le=1000, description="预览行数"),
    db: AsyncSession = Depends(get_db),
):
    """预览数据源的前 N 行数据"""
    ds = await get_datasource_or_404(ds_id, db)

    if not ds.table_name:
        raise HTTPException(400, "数据源没有关联的表")

    safe_table = sanitize_identifier(ds.table_name)

    if ds.source_type == "file":
        db_url = normalize_sync_url(settings.DATABASE_URL)
        sync_engine = create_sync_engine(db_url)
        try:
            df = pd.read_sql(f"SELECT * FROM {safe_table} LIMIT {limit}", sync_engine)
            count_result = pd.read_sql(f"SELECT COUNT(*) as cnt FROM {safe_table}", sync_engine)
            total = int(count_result["cnt"].iloc[0])
        finally:
            sync_engine.dispose()
    else:
        conn_config = build_conn_config(ds)
        df = db_connector.execute_query(conn_config, f"SELECT * FROM {safe_table} LIMIT {limit}")
        total = len(df)

    return DataPreviewResponse(
        columns=list(df.columns),
        rows=df.to_dict(orient="records"),
        total=total,
    )

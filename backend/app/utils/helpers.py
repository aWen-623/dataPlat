"""
通用工具函数
"""
import os
import uuid
import hashlib


def generate_id() -> str:
    """生成唯一ID"""
    return str(uuid.uuid4())


def safe_filename(filename: str) -> str:
    """生成安全的文件名"""
    # 移除路径分隔符和危险字符
    unsafe = r'<>:"/\|?*'
    clean = filename
    for ch in unsafe:
        clean = clean.replace(ch, "_")
    return clean


def ensure_dir(path: str) -> str:
    """确保目录存在"""
    os.makedirs(path, exist_ok=True)
    return path


def file_hash(file_path: str) -> str:
    """计算文件 MD5"""
    h = hashlib.md5()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


def truncate_text(text: str, max_len: int = 500) -> str:
    """截断文本"""
    if len(text) <= max_len:
        return text
    return text[:max_len] + "..."


def format_file_size(size_bytes: int) -> str:
    """格式化文件大小"""
    for unit in ["B", "KB", "MB", "GB"]:
        if size_bytes < 1024:
            return f"{size_bytes:.1f} {unit}"
        size_bytes /= 1024
    return f"{size_bytes:.1f} TB"


from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select


async def get_datasource_or_404(ds_id: int, db: AsyncSession):
    """获取数据源，不存在则抛 404"""
    from app.models.db_models import DataSource
    result = await db.execute(select(DataSource).where(DataSource.id == ds_id))
    ds = result.scalar_one_or_none()
    if not ds:
        raise HTTPException(404, f"数据源 {ds_id} 不存在")
    return ds


# 异步驱动 → 同步驱动映射，避免调用方把异步 URL 直接交给同步引擎
_ASYNC_DRIVER_MAP = {
    "+aiosqlite": "",
    "+aiomysql": "+pymysql",
    "+asyncmy": "+pymysql",
    "+asyncpg": "+psycopg2",
    "+aiopg": "+psycopg2",
}


def normalize_sync_url(db_url: str) -> str:
    """把异步驱动的数据库 URL 归一化为对应的同步驱动 URL"""
    if not db_url:
        return db_url
    for async_driver, sync_driver in _ASYNC_DRIVER_MAP.items():
        if async_driver in db_url:
            return db_url.replace(async_driver, sync_driver)
    return db_url


def build_conn_config(ds) -> dict:
    """由数据源记录构造外部数据库连接配置（密码自动解密，兼容历史明文记录）"""
    from app.core.security import decrypt_password

    return {
        "db_type": ds.db_type,
        "host": ds.db_host,
        "port": ds.db_port,
        "database": ds.db_name,
        "user": ds.db_user,
        "password": decrypt_password(ds.db_password),
    }


def create_sync_engine(db_url: str):
    """创建同步 SQLAlchemy 引擎（供 pandas.to_sql / read_sql 使用）

    传入异步 URL（如 sqlite+aiosqlite）时会自动归一化为同步驱动，
    避免在同步引擎上触发 greenlet / await_ 相关错误。
    """
    from sqlalchemy import create_engine

    db_url = normalize_sync_url(db_url)

    kwargs = {"pool_pre_ping": True}
    if db_url.startswith("sqlite"):
        # SQLite 在 FastAPI 多线程环境下需关闭 check_same_thread
        kwargs["connect_args"] = {"check_same_thread": False}
        kwargs["pool_pre_ping"] = False
        if ":///" in db_url:
            path = db_url.split(":///", 1)[1]
            if path and path != ":memory:":
                ensure_dir(os.path.dirname(os.path.abspath(path)) or ".")
    else:
        kwargs["pool_recycle"] = 3600
    return create_engine(db_url, **kwargs)

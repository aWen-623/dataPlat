"""
SQLAlchemy ORM 模型
"""
import datetime
from datetime import timezone
from sqlalchemy import (
    Column, Integer, String, Text, DateTime, JSON, Boolean, Float,
)
from app.core.database import Base


class DataSource(Base):
    """数据源表"""
    __tablename__ = "data_sources"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(200), nullable=False, comment="数据源名称")
    source_type = Column(String(50), nullable=False, comment="类型: file / database")
    # 文件相关
    file_path = Column(String(500), nullable=True, comment="文件路径")
    file_type = Column(String(20), nullable=True, comment="文件类型 csv/xlsx/xls")
    # 数据库相关
    db_type = Column(String(50), nullable=True, comment="数据库类型 mysql/postgresql/sqlite")
    db_host = Column(String(200), nullable=True)
    db_port = Column(Integer, nullable=True)
    db_name = Column(String(200), nullable=True)
    db_user = Column(String(200), nullable=True)
    db_password = Column(String(500), nullable=True)
    # 元信息
    table_name = Column(String(200), nullable=True, comment="对应的表名")
    row_count = Column(Integer, default=0, comment="行数")
    column_info = Column(JSON, nullable=True, comment="列信息 JSON")
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.datetime.now(timezone.utc), onupdate=lambda: datetime.datetime.now(timezone.utc))


class QueryHistory(Base):
    """查询历史表"""
    __tablename__ = "query_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    datasource_id = Column(Integer, nullable=False, comment="数据源ID")
    natural_query = Column(Text, nullable=True, comment="自然语言查询")
    sql_query = Column(Text, nullable=False, comment="执行的SQL")
    result_preview = Column(Text, nullable=True, comment="结果预览 JSON")
    row_count = Column(Integer, default=0, comment="返回行数")
    execution_time = Column(Float, default=0.0, comment="执行耗时(秒)")
    success = Column(Boolean, default=True, comment="是否成功")
    error_message = Column(Text, nullable=True, comment="错误信息")
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(timezone.utc))


class Report(Base):
    """报告表"""
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String(500), nullable=False, comment="报告标题")
    datasource_id = Column(Integer, nullable=False, comment="数据源ID")
    content = Column(Text, nullable=True, comment="报告内容 Markdown")
    summary = Column(Text, nullable=True, comment="核心结论")
    file_path = Column(String(500), nullable=True, comment="导出文件路径")
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(timezone.utc))


class ModelStatus(Base):
    """模型状态表"""
    __tablename__ = "model_status"

    id = Column(Integer, primary_key=True, autoincrement=True)
    model_name = Column(String(200), nullable=False, unique=True, comment="模型名称")
    status = Column(String(50), default="unknown", comment="状态: available/downloading/ready/error")
    size = Column(String(50), nullable=True, comment="模型大小")
    downloaded = Column(Boolean, default=False, comment="是否已下载")
    last_check = Column(DateTime, nullable=True, comment="最后检查时间")
    error_message = Column(Text, nullable=True)

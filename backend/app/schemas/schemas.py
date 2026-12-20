"""
Pydantic 请求/响应模型
"""
from datetime import datetime
from typing import Optional, List, Any, Dict
from pydantic import BaseModel, Field


# ========== 数据源 ==========

class DataSourceCreate(BaseModel):
    """创建数据源（数据库连接）"""
    name: str = Field(..., description="数据源名称")
    db_type: str = Field(..., description="数据库类型: mysql/postgresql/sqlite")
    host: Optional[str] = Field(None, description="主机地址（SQLite 无需）")
    port: Optional[int] = Field(None, description="端口（SQLite 无需）")
    database: str = Field(..., description="数据库名 / SQLite 文件路径")
    user: Optional[str] = Field(None, description="用户名（SQLite 无需）")
    password: Optional[str] = Field(None, description="密码（SQLite 无需）")
    table_name: Optional[str] = Field(None, description="指定表名")


class DataSourceResponse(BaseModel):
    """数据源响应"""
    id: int
    name: str
    source_type: str
    table_name: Optional[str] = None
    row_count: int = 0
    column_info: Optional[List[Dict[str, Any]]] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class DataSourceList(BaseModel):
    """数据源列表"""
    total: int
    items: List[DataSourceResponse]


# ========== 查询 ==========

class NL2SQLRequest(BaseModel):
    """自然语言转SQL请求"""
    datasource_id: int = Field(..., description="数据源ID")
    question: str = Field(..., description="自然语言问题")


class NL2SQLResponse(BaseModel):
    """NL2SQL 响应"""
    sql: str
    explanation: Optional[str] = None


class QueryExecuteRequest(BaseModel):
    """执行SQL请求"""
    datasource_id: int = Field(..., description="数据源ID")
    sql: str = Field(..., description="SQL语句")
    question: Optional[str] = Field(None, description="来源自然语言问题，用于查询历史回溯")


class QueryExecuteResponse(BaseModel):
    """查询执行响应"""
    columns: List[str]
    rows: List[Dict[str, Any]]
    row_count: int
    execution_time: float


class QueryHistoryResponse(BaseModel):
    """查询历史"""
    id: int
    datasource_id: int
    natural_query: Optional[str] = None
    sql_query: str
    row_count: int = 0
    execution_time: float = 0.0
    success: bool = True
    error_message: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ========== 可视化 ==========

class ChartRecommendRequest(BaseModel):
    """图表推荐请求"""
    columns: List[str] = Field(..., description="列名列表")
    column_types: Dict[str, str] = Field(..., description="列类型映射 {col: type}")
    sample_data: List[Dict[str, Any]] = Field(..., description="样本数据")
    row_count: int = Field(0, description="总行数")


class ChartRecommendation(BaseModel):
    """单个图表推荐"""
    chart_type: str = Field(..., description="图表类型")
    title: str = Field(..., description="推荐标题")
    x_column: Optional[str] = None
    y_column: Optional[str] = None
    reason: str = Field("", description="推荐理由")
    config: Optional[Dict[str, Any]] = Field(None, description="图表配置")


class ChartRecommendResponse(BaseModel):
    """图表推荐响应"""
    recommendations: List[ChartRecommendation]


# ========== 报告 ==========

class ReportGenerateRequest(BaseModel):
    """报告生成请求"""
    datasource_id: int = Field(..., description="数据源ID")
    title: Optional[str] = Field(None, description="报告标题")
    sql: Optional[str] = Field(None, description="指定SQL（可选）")
    question: Optional[str] = Field(None, description="分析问题")


class ReportExportRequest(BaseModel):
    """报告导出请求"""
    report_id: int = Field(..., description="报告ID")
    format: str = Field("pdf", description="导出格式: pdf / markdown")


class ReportResponse(BaseModel):
    """报告响应"""
    id: int
    title: str
    content: Optional[str] = None
    summary: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ========== 模型管理 ==========

class ModelStatusResponse(BaseModel):
    """模型状态"""
    model_name: str
    status: str
    size: Optional[str] = None
    downloaded: bool = False
    last_check: Optional[datetime] = None
    error_message: Optional[str] = None

    class Config:
        from_attributes = True


class ModelDownloadRequest(BaseModel):
    """模型下载请求"""
    model_name: str = Field(..., description="模型名称，如 sqlcoder:7b")


# ========== OCR ==========

class OCRRecognizeResponse(BaseModel):
    """OCR识别响应"""
    text: str
    tables: List[Dict[str, Any]] = Field(default_factory=list, description="识别到的表格")
    confidence: float = 0.0


# ========== 通用 ==========

class MessageResponse(BaseModel):
    """通用消息响应"""
    message: str
    success: bool = True


# ========== 仪表盘 ==========

class DashboardStatsResponse(BaseModel):
    """仪表盘统计"""
    datasource_count: int = 0
    query_count: int = 0
    report_count: int = 0
    model_online: bool = False


# ========== 数据预览 ==========

class DataPreviewResponse(BaseModel):
    """数据预览响应"""
    columns: List[str]
    rows: List[Dict[str, Any]]
    total: int

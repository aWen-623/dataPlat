"""
数据库连接管理服务
支持 MySQL / PostgreSQL / SQLite
"""
from typing import Dict, Any
import pandas as pd
from sqlalchemy import create_engine, text, inspect, URL
from loguru import logger
from app.core.security import sanitize_identifier


class DBConnector:
    """数据库连接器"""

    # 数据库类型与驱动映射
    DRIVER_MAP = {
        "mysql": "mysql+pymysql",
        "postgresql": "postgresql+psycopg2",
        "sqlite": "sqlite",
    }

    def test_connection(self, config: Dict[str, Any]) -> Dict[str, Any]:
        """
        测试数据库连接

        Args:
            config: {"db_type", "host", "port", "database", "user", "password"}

        Returns:
            {"success": True/False, "tables": [...], "detail": "..."}
        """
        try:
            engine = self._create_engine(config)
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))

            # 获取表列表
            inspector = inspect(engine)
            tables = inspector.get_table_names()

            engine.dispose()
            return {"success": True, "tables": tables, "detail": "连接成功"}

        except Exception as e:
            logger.error(f"数据库连接失败: {e}")
            return {"success": False, "tables": [], "detail": str(e)}

    def get_table_info(
        self, config: Dict[str, Any], table_name: str
    ) -> Dict[str, Any]:
        """
        获取表结构信息

        Returns:
            {"columns": [...], "row_count": int, "sample": [...]}
        """
        engine = self._create_engine(config)
        try:
            inspector = inspect(engine)
            columns = []
            for col in inspector.get_columns(table_name):
                columns.append({
                    "name": col["name"],
                    "type": str(col["type"]),
                    "nullable": col.get("nullable", True),
                })

            # 获取行数
            safe_table = sanitize_identifier(table_name)
            with engine.connect() as conn:
                result = conn.execute(text(f"SELECT COUNT(*) FROM {safe_table}"))
                row_count = result.scalar()

            # 样本数据
            df = pd.read_sql(f"SELECT * FROM {safe_table} LIMIT 10", engine)
            sample = df.to_dict(orient="records")

            return {
                "columns": columns,
                "row_count": row_count,
                "sample": sample,
            }
        finally:
            engine.dispose()

    def execute_query(
        self, config: Dict[str, Any], sql: str, limit: int = 1000
    ) -> pd.DataFrame:
        """执行 SQL 查询，返回 DataFrame"""
        engine = self._create_engine(config)
        try:
            df = pd.read_sql(sql, engine)
            if len(df) > limit:
                df = df.head(limit)
            return df
        finally:
            engine.dispose()

    def _create_engine(self, config: Dict[str, Any]):
        """创建 SQLAlchemy 引擎"""
        db_type = config["db_type"].lower()
        driver = self.DRIVER_MAP.get(db_type)
        if not driver:
            raise ValueError(f"不支持的数据库类型: {db_type}")

        if db_type == "sqlite":
            database = (config.get("database") or "").strip()
            if not database:
                raise ValueError("SQLite 数据源必须提供数据库文件路径")
            return create_engine(f"sqlite:///{database}", pool_pre_ping=False)

        # 使用 URL.create 构造连接串，自动对用户名/密码做 URL 编码，
        # 避免密码中含 @ / : / # 等字符时连接串解析失败
        url = URL.create(
            drivername=driver,
            username=config.get("user") or None,
            password=config.get("password") or None,
            host=config.get("host") or None,
            port=int(config["port"]) if config.get("port") else None,
            database=config.get("database") or None,
        )
        return create_engine(url, pool_pre_ping=True, pool_recycle=3600)


# 全局实例
db_connector = DBConnector()

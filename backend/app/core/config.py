"""
配置管理模块
从 .env 文件和环境变量加载配置
"""
from typing import List
from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    """应用配置"""

    # 数据库
    DATABASE_URL: str = "sqlite+aiosqlite:///./data_platform.db"

    # Ollama 配置
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_NL2SQL_MODEL: str = "sqlcoder:7b"
    OLLAMA_CHAT_MODEL: str = "qwen2.5:7b"
    OLLAMA_TIMEOUT: int = 120

    # 安全
    ENCRYPTION_KEY: str = "dataplat-dev-key-change-in-production!"

    # 服务配置
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    DEBUG: bool = True

    # CORS 允许的来源
    CORS_ORIGINS: List[str] = Field(default=["http://localhost:5173"])

    # 文件上传
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE: int = 100 * 1024 * 1024

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


# 全局配置实例
settings = Settings()

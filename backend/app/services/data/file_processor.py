"""
CSV/Excel 文件处理服务
支持文件解析、数据类型检测、大文件分块处理
"""
import os
from typing import Dict, Any
import pandas as pd
from loguru import logger


class FileProcessor:
    """文件处理器"""

    # 支持的文件类型
    SUPPORTED_TYPES = {".csv", ".xlsx", ".xls"}

    def process(self, file_path: str) -> Dict[str, Any]:
        """
        处理上传的文件

        Args:
            file_path: 文件路径

        Returns:
            {
                "dataframe": pd.DataFrame,
                "columns": [列名列表],
                "column_types": {列名: 类型},
                "row_count": 行数,
                "file_type": 文件类型,
            }
        """
        ext = os.path.splitext(file_path)[1].lower()
        if ext not in self.SUPPORTED_TYPES:
            raise ValueError(f"不支持的文件类型: {ext}，支持: {self.SUPPORTED_TYPES}")

        try:
            if ext == ".csv":
                df = self._read_csv(file_path)
            else:
                df = self._read_excel(file_path)
        except Exception as e:
            logger.error(f"文件读取失败: {e}")
            raise ValueError(f"文件读取失败: {e}")

        # 数据类型检测
        column_types = self._detect_types(df)

        # 列信息
        columns = list(df.columns)
        column_info = [
            {
                "name": col,
                "type": column_types[col],
                "nullable": bool(df[col].isnull().any()),
                "unique_count": int(df[col].nunique()),
            }
            for col in columns
        ]

        return {
            "dataframe": df,
            "columns": columns,
            "column_types": column_types,
            "column_info": column_info,
            "row_count": len(df),
            "file_type": ext.lstrip("."),
        }

    def _read_csv(self, file_path: str) -> pd.DataFrame:
        """读取 CSV，自动检测编码"""
        encodings = ["utf-8", "gbk", "gb2312", "latin-1"]
        for enc in encodings:
            try:
                df = pd.read_csv(file_path, encoding=enc, low_memory=False)
                if len(df.columns) > 1:
                    return df
            except (UnicodeDecodeError, pd.errors.ParserError):
                continue
        raise ValueError("无法识别 CSV 文件编码")

    def _read_excel(self, file_path: str) -> pd.DataFrame:
        """读取 Excel"""
        ext = os.path.splitext(file_path)[1].lower()
        engine = "xlrd" if ext == ".xls" else "openpyxl"
        return pd.read_excel(file_path, engine=engine)

    def _detect_types(self, df: pd.DataFrame) -> Dict[str, str]:
        """自动检测列数据类型"""
        type_map = {}
        for col in df.columns:
            dtype = df[col].dtype
            if pd.api.types.is_datetime64_any_dtype(dtype):
                type_map[col] = "datetime"
            elif pd.api.types.is_integer_dtype(dtype):
                type_map[col] = "integer"
            elif pd.api.types.is_float_dtype(dtype):
                type_map[col] = "float"
            elif pd.api.types.is_bool_dtype(dtype):
                type_map[col] = "boolean"
            else:
                type_map[col] = "text"
        return type_map

    @staticmethod
    def _to_scalar(value: Any) -> Any:
        """numpy / pandas 标量转 Python 原生类型，NaN / inf 转 None"""
        item = getattr(value, "item", None)
        if callable(item):
            try:
                value = item()
            except (ValueError, AttributeError):
                pass
        if isinstance(value, float) and (
            value != value or value in (float("inf"), float("-inf"))
        ):
            return None
        return value

    def get_stats(self, df: pd.DataFrame) -> Dict[str, Any]:
        """获取数据统计信息"""
        stats = {}
        for col in df.columns:
            dtype = df[col].dtype
            col_stats = {"null_count": int(df[col].isnull().sum())}

            if pd.api.types.is_numeric_dtype(dtype):
                has_value = not df[col].isnull().all()
                col_stats.update({
                    "min": self._to_scalar(df[col].min()),
                    "max": self._to_scalar(df[col].max()),
                    "mean": self._to_scalar(round(float(df[col].mean()), 2)) if has_value else None,
                    "std": self._to_scalar(round(float(df[col].std()), 2)) if has_value else None,
                })
            else:
                col_stats["top_values"] = {
                    str(k): int(v)
                    for k, v in df[col].value_counts().head(5).items()
                }

            stats[col] = col_stats
        return stats


# 全局实例
file_processor = FileProcessor()

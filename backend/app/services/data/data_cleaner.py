"""
数据清洗服务
缺失值处理、重复值处理、数据类型转换
"""
import pandas as pd
from typing import Dict, Any, Optional
from loguru import logger


class DataCleaner:
    """数据清洗器"""

    def clean(self, df: pd.DataFrame, options: Optional[Dict[str, Any]] = None) -> pd.DataFrame:
        """
        清洗 DataFrame

        Args:
            df: 原始数据
            options: 清洗选项 {
                "drop_duplicates": True,
                "fill_na_method": "auto",  # auto/drop/mean/median/mode/zero
                "drop_columns": [],        # 删除指定列
            }

        Returns:
            清洗后的 DataFrame
        """
        if options is None:
            options = {}

        result = df.copy()

        # 删除指定列
        drop_cols = options.get("drop_columns", [])
        if drop_cols:
            result = result.drop(columns=[c for c in drop_cols if c in result.columns], errors="ignore")

        # 去重
        if options.get("drop_duplicates", True):
            before = len(result)
            result = result.drop_duplicates()
            after = len(result)
            if before != after:
                logger.info(f"去重: {before} → {after} 行，移除 {before - after} 条重复记录")

        # 缺失值处理
        fill_method = options.get("fill_na_method", "auto")
        result = self._handle_missing(result, fill_method)

        return result

    def _handle_missing(self, df: pd.DataFrame, method: str) -> pd.DataFrame:
        """处理缺失值"""
        if method == "drop":
            return df.dropna()

        if method == "zero":
            return df.fillna(0)

        # auto 模式：根据列类型自动选择
        result = df.copy()
        for col in result.columns:
            if result[col].isnull().all():
                continue

            null_count = result[col].isnull().sum()
            if null_count == 0:
                continue

            if method in ("mean", "median"):
                if pd.api.types.is_numeric_dtype(result[col]):
                    fill_val = result[col].mean() if method == "mean" else result[col].median()
                    result[col] = result[col].fillna(fill_val)
                else:
                    result[col] = result[col].fillna("未知")
            elif method == "mode":
                mode_val = result[col].mode()
                if len(mode_val) > 0:
                    result[col] = result[col].fillna(mode_val.iloc[0])
            else:
                # auto: 数值用中位数，其他用众数或"未知"
                if pd.api.types.is_numeric_dtype(result[col]):
                    result[col] = result[col].fillna(result[col].median())
                else:
                    mode_val = result[col].mode()
                    if len(mode_val) > 0:
                        result[col] = result[col].fillna(mode_val.iloc[0])
                    else:
                        result[col] = result[col].fillna("未知")

            logger.debug(f"列 '{col}' 缺失值处理: {null_count} 个缺失值已填充 (method={method})")

        return result


# 全局实例
data_cleaner = DataCleaner()

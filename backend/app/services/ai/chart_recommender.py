"""
图表推荐引擎
基于规则的智能图表推荐
"""
from typing import List, Dict, Any
from app.schemas.schemas import ChartRecommendation


class ChartRecommender:
    """
    规则引擎：
    - 时间序列 → 折线图
    - 分类对比 → 柱状图
    - 占比分析 → 饼图
    - 排名数据 → 条形图
    - 两数值列 → 散点图
    - 超过5维度 → 表格
    """

    # 时间类型关键词
    TIME_KEYWORDS = {"date", "datetime", "time", "timestamp", "year", "month", "day", "日期", "时间"}
    # 数值类型
    NUMERIC_TYPES = {"int", "integer", "float", "double", "decimal", "number", "numeric", "bigint", "smallint", "real"}

    def recommend(
        self,
        columns: List[str],
        column_types: Dict[str, str],
        sample_data: List[Dict[str, Any]],
        row_count: int = 0,
    ) -> List[ChartRecommendation]:
        """
        根据数据特征推荐图表类型

        Args:
            columns: 列名列表
            column_types: 列类型映射
            sample_data: 样本数据
            row_count: 总行数

        Returns:
            推荐图表列表
        """
        recommendations: List[ChartRecommendation] = []

        # 分类列
        time_cols, numeric_cols, category_cols = self._classify_columns(columns, column_types)

        # 规则1: 超过5个维度 → 表格
        if len(columns) > 5:
            recommendations.append(ChartRecommendation(
                chart_type="table",
                title="数据明细表",
                reason="数据维度较多，建议以表格形式展示",
                config={"columns": columns},
            ))

        # 规则2: 时间序列 → 折线图
        if time_cols and numeric_cols:
            recommendations.append(ChartRecommendation(
                chart_type="line",
                title=f"{numeric_cols[0]} 随 {time_cols[0]} 变化趋势",
                x_column=time_cols[0],
                y_column=numeric_cols[0],
                reason="检测到时间列和数值列，适合展示趋势变化",
            ))

        # 规则3: 分类 + 数值 → 柱状图
        if category_cols and numeric_cols:
            # 检查分类基数
            cat_col = category_cols[0]
            unique_count = len(set(str(row.get(cat_col, "")) for row in sample_data[:100]))
            if unique_count <= 20:
                recommendations.append(ChartRecommendation(
                    chart_type="bar",
                    title=f"各{cat_col}的{numeric_cols[0]}对比",
                    x_column=cat_col,
                    y_column=numeric_cols[0],
                    reason=f"{cat_col} 有 {unique_count} 个分类，适合柱状图对比",
                ))

                # 规则4: 分类数少 → 饼图
                if 2 <= unique_count <= 8:
                    recommendations.append(ChartRecommendation(
                        chart_type="pie",
                        title=f"{cat_col} 占比分析",
                        x_column=cat_col,
                        y_column=numeric_cols[0],
                        reason=f"分类数量适中({unique_count})，适合占比展示",
                    ))

        # 规则5: 两个数值列 → 散点图
        if len(numeric_cols) >= 2:
            recommendations.append(ChartRecommendation(
                chart_type="scatter",
                title=f"{numeric_cols[0]} vs {numeric_cols[1]}",
                x_column=numeric_cols[0],
                y_column=numeric_cols[1],
                reason="两个数值列，适合散点图分析相关性",
            ))

        # 规则6: 排名数据 → 横向条形图
        if category_cols and numeric_cols and row_count and row_count <= 50:
            recommendations.append(ChartRecommendation(
                chart_type="horizontal_bar",
                title=f"{numeric_cols[0]} 排名",
                x_column=numeric_cols[0],
                y_column=category_cols[0],
                reason="数据量适中，适合排名展示",
            ))

        # 如果一条推荐都没有，默认表格
        if not recommendations:
            recommendations.append(ChartRecommendation(
                chart_type="table",
                title="数据预览",
                reason="数据特征不明确，建议先以表格查看",
                config={"columns": columns},
            ))

        return recommendations

    def _classify_columns(
        self, columns: List[str], column_types: Dict[str, str]
    ) -> tuple:
        """将列分类为时间/数值/类别"""
        time_cols = []
        numeric_cols = []
        category_cols = []

        for col in columns:
            col_lower = col.lower()
            col_type = column_types.get(col, "text").lower()

            # 时间列
            if any(kw in col_lower for kw in self.TIME_KEYWORDS):
                time_cols.append(col)
            # 数值列
            elif any(t in col_type for t in self.NUMERIC_TYPES):
                numeric_cols.append(col)
            else:
                category_cols.append(col)

        return time_cols, numeric_cols, category_cols


# 全局实例
chart_recommender = ChartRecommender()

"""
报告生成服务
使用 qwen 模型生成数据分析报告
"""
from typing import Dict, Any, Optional
from loguru import logger

from app.services.ai.ollama_client import ollama_client
from app.core.config import settings


REPORT_SYSTEM_PROMPT = """你是一位专业的数据分析师。请根据提供的数据统计信息生成一份简洁的分析报告。

报告结构要求：
1. 核心结论（2-3句话概括最重要的发现）
2. 关键指标（列出重要的统计数据）
3. 趋势解读（分析数据中的趋势和模式）
4. 建议（基于数据给出1-2条建议）

要求：
- 语言简洁专业
- 使用 Markdown 格式
- 结论要有数据支撑
- 只基于提供的数据分析，不编造数据"""


class ReportGenerator:
    """报告生成服务"""

    def __init__(self):
        self.model = settings.OLLAMA_CHAT_MODEL

    async def generate(
        self,
        data_summary: Dict[str, Any],
        title: str = "数据分析报告",
        question: Optional[str] = None,
    ) -> Dict[str, str]:
        """
        生成分析报告

        Args:
            data_summary: 数据摘要，包含:
                - columns: 列名列表
                - row_count: 行数
                - stats: 基本统计 {col: {min, max, mean, ...}}
                - sample: 样本数据
                - sql: 执行的 SQL
            title: 报告标题
            question: 用户的分析问题

        Returns:
            {"content": "报告全文 Markdown", "summary": "核心结论"}
        """
        # numpy / pandas 标量统一转 Python 原生类型，避免统计信息出现 np.int64(...)
        data_summary = self._to_native(data_summary)

        # 构建提示词
        prompt = self._build_prompt(data_summary, title, question)

        try:
            response = await ollama_client.chat(
                model=self.model,
                messages=[
                    {"role": "system", "content": REPORT_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.3,
                max_tokens=2048,
            )

            # 提取摘要（前200字）
            summary = self._extract_summary(response)

            return {"content": response, "summary": summary}

        except Exception as e:
            logger.error(f"报告生成失败: {e}")
            # 降级：生成基础报告
            return self._fallback_report(data_summary, title)

    @staticmethod
    def _to_native(value: Any) -> Any:
        """递归把 numpy / pandas 标量转换为 Python 原生类型

        否则统计信息会以 ``np.int64(10)`` 这类形式写进报告正文。
        """
        if isinstance(value, dict):
            return {
                ReportGenerator._to_native(k): ReportGenerator._to_native(v)
                for k, v in value.items()
            }
        if isinstance(value, (list, tuple, set)):
            return [ReportGenerator._to_native(v) for v in value]
        if isinstance(value, float):
            # NaN / inf 无法序列化为 JSON，统一转为 None
            if value != value or value in (float("inf"), float("-inf")):
                return None
            return value
        item = getattr(value, "item", None)
        if callable(item):
            try:
                return item()
            except (ValueError, AttributeError):
                return value
        return value

    def _build_prompt(
        self, data_summary: Dict[str, Any], title: str, question: Optional[str]
    ) -> str:
        """构建分析提示词"""
        parts = [f"## 分析任务\n报告标题：{title}"]

        if question:
            parts.append(f"用户问题：{question}")

        parts.append("\n## 数据概况")
        parts.append(f"- 总行数：{data_summary.get('row_count', '未知')}")
        parts.append(f"- 列数：{len(data_summary.get('columns', []))}")
        parts.append(f"- 列名：{', '.join(data_summary.get('columns', []))}")

        if data_summary.get("stats"):
            parts.append("\n## 统计信息")
            for col, stat in data_summary["stats"].items():
                parts.append(f"- {col}: {stat}")

        if data_summary.get("sample"):
            parts.append("\n## 样本数据（前5行）")
            for i, row in enumerate(data_summary["sample"][:5]):
                parts.append(f"  {i+1}. {row}")

        return "\n".join(parts)

    def _extract_summary(self, content: str) -> str:
        """提取核心结论"""
        # 试图找到"核心结论"部分
        lines = content.split("\n")
        summary_lines = []
        in_summary = False
        for line in lines:
            if "核心结论" in line or "结论" in line:
                in_summary = True
                continue
            if in_summary:
                if line.startswith("#") or line.startswith("##"):
                    break
                if line.strip():
                    summary_lines.append(line.strip())
                if len(summary_lines) >= 3:
                    break

        if summary_lines:
            return " ".join(summary_lines)
        # 回退：取前200字
        return content[:200].strip() + "..."

    def _fallback_report(
        self, data_summary: Dict[str, Any], title: str
    ) -> Dict[str, str]:
        """降级报告"""
        columns = data_summary.get("columns", [])
        row_count = data_summary.get("row_count", 0)

        content = f"""# {title}

## 核心结论
数据集包含 {row_count} 行、{len(columns)} 列。

## 关键指标
"""
        if data_summary.get("stats"):
            for col, stat in data_summary["stats"].items():
                content += f"- **{col}**: {stat}\n"

        content += f"""
## 数据概况
- 列名：{', '.join(columns)}
- 总记录数：{row_count}

> 注：AI 模型不可用，已生成基础统计报告。
"""
        return {"content": content, "summary": f"数据集包含 {row_count} 行、{len(columns)} 列"}


# 全局实例
report_generator = ReportGenerator()

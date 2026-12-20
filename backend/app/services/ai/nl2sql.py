"""
自然语言转 SQL 服务
使用 sqlcoder 模型，针对不同数据库方言生成 SQL
"""
import re
from typing import Optional, Dict, Any, List
from loguru import logger

from app.services.ai.ollama_client import ollama_client
from app.core.config import settings
from app.core.security import sanitize_identifier, validate_sql


# NL2SQL 提示词模板
NL2SQL_SYSTEM_PROMPT = """你是一个专业的 SQL 专家。根据用户的自然语言问题和数据库表结构，生成对应的 SQL 查询语句。

规则：
1. 只输出 SQL 语句，不要解释
2. 只生成 SELECT 查询
3. 使用提供的表名和列名，不要编造
4. 如果问题不清晰，生成最合理的查询
5. 适配 {db_type} 数据库方言
6. 不要使用 DELETE、UPDATE、INSERT、DROP 等写操作
7. 结果用 ```sql 和 ``` 包裹"""

NL2SQL_USER_PROMPT = """数据库表结构：
表名: {table_name}
列信息:
{columns_desc}

用户问题: {question}

请生成 SQL 查询语句："""


class NL2SQLService:
    """自然语言转 SQL 服务"""

    def __init__(self):
        self.model = settings.OLLAMA_NL2SQL_MODEL

    async def convert(
        self,
        question: str,
        table_name: str,
        column_info: List[Dict[str, Any]],
        db_type: str = "sqlite",
    ) -> Dict[str, str]:
        """
        自然语言转 SQL

        Args:
            question: 用户的自然语言问题
            table_name: 表名
            column_info: 列信息列表 [{"name": "col", "type": "VARCHAR", "comment": "..."}]
            db_type: 数据库类型

        Returns:
            {"sql": "...", "explanation": "..."}
        """
        # 表名清洗，避免回退 SQL 中拼接非法标识符
        table_name = sanitize_identifier(table_name) or "data"

        # 构建列描述
        columns_desc = "\n".join(
            f"  - {col['name']} ({col.get('type', 'TEXT')})"
            + (f" -- {col['comment']}" if col.get('comment') else "")
            for col in column_info
        )

        system_prompt = NL2SQL_SYSTEM_PROMPT.format(db_type=db_type)
        user_prompt = NL2SQL_USER_PROMPT.format(
            table_name=table_name,
            columns_desc=columns_desc,
            question=question,
        )

        try:
            response = await ollama_client.chat(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.05,
                max_tokens=1024,
            )

            # 提取 SQL
            sql = self._extract_sql(response)
            if not sql:
                sql = response.strip()

            # 安全校验
            try:
                sql = validate_sql(sql)
            except ValueError as e:
                logger.warning(f"SQL 安全校验失败: {e}")
                return {
                    "sql": f"SELECT * FROM {table_name} LIMIT 100",
                    "explanation": f"AI 生成的 SQL 未通过安全校验（{e}），已回退到默认查询。请尝试更具体的问题描述。",
                }

            explanation = self._extract_explanation(response)

            return {"sql": sql, "explanation": explanation}

        except Exception as e:
            logger.error(f"NL2SQL 转换失败: {e}")
            # 降级：生成简单查询
            fallback_sql = f"SELECT * FROM {table_name} LIMIT 100"
            return {"sql": fallback_sql, "explanation": f"AI 转换失败，已回退到默认查询: {e}"}

    def _extract_sql(self, response: str) -> Optional[str]:
        """从模型响应中提取 SQL"""
        # 尝试从 markdown 代码块提取
        patterns = [
            r"```sql\s*\n?(.*?)\n?\s*```",
            r"```\s*\n?(.*?)\n?\s*```",
        ]
        for pattern in patterns:
            match = re.search(pattern, response, re.DOTALL | re.IGNORECASE)
            if match:
                return match.group(1).strip()
        return None

    def _extract_explanation(self, response: str) -> str:
        """提取解释文字"""
        # 去掉 SQL 代码块，剩下的就是解释
        cleaned = re.sub(r"```.*?```", "", response, flags=re.DOTALL).strip()
        return cleaned if cleaned else "已根据问题生成查询"


# 全局实例
nl2sql_service = NL2SQLService()

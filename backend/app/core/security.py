"""
安全工具模块
SQL 注入防护、输入校验等
"""
import re
from typing import Optional


# 危险 SQL 关键字黑名单
SQL_INJECTION_PATTERNS = [
    r";\s*(DROP|DELETE|INSERT|UPDATE|ALTER|CREATE|TRUNCATE|EXEC|EXECUTE)",
    r"--",           # SQL 注释
    r"/\*.*\*/",     # 块注释
    r"UNION\s+ALL\s+SELECT",
    r"INTO\s+OUTFILE",
    r"INTO\s+DUMPFILE",
    r"LOAD_FILE\s*\(",
    r"BENCHMARK\s*\(",
    r"SLEEP\s*\(",
    r"WAITFOR\s+DELAY",
]

# 编译正则
_INJECTION_RE = re.compile(
    "|".join(SQL_INJECTION_PATTERNS),
    re.IGNORECASE | re.DOTALL,
)

# 字符串字面量（单引号/双引号），检测前先剥离，避免把字符串内容误判为注入
_STRING_LITERAL_RE = re.compile(r"'(?:[^']|'')*'|\"(?:[^\"]|\"\")*\"", re.DOTALL)

# 写操作关键字（用于 WITH ... CTE 语句的只读校验）
_WRITE_KEYWORD_RE = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|REPLACE|MERGE"
    r"|ATTACH|DETACH|PRAGMA|VACUUM|GRANT|REVOKE|EXEC|EXECUTE)\b",
    re.IGNORECASE,
)


def _strip_literals(sql: str) -> str:
    """把 SQL 中的字符串字面量替换为空串占位，便于只对语句结构做规则检测"""
    return _STRING_LITERAL_RE.sub("''", sql)


def detect_sql_injection(sql: str) -> Optional[str]:
    """
    检测 SQL 注入风险
    返回 None 表示安全，返回字符串表示风险描述
    """
    cleaned = sql.strip()
    if not cleaned:
        return "SQL 语句为空"

    match = _INJECTION_RE.search(_strip_literals(cleaned))
    if match:
        return f"检测到潜在 SQL 注入风险: '{match.group()}'"

    return None


def sanitize_identifier(name: str) -> str:
    """
    清理 SQL 标识符（表名/列名）
    只保留字母、数字、下划线、点
    """
    return re.sub(r"[^\w.]", "", name)


def validate_sql(sql: str) -> str:
    """
    验证并清理 SQL 语句
    仅允许 SELECT 语句
    """
    cleaned = sql.strip().rstrip(";").strip()
    if not cleaned:
        raise ValueError("SQL 语句为空")

    # 仅允许单条语句：剥离字面量后若出现分号，说明存在多语句拼接
    structure = _strip_literals(cleaned)
    if ";" in structure:
        raise ValueError("仅允许单条 SQL 语句")

    # 只允许 SELECT（以及 WITH 开头的 CTE）
    upper = structure.upper().lstrip()
    is_cte = upper.startswith("WITH")
    if not (upper.startswith("SELECT") or is_cte):
        raise ValueError("仅允许 SELECT 查询语句")

    # WITH ... CTE 在部分数据库上可携带写操作（如 WITH x AS (...) DELETE FROM ...），
    # 因此对 CTE 语句额外校验是否出现写操作关键字，确保整体只读
    if is_cte:
        write_match = _WRITE_KEYWORD_RE.search(structure)
        if write_match:
            raise ValueError(
                f"仅允许只读查询，检测到写操作关键字: '{write_match.group()}'"
            )

    # 检测注入
    risk = detect_sql_injection(cleaned)
    if risk:
        raise ValueError(risk)

    return cleaned


from cryptography.fernet import Fernet
from app.core.config import settings


def _get_fernet() -> Fernet:
    """获取 Fernet 加密实例"""
    key = settings.ENCRYPTION_KEY
    # 确保 key 是 32 url-safe base64-encoded bytes
    if len(key) < 32:
        key = key.ljust(32, "=")
    else:
        key = key[:32]
    # Fernet 需要 base64 编码的 32 字节 key
    import base64
    fernet_key = base64.urlsafe_b64encode(key.encode("utf-8").ljust(32, b"\0"))
    return Fernet(fernet_key)


def encrypt_password(plain: str) -> str:
    """加密密码"""
    if not plain:
        return plain
    f = _get_fernet()
    return f.encrypt(plain.encode("utf-8")).decode("utf-8")


def decrypt_password(encrypted: str) -> str:
    """解密密码

    兼容历史明文/换 key 的旧数据：解密失败时原样返回，避免外部数据库连接整体不可用。
    """
    if not encrypted:
        return encrypted
    try:
        f = _get_fernet()
        return f.decrypt(encrypted.encode("utf-8")).decode("utf-8")
    except Exception:
        # 非本 key 加密的内容（历史明文记录）直接按原值使用
        return encrypted

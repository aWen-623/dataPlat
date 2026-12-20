"""
Ollama 单例客户端
本地 AI 模型调用，支持 chat 和 generate 两种模式
"""
import asyncio
from typing import Optional, Dict, Any, AsyncGenerator
import httpx
from loguru import logger

from app.core.config import settings


class OllamaClient:
    """
    Ollama 客户端单例
    - 自动检测服务状态
    - 重试机制与超时处理
    - 支持 chat / generate / pull
    """

    _instance: Optional["OllamaClient"] = None
    _initialized: bool = False

    def __new__(cls) -> "OllamaClient":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        if OllamaClient._initialized:
            return
        self.base_url = settings.OLLAMA_BASE_URL.rstrip("/")
        self.timeout = settings.OLLAMA_TIMEOUT
        self._client: Optional[httpx.AsyncClient] = None
        OllamaClient._initialized = True

    async def _get_client(self) -> httpx.AsyncClient:
        """获取或创建 HTTP 客户端"""
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                base_url=self.base_url,
                timeout=httpx.Timeout(self.timeout, connect=10.0),
            )
        return self._client

    async def check_health(self) -> Dict[str, Any]:
        """
        检测 Ollama 服务状态
        返回 {"status": "ok"/"error", "models": [...]}
        """
        try:
            client = await self._get_client()
            resp = await client.get("/api/tags")
            if resp.status_code == 200:
                data = resp.json()
                models = [m["name"] for m in data.get("models", [])]
                return {"status": "ok", "models": models}
            return {"status": "error", "models": [], "detail": f"HTTP {resp.status_code}"}
        except Exception as e:
            logger.warning(f"Ollama 服务不可用: {e}")
            return {"status": "error", "models": [], "detail": str(e)}

    async def chat(
        self,
        model: str,
        messages: list[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 2048,
        retry: int = 2,
    ) -> str:
        """
        Chat 模式调用
        messages: [{"role": "system"/"user"/"assistant", "content": "..."}]
        """
        payload = {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens,
            },
        }
        return await self._request_with_retry("/api/chat", payload, retry)

    async def generate(
        self,
        model: str,
        prompt: str,
        system: Optional[str] = None,
        temperature: float = 0.1,
        max_tokens: int = 2048,
        retry: int = 2,
    ) -> str:
        """
        Generate 模式调用
        """
        payload: Dict[str, Any] = {
            "model": model,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens,
            },
        }
        if system:
            payload["system"] = system
        return await self._request_with_retry("/api/generate", payload, retry)

    async def pull_model(self, model: str) -> AsyncGenerator[Dict[str, Any], None]:
        """
        拉取模型（流式返回进度）
        """
        client = await self._get_client()
        async with client.stream(
            "POST", "/api/pull", json={"name": model, "stream": True}
        ) as resp:
            async for line in resp.aiter_lines():
                if line.strip():
                    import json
                    try:
                        yield json.loads(line)
                    except json.JSONDecodeError:
                        pass

    async def _request_with_retry(
        self, endpoint: str, payload: dict, retry: int
    ) -> str:
        """带重试的请求"""
        last_error = None
        for attempt in range(retry + 1):
            try:
                client = await self._get_client()
                resp = await client.post(endpoint, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    # chat 和 generate 返回结构不同
                    if "message" in data:
                        return data["message"].get("content", "")
                    return data.get("response", "")
                else:
                    last_error = f"HTTP {resp.status_code}: {resp.text}"
                    logger.warning(f"Ollama 请求失败 (尝试 {attempt+1}): {last_error}")
            except httpx.TimeoutException:
                last_error = "请求超时"
                logger.warning(f"Ollama 请求超时 (尝试 {attempt+1}/{retry+1})")
            except Exception as e:
                last_error = str(e)
                logger.warning(f"Ollama 请求异常 (尝试 {attempt+1}): {e}")

            if attempt < retry:
                await asyncio.sleep(2 ** attempt)  # 指数退避

        raise RuntimeError(f"Ollama 请求失败，已重试 {retry} 次: {last_error}")

    async def close(self):
        """关闭客户端"""
        if self._client and not self._client.is_closed:
            await self._client.aclose()


# 全局单例
ollama_client = OllamaClient()

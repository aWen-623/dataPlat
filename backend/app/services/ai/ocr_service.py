"""
OCR 服务
基于 PaddleOCR 的文字识别和表格解析
"""
import os
from typing import Dict, Any, List
from loguru import logger

# 延迟导入 PaddleOCR（启动时不需要）
_ocr_instance = None


def _get_ocr():
    """延迟加载 PaddleOCR（首次调用时初始化）"""
    global _ocr_instance
    if _ocr_instance is None:
        try:
            from paddleocr import PaddleOCR
            _ocr_instance = PaddleOCR(
                use_angle_cls=True,
                lang="ch",
                show_log=False,
                use_gpu=False,
            )
            logger.info("PaddleOCR 初始化完成")
        except ImportError:
            raise RuntimeError("PaddleOCR 未安装，请执行: pip install paddleocr paddlepaddle")
        except Exception as e:
            raise RuntimeError(f"PaddleOCR 初始化失败: {e}")
    return _ocr_instance


class OCRService:
    """OCR 识别服务"""

    async def recognize(self, file_path: str) -> Dict[str, Any]:
        """
        识别图片中的文字和表格

        Args:
            file_path: 图片文件路径

        Returns:
            {"text": "识别文字", "tables": [...], "confidence": 0.95}
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"文件不存在: {file_path}")

        ocr = _get_ocr()

        try:
            result = ocr.ocr(file_path, cls=True)
        except Exception as e:
            logger.error(f"OCR 识别失败: {e}")
            return {"text": "", "tables": [], "confidence": 0.0}

        # 解析结果
        all_text = []
        total_confidence = 0.0
        line_count = 0

        if result and result[0]:
            for line in result[0]:
                bbox, (text, confidence) = line
                all_text.append(text)
                total_confidence += confidence
                line_count += 1

        avg_confidence = total_confidence / line_count if line_count > 0 else 0.0

        # 尝试表格解析
        tables = self._parse_table_structure(result)

        return {
            "text": "\n".join(all_text),
            "tables": tables,
            "confidence": round(avg_confidence, 4),
        }

    def _parse_table_structure(self, ocr_result) -> List[Dict[str, Any]]:
        """
        尝试从 OCR 结果解析表格结构
        简单实现：检测行列对齐
        """
        tables = []

        if not ocr_result or not ocr_result[0]:
            return tables

        lines = ocr_result[0]
        if len(lines) < 2:
            return tables

        # 按 Y 坐标分组（同一行）
        rows = []
        current_row = []
        last_y = None
        y_threshold = 15  # 像素阈值

        # 按 Y 坐标排序
        sorted_lines = sorted(lines, key=lambda l: l[0][0][1])

        for line in sorted_lines:
            bbox, (text, conf) = line
            y_center = (bbox[0][1] + bbox[2][1]) / 2

            if last_y is None or abs(y_center - last_y) < y_threshold:
                current_row.append({"text": text, "x": bbox[0][0], "confidence": conf})
            else:
                if current_row:
                    rows.append(sorted(current_row, key=lambda c: c["x"]))
                current_row = [{"text": text, "x": bbox[0][0], "confidence": conf}]
            last_y = y_center

        if current_row:
            rows.append(sorted(current_row, key=lambda c: c["x"]))

        # 如果有多行且列数一致，认为是表格
        if len(rows) >= 2:
            col_counts = [len(r) for r in rows]
            if len(set(col_counts)) == 1 and col_counts[0] >= 2:
                header = [c["text"] for c in rows[0]]
                data = []
                for row in rows[1:]:
                    data.append([c["text"] for c in row])
                tables.append({
                    "headers": header,
                    "data": data,
                    "row_count": len(data),
                    "col_count": len(header),
                })

        return tables


# 全局实例
ocr_service = OCRService()

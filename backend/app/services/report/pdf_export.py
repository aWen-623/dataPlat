"""
PDF 报告导出服务
使用 reportlab 生成 PDF
"""
import os
import datetime
from typing import Optional
from loguru import logger

from app.core.config import settings


class PDFExporter:
    """PDF 导出器"""

    def export(
        self,
        content: str,
        title: str = "数据分析报告",
        output_dir: Optional[str] = None,
    ) -> str:
        """
        将 Markdown 内容导出为 PDF

        Args:
            content: Markdown 报告内容
            title: 报告标题
            output_dir: 输出目录

        Returns:
            PDF 文件路径
        """
        if output_dir is None:
            output_dir = settings.UPLOAD_DIR

        os.makedirs(output_dir, exist_ok=True)

        # 文件名
        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"report_{timestamp}.pdf"
        filepath = os.path.join(output_dir, filename)

        try:
            return self._generate_pdf(content, title, filepath)
        except Exception as e:
            logger.error(f"PDF 导出失败: {e}")
            # 降级：导出 Markdown
            return self._export_markdown(content, title, output_dir)

    def _generate_pdf(self, content: str, title: str, filepath: str) -> str:
        """使用 reportlab 生成 PDF"""
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
        from reportlab.lib.units import cm
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont

        # 尝试注册中文字体
        font_name = "Helvetica"
        for font_path in [
            "C:/Windows/Fonts/msyh.ttc",      # 微软雅黑
            "C:/Windows/Fonts/simsun.ttc",     # 宋体
            "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",  # Linux
        ]:
            if os.path.exists(font_path):
                try:
                    pdfmetrics.registerFont(TTFont("ChineseFont", font_path))
                    font_name = "ChineseFont"
                    break
                except Exception:
                    continue

        doc = SimpleDocTemplate(
            filepath, pagesize=A4,
            topMargin=2*cm, bottomMargin=2*cm,
            leftMargin=2*cm, rightMargin=2*cm,
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "ChineseTitle", parent=styles["Title"],
            fontName=font_name, fontSize=18, spaceAfter=20,
        )
        body_style = ParagraphStyle(
            "ChineseBody", parent=styles["Normal"],
            fontName=font_name, fontSize=11, leading=18,
            spaceAfter=8,
        )

        elements = []
        elements.append(Paragraph(title, title_style))
        elements.append(Spacer(1, 12))

        # 解析 Markdown 行
        for line in content.split("\n"):
            line = line.strip()
            if not line:
                elements.append(Spacer(1, 6))
                continue
            if line.startswith("# "):
                elements.append(Paragraph(line[2:], title_style))
            elif line.startswith("## "):
                h2_style = ParagraphStyle(
                    "H2", parent=body_style, fontSize=14, spaceBefore=12, spaceAfter=6,
                )
                elements.append(Paragraph(line[3:], h2_style))
            elif line.startswith("### "):
                h3_style = ParagraphStyle(
                    "H3", parent=body_style, fontSize=12, spaceBefore=8, spaceAfter=4,
                )
                elements.append(Paragraph(line[4:], h3_style))
            elif line.startswith("- "):
                elements.append(Paragraph(f"  • {line[2:]}", body_style))
            else:
                # 清理 Markdown 标记
                clean_line = line.replace("**", "").replace("*", "")
                elements.append(Paragraph(clean_line, body_style))

        doc.build(elements)
        logger.info(f"PDF 导出成功: {filepath}")
        return filepath

    def _export_markdown(self, content: str, title: str, output_dir: str) -> str:
        """降级导出 Markdown 文件"""
        import datetime
        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"report_{timestamp}.md"
        filepath = os.path.join(output_dir, filename)

        with open(filepath, "w", encoding="utf-8") as f:
            body = content.lstrip()
            # 正文通常已包含 "# 标题"，避免降级导出时标题重复
            if body.startswith(f"# {title}"):
                f.write(body)
            else:
                f.write(f"# {title}\n\n")
                f.write(body)
            if not body.endswith("\n"):
                f.write("\n")

        logger.info(f"Markdown 导出成功（PDF 降级）: {filepath}")
        return filepath


# 全局实例
pdf_exporter = PDFExporter()

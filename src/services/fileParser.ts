import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth/mammoth.browser';

// 打包本地离线 Worker，不依赖外部 CDN
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfTextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

export async function parsePdfFile(
  file: File,
  onProgress?: (message: string) => void
): Promise<string> {
  onProgress?.('正在读取 PDF 文件...');
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    onProgress?.(`正在解析 PDF 第 ${pageNum} / ${pdf.numPages} 页...`);
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const rawItem of content.items) {
      const item = rawItem as PdfTextItemLike;
      const str = item.str ?? '';
      const currentY = Array.isArray(item.transform) ? item.transform[5] : null;

      if (lastY !== null && currentY !== null && Math.abs(currentY - lastY) > 4) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = str;
      } else {
        if (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
          currentLine += ' ';
        }
        currentLine += str;
      }

      if (item.hasEOL) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = '';
        lastY = null;
      } else if (currentY !== null) {
        lastY = currentY;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    pageTexts.push(lines.join('\n'));
  }

  const combined = pageTexts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  const nonSpaceChars = combined.replace(/\s+/g, '').length;
  if (nonSpaceChars < 40) {
    throw new Error(
      '检测到疑似扫描图片版 PDF（未提取到有效文字），请使用文字版 PDF 或复制文本导入。'
    );
  }
  return combined;
}

export async function parseDocxFile(
  file: File,
  onProgress?: (message: string) => void
): Promise<string> {
  onProgress?.('正在提取 Word (.docx) 文档内容...');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  const text = result.value.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text.replace(/\s+/g, '').length < 20) {
    throw new Error('未能从该 .docx 文档中提取到有效正文内容。');
  }
  return text;
}

export async function parseLocalExamFile(
  file: File,
  onProgress?: (message: string) => void
): Promise<string> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) {
    return parsePdfFile(file, onProgress);
  }
  if (lower.endsWith('.docx')) {
    return parseDocxFile(file, onProgress);
  }
  if (lower.endsWith('.doc')) {
    throw new Error('暂不支持旧版二进制 .doc 格式，请在 WPS/Word 中另存为 .docx 或复制文本导入。');
  }
  if (lower.endsWith('.md') || lower.endsWith('.txt')) {
    onProgress?.('正在读取文本文件...');
    const text = (await file.text()).trim();
    if (!text) throw new Error('文件内容为空。');
    return text;
  }
  throw new Error('仅支持 .pdf、.docx、.md 或 .txt 格式文件。');
}

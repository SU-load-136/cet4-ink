import { normalizeExamRawText } from './paperStructurer';

interface PdfTextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
  width?: number;
  height?: number;
}

interface PositionedTextToken {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const NOISE_HEADER_FOOTER_RE =
  /^(?:[-—–\s]*\d{1,3}\s*(?:\/\s*\d{1,3})?[-—–\s]*|第\s*\d+\s*页(?:\s*共\s*\d+\s*页)?|page\s+\d+(?:\s+of\s+\d+)?)$/i;

const STRUCTURAL_LINE_START_RE =
  /^(?:#{1,4}\s+|Part\s+[IVX\d]+|Section\s+[A-C]\b|Passage\s+(?:One|Two|Three|Four|[1-4])\b|Text\s+[1-4]\b|Questions?\s+\d+|Directions?:|\[[A-O]\]|【\d{1,2}】|\[\d{1,2}\]|\d{1,2}\s*[.)、）]|[A-O]\s*[.)、）]|\([A-O]\))/i;

const LEADING_PUNCT_RE = /^[,.;:!?%)\]]/;
const TRAILING_JOIN_RE = /[-/(\[]$/;
const TERMINAL_PUNCT_RE = /[.?!:"”’」】]$/;
const HYPHEN_END_RE = /-\s*$/;
const LOWER_START_RE = /^[a-z]/;
const MULTI_SPACE_RE = /\s+/g;

function tokensToParagraphText(tokens: PositionedTextToken[]): string {
  if (tokens.length === 0) return '';

  // 按 Y 降序（从上到下）、X 升序（从左到右）排列
  tokens.sort((a, b) => {
    const dy = b.y - a.y;
    return dy > 3.5 || dy < -3.5 ? dy : a.x - b.x;
  });

  const visualLines: { y: number; h: number; text: string; minX: number }[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const clean = tok.str.includes('  ') || tok.str.includes('\t') ? tok.str.replace(MULTI_SPACE_RE, ' ') : tok.str;
    const trimmed = clean.trim();
    if (!trimmed) continue;

    const lastLine = visualLines[visualLines.length - 1];
    const lineTol = Math.max(4, (lastLine?.h || tok.h || 10) * 0.45);
    if (lastLine && Math.abs(tok.y - lastLine.y) <= lineTol) {
      const cleanStart = clean.trimStart();
      const needsSpace =
        lastLine.text.length > 0 &&
        !lastLine.text.endsWith(' ') &&
        !clean.startsWith(' ') &&
        !LEADING_PUNCT_RE.test(cleanStart) &&
        !TRAILING_JOIN_RE.test(lastLine.text);
      lastLine.text += needsSpace ? ` ${cleanStart}` : cleanStart;
    } else {
      visualLines.push({
        y: tok.y,
        h: tok.h || 11,
        text: clean.trimStart(),
        minX: tok.x,
      });
    }
  }

  if (visualLines.length === 0) return '';

  const gaps: number[] = [];
  let typicalMinX = visualLines[0].minX;
  for (let i = 0; i < visualLines.length; i++) {
    if (visualLines[i].minX < typicalMinX) typicalMinX = visualLines[i].minX;
    if (i > 0) {
      const gap = visualLines[i - 1].y - visualLines[i].y;
      if (gap > 4 && gap < 40) gaps.push(gap);
    }
  }
  gaps.sort((a, b) => a - b);
  const typicalLineStep = gaps.length > 0 ? gaps[Math.floor(gaps.length * 0.45)] : 15;
  const largeGapThreshold = typicalLineStep * 1.42;

  const out: string[] = [];
  let buffer = '';

  const flushBuffer = () => {
    const trimmed = buffer.trim();
    if (trimmed && !NOISE_HEADER_FOOTER_RE.test(trimmed)) {
      out.push(trimmed);
    }
    buffer = '';
  };

  for (let i = 0; i < visualLines.length; i++) {
    const line = visualLines[i];
    const lineText = line.text.trim();
    if (!lineText || NOISE_HEADER_FOOTER_RE.test(lineText)) continue;

    if (!buffer) {
      buffer = lineText;
      continue;
    }

    const prev = visualLines[i - 1];
    const verticalGap = prev.y - line.y;
    if (
      verticalGap > largeGapThreshold ||
      STRUCTURAL_LINE_START_RE.test(lineText) ||
      (line.minX - typicalMinX > 14 && TERMINAL_PUNCT_RE.test(buffer))
    ) {
      flushBuffer();
      buffer = lineText;
    } else if (HYPHEN_END_RE.test(buffer) && LOWER_START_RE.test(lineText)) {
      buffer = buffer.replace(HYPHEN_END_RE, '') + lineText;
    } else {
      buffer += buffer.endsWith(' ') ? lineText : ` ${lineText}`;
    }
  }
  flushBuffer();

  return out.join('\n\n');
}

function extractPageTextSmart(items: PdfTextItemLike[], pageWidth: number): string {
  const tokens: PositionedTextToken[] = [];
  for (let i = 0; i < items.length; i++) {
    const raw = items[i];
    const str = raw.str;
    if (!str || !str.trim() || !Array.isArray(raw.transform)) continue;
    tokens.push({
      str,
      x: raw.transform[4] ?? 0,
      y: raw.transform[5] ?? 0,
      w: raw.width ?? 0,
      h: raw.height || Math.abs(raw.transform[3] ?? 11),
    });
  }
  if (tokens.length === 0) return '';

  // 双栏排版快速判定与分栏重排
  if (pageWidth > 350 && tokens.length >= 24) {
    const midX = pageWidth * 0.5;
    const leftTokens: PositionedTextToken[] = [];
    const rightTokens: PositionedTextToken[] = [];
    let crossingMidCount = 0;
    const maxAllowedCross = Math.max(3, tokens.length * 0.03);

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const endX = tok.x + tok.w;
      if (tok.x < midX - 18 && endX > midX + 18 && tok.str.trim().length > 3) {
        crossingMidCount++;
        if (crossingMidCount > maxAllowedCross) break;
      } else if (tok.x + tok.w * 0.5 < midX) {
        leftTokens.push(tok);
      } else {
        rightTokens.push(tok);
      }
    }

    if (
      crossingMidCount <= maxAllowedCross &&
      leftTokens.length >= 12 &&
      rightTokens.length >= 12
    ) {
      const leftText = tokensToParagraphText(leftTokens);
      const rightText = tokensToParagraphText(rightTokens);
      return leftText && rightText ? `${leftText}\n\n${rightText}` : leftText || rightText;
    }
  }

  return tokensToParagraphText(tokens);
}

let pdfWorkerConfigured = false;
async function loadPdfJs() {
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  if (!pdfWorkerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    pdfWorkerConfigured = true;
  }
  return pdfjsLib;
}

export async function parsePdfFile(
  file: File,
  onProgress?: (message: string) => void
): Promise<string> {
  onProgress?.('正在按需加载离线 PDF 引擎并读取文件...');
  const [pdfjsLib, arrayBuffer] = await Promise.all([loadPdfJs(), file.arrayBuffer()]);
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  const pageTexts = new Array<string>(totalPages);
  const CONCURRENCY = 4;
  let lastFrameYield = performance.now();

  // 按批 4 页并发提取文本，显著降低逐页 IPC/Worker 往返开销
  for (let start = 1; start <= totalPages; start += CONCURRENCY) {
    const end = Math.min(totalPages, start + CONCURRENCY - 1);
    onProgress?.(`正在并发提取 PDF 第 ${start}–${end} / ${totalPages} 页...`);

    const batchPromises: Promise<void>[] = [];
    for (let pageNum = start; pageNum <= end; pageNum++) {
      batchPromises.push(
        (async () => {
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1 });
          const content = await page.getTextContent();
          pageTexts[pageNum - 1] = extractPageTextSmart(
            content.items as PdfTextItemLike[],
            viewport.width
          );
          page.cleanup();
        })()
      );
    }
    await Promise.all(batchPromises);

    if (performance.now() - lastFrameYield > 16) {
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      lastFrameYield = performance.now();
    }
  }

  const combined = normalizeExamRawText(pageTexts.filter(Boolean).join('\n\n'));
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
  const [{ default: mammoth }, arrayBuffer] = await Promise.all([
    import('mammoth/mammoth.browser'),
    file.arrayBuffer(),
  ]);
  const result = await mammoth.extractRawText({ arrayBuffer });
  const text = normalizeExamRawText(result.value);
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
    const text = normalizeExamRawText(await file.text());
    if (!text) throw new Error('文件内容为空。');
    return text;
  }
  throw new Error('仅支持 .pdf、.docx、.md 或 .txt 格式文件。');
}

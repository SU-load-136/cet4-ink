import type {
  ExamPaper,
  ExamParagraph,
  ExamQuestion,
  PaperSection,
  PaperType,
  WordBankItem,
} from '../types';

export type DraftSectionKind = 'reading' | 'banked_cloze' | 'matching' | 'other';

export interface DocumentSectionDraft {
  id: string;
  title: string;
  kind: DraftSectionKind;
  rawText: string;
  paragraphs: string[];
  questions: ExamQuestion[];
  wordBank?: WordBankItem[];
  questionRangeLabel: string;
  defaultSelected: boolean;
  skipReason?: string;
}

interface RawChunk {
  title: string;
  partContext: 'writing' | 'listening' | 'reading' | 'translation' | 'answer' | 'unknown';
  lines: string[];
}

export interface ParagraphMatchEntry {
  para: ExamParagraph;
  lowerText: string;
  tokens: Set<string>;
  sentences: string[];
  sentenceLower: string[];
  sentenceTokens: Set<string>[];
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'as', 'is', 'are',
  'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
  'can', 'could', 'should', 'may', 'might', 'must', 'that', 'this', 'these', 'those', 'it', 'its',
  'they', 'them', 'their', 'he', 'she', 'we', 'you', 'or', 'and', 'but', 'if', 'not', 'no', 'so',
  'than', 'then', 'about', 'into', 'over', 'after', 'before', 'what', 'which', 'who', 'why', 'how',
  'when', 'where', 'according', 'author', 'passage', 'paragraph', 'following', 'best', 'most',
  'people', 'more', 'some', 'many', 'such', 'one', 'two', 'first', 'last', 'say', 'says', 'think',
  'believe', 'suggest', 'imply', 'mean', 'stated', 'mentioned',
]);

// 预编译全部热路径正则，消除循环内重复编译开销
const RE_NEEDS_NORM = /[\r\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A\u3000（）]|\n{3,}/;
const RE_FULLWIDTH_ALNUM = /[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/g;
const RE_HTML_U_BLANK = /<u>(?:\s|&emsp;|&nbsp;|_)*(\d{1,2})(?:\s|&emsp;|&nbsp;|_)*<\/u>/gi;
const RE_HTML_U = /<u>([\s\S]*?)<\/u>/gi;
const RE_ENTITY_SPACE = /&emsp;|&nbsp;/gi;
const RE_UNDER_BLANK = /_{2,}\s*(\d{1,2})\s*_{2,}/g;
const RE_CJK_BLANK = /【\s*(\d{1,2})\s*】/g;
const RE_BOLD_MD = /\*\*(.*?)\*\*/g;
const RE_ITALIC_MD = /(^|\s)_([^_\n]+?)_(\s|[.,;:!?)]|$)/g;
const RE_MULTI_SPACE = /\s{2,}/g;

const RE_DIRECTIONS_LINE =
  /^(?:Directions?\s*[:：]|In this section,\s+(?:there is a passage|you will hear|you are going to read)|There are \d+ passages in this section|For this part,\s+you are allowed)/i;
const RE_META_LINE_Q = /^Questions?\s+\d+\s+(?:to|and|-|–)\s+\d+\s+are based on/i;
const RE_META_LINE_OTHER = /^(?:Answer Sheet \d+|You should spend|Please mark the corresponding letter)/i;
const RE_DECLARED_Q_RANGE = /Questions?\s+(\d{1,2})\s+(?:to|and|-|–)\s+(\d{1,2})/i;

const RE_ANSWER_ZONE_HEAD = /^(?:#+\s*)?(?:参考答案|答案与解析|答案速查|真题答案|Answer Key|Keys?)(?:\s*[:：]|$)/i;
const RE_INLINE_EXPLICIT_ANS = /^(\d{1,2})\s*[.)、:]?\s*【?\s*(?:参考)?答案\s*】?\s*[:：]?\s*([A-O])\b(.*)$/i;
const RE_RANGE_ANS = /^(\d{1,2})\s*[-–~～至]\s*(\d{1,2})\s*[:：.)]?\s*([A-O](?:\s*[A-O]){1,14})$/i;
const RE_MULTI_ANS_PAIR = /\b(\d{1,2})\s*[.)、:]\s*([A-O])\b/gi;
const RE_SINGLE_ANS = /^(\d{1,2})\s*[.)、:]\s*([A-O])(?:\s+(.*))?$/i;

const RE_TABLE_SEP = /^\|[\s\-:|]+\|$/;
const RE_EMPTY_OR_SEP_BLOCK = /^(?:\|[\s\-:|]+\||[-—_*]{3,})$/;
const RE_WORD_BANK_CELL =
  /(?:^|\|\s*|\s{2,}|\t)(?:\(?([A-O])[).、:]|\(([A-O])\))\s*([a-z][a-z'-]{1,24})(?:\s+\(?((?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art)\.?)\)?)?(?=\s*(?:\||$|[A-O][).、:]|\([A-O]\)))/gi;
const RE_INLINE_OPTS = /(?:^|\s)([A-D])\s*[).、]\s+/g;
const RE_OPT_START = /^(?:\(([A-D])\)|([A-D])\s*[).、])\s*(.+)$/;
const RE_OPT_PREFIX_CHECK = /^([A-D])\s*[).、]/i;
const RE_Q_START = /^(?:Q\s*)?(\d{1,2})\s*[.)、）]\s*(.*)$/;
const RE_FUTURE_Q = /(?:^|\n)\s*\d{1,2}\s*[.)、]\s+\S+/;
const RE_IMPLICIT_NOT_PROSE =
  /^(?:\(?[A-O]\)|[A-O]\s*[).、]|\d{1,2}\s*[.)、]|Directions?:|Questions?\s+\d+|参考答案|答案|解析|【)/i;

const RE_WORD_TOKENS = /[a-z]{3,}/g;
const RE_SENT_SPLIT = /[^.!?]+(?:[.!?]+["'”’)]*)?|[^.!?]+$/g;
const RE_STEM_SUFFIX = /(?:ingly|edly|ation|ment|ness|ical|ial|ing|ed|es|ly|al|s)$/;
const RE_EXPLICIT_PARA =
  /(?:in\s+(?:the\s+)?(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|sixth|6th|seventh|7th|last|final)\s+paragraph|paragraph\s*(\d{1,2})\b|para\.?\s*(\d{1,2})\b)/i;
const RE_QUOTED_PHRASE = /["“']([^"”']{3,45})["”']/g;
const RE_NUMBERS = /\b\d{2,4}\b/g;
const RE_BLANK_NUMS = /\[(\d{1,2})\]/g;
const RE_LISTENING_CUE = /listening|news report|long conversation|have just heard|recording/i;
const RE_NON_READING_TITLE = /\b(writing|translation|参考答案|答案与解析)\b/i;
const RE_PART_HEAD = /^Part\s+[IVX\d]+\b/i;
const RE_SECTION_HEAD = /^Section\s+([ABC])\b(.*)$/i;
const RE_PASSAGE_HEAD = /^(?:Passage\s+(?:One|Two|Three|Four|[1-4])|Text\s+[1-4]|短文\s*[1-4一二三四])\b(.*)$/i;
const RE_MD_HEAD = /^(#{1,6})\s+(.+)$/;
const RE_MATCHING_PARA_LBL = /^([A-O])\s*[).、]/i;
const RE_BANKED_TITLE_CUE = /section\s*a|banked\s*cloze|选词填空/i;
const RE_MATCHING_TITLE_CUE = /section\s*b|matching|长篇阅读|信息匹配/i;
const RE_EXT_CLEAN = /\.(pdf|docx|md|txt)$/i;

const ORDINAL_MAP: Record<string, number> = {
  first: 0,
  '1st': 0,
  second: 1,
  '2nd': 1,
  third: 2,
  '3rd': 2,
  fourth: 3,
  '4th': 3,
  fifth: 4,
  '5th': 4,
  sixth: 5,
  '6th': 5,
  seventh: 6,
  '7th': 6,
};

// 词干提取小型 LRU 缓存（避免 4,000+ 次重复后缀正则替代）
const STEM_CACHE = new Map<string, string>();
function fastStemWord(w: string): string {
  const cached = STEM_CACHE.get(w);
  if (cached !== undefined) return cached;
  let stemmed = w;
  if (w.endsWith('ies') && w.length > 4) {
    stemmed = `${w.slice(0, -3)}y`;
  } else {
    stemmed = w.replace(RE_STEM_SUFFIX, '');
  }
  if (STEM_CACHE.size > 4000) STEM_CACHE.clear();
  STEM_CACHE.set(w, stemmed);
  return stemmed;
}

/**
 * 规范化全角字母数字与空白，已整洁文本快速短路零拷贝返回
 */
export function normalizeExamRawText(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (!RE_NEEDS_NORM.test(trimmed)) return trimmed;

  return trimmed
    .replace(/\r\n?/g, '\n')
    .replace(RE_FULLWIDTH_ALNUM, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanInlineMarkdownAndHtml(raw: string): string {
  // 热路径快速短路：90% 普通英文/中文行不含 HTML 标签或 Markdown 修饰符
  if (
    raw.indexOf('<') === -1 &&
    raw.indexOf('&') === -1 &&
    raw.indexOf('_') === -1 &&
    raw.indexOf('*') === -1 &&
    raw.indexOf('【') === -1 &&
    raw.indexOf('  ') === -1
  ) {
    return raw.trim();
  }

  return raw
    .replace(RE_HTML_U_BLANK, ' [$1] ')
    .replace(RE_HTML_U, '$1')
    .replace(RE_ENTITY_SPACE, ' ')
    .replace(RE_UNDER_BLANK, ' [$1] ')
    .replace(RE_CJK_BLANK, ' [$1] ')
    .replace(RE_BOLD_MD, '$1')
    .replace(RE_ITALIC_MD, '$1$2$3')
    .replace(RE_MULTI_SPACE, ' ')
    .trim();
}

function stripDecorators(line: string): string {
  if (line.indexOf('*') === -1 && line.indexOf('_') === -1) return line.trim();
  return line.replace(/\*\*/g, '').replace(/_/g, '').trim();
}

function isDirectionsLine(line: string): boolean {
  const clean = stripDecorators(line);
  return RE_DIRECTIONS_LINE.test(clean);
}

function isPartOrSectionMetaLine(line: string): boolean {
  let clean = stripDecorators(line);
  if (clean.startsWith('#')) clean = clean.replace(/^#+\s*/, '');
  return RE_META_LINE_Q.test(clean) || RE_META_LINE_OTHER.test(clean);
}

function detectQuestionRangeText(lines: string[]): [number, number] | null {
  const limit = Math.min(6, lines.length);
  for (let i = 0; i < limit; i++) {
    const m = lines[i].match(RE_DECLARED_Q_RANGE);
    if (m) return [Number(m[1]), Number(m[2])];
  }
  return null;
}

function extractGlobalAnswerMapFromLines(
  lines: string[]
): Map<number, { answer: string; explanation?: string }> {
  const map = new Map<number, { answer: string; explanation?: string }>();
  let inAnswerZone = false;
  let lastQuestionNum: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw) continue;
    const line = raw.indexOf('*') !== -1 ? raw.replace(/\*\*/g, '').trim() : raw.trim();
    if (!line) continue;

    if (RE_ANSWER_ZONE_HEAD.test(line)) {
      inAnswerZone = true;
      lastQuestionNum = null;
      continue;
    }

    // 显式【答案】标记（先做低开销字符串包含检测，避免每行跑复杂正则）
    if (line.includes('答案')) {
      const inlineExplicit = line.match(RE_INLINE_EXPLICIT_ANS);
      if (inlineExplicit) {
        const num = Number(inlineExplicit[1]);
        if (num >= 1 && num <= 70) {
          map.set(num, {
            answer: inlineExplicit[2].toUpperCase(),
            explanation: inlineExplicit[3]?.trim() || undefined,
          });
          lastQuestionNum = num;
          continue;
        }
      }
    }

    const firstChar = line.charCodeAt(0);
    const startsWithDigit = firstChar >= 48 && firstChar <= 57;

    if (startsWithDigit && line.length <= 42) {
      const rangeMatch = line.match(RE_RANGE_ANS);
      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = Number(rangeMatch[2]);
        const letters = rangeMatch[3].replace(/\s+/g, '').toUpperCase().split('');
        if (start >= 1 && end >= start && letters.length === end - start + 1) {
          for (let k = 0; k < letters.length; k++) {
            map.set(start + k, { answer: letters[k] });
          }
          inAnswerZone = true;
          lastQuestionNum = null;
          continue;
        }
      }
    }

    if (inAnswerZone) {
      RE_MULTI_ANS_PAIR.lastIndex = 0;
      const pairMatches = Array.from(line.matchAll(RE_MULTI_ANS_PAIR));
      if (pairMatches.length >= 2) {
        for (const pm of pairMatches) {
          const num = Number(pm[1]);
          if (num >= 1 && num <= 70) {
            map.set(num, { answer: pm[2].toUpperCase() });
          }
        }
        lastQuestionNum = null;
        continue;
      }

      if (startsWithDigit) {
        const singleAns = line.match(RE_SINGLE_ANS);
        if (singleAns) {
          const num = Number(singleAns[1]);
          if (num >= 1 && num <= 70) {
            map.set(num, {
              answer: singleAns[2].toUpperCase(),
              explanation: singleAns[3]?.trim() || undefined,
            });
            lastQuestionNum = num;
            continue;
          }
        }
      }

      if (lastQuestionNum !== null && !RE_OPT_PREFIX_CHECK.test(line)) {
        const prev = map.get(lastQuestionNum);
        if (prev && line.length > 4) {
          prev.explanation = prev.explanation ? `${prev.explanation} ${line}` : line;
        }
      }
    }
  }

  return map;
}

/**
 * 从文档末尾或独立答案块提取标准答案
 */
export function extractGlobalAnswerMap(
  rawText: string
): Map<number, { answer: string; explanation?: string }> {
  const normalized = normalizeExamRawText(rawText);
  return extractGlobalAnswerMapFromLines(normalized.split('\n'));
}

function extractWordBankFromLines(lines: string[]): {
  wordBank: WordBankItem[];
  consumedLineIndexes: Set<number>;
} {
  const byLabel = new Map<string, WordBankItem>();
  const consumedLineIndexes = new Set<number>();

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.length > 120) continue;

    if (RE_TABLE_SEP.test(rawLine)) {
      if (byLabel.size > 0) consumedLineIndexes.add(i);
      continue;
    }

    // 快速过滤不可能含 A) .. O) 的行
    if (
      rawLine.indexOf(')') === -1 &&
      rawLine.indexOf('.') === -1 &&
      rawLine.indexOf('、') === -1 &&
      rawLine.indexOf('|') === -1
    ) {
      continue;
    }

    const lineForMatch = rawLine.startsWith('|')
      ? `| ${rawLine.slice(1, rawLine.endsWith('|') ? -1 : undefined)} |`
      : rawLine;

    RE_WORD_BANK_CELL.lastIndex = 0;
    const foundInLine: WordBankItem[] = [];
    let m: RegExpExecArray | null;
    while ((m = RE_WORD_BANK_CELL.exec(lineForMatch)) !== null) {
      foundInLine.push({
        label: (m[1] || m[2]).toUpperCase(),
        word: m[3].trim(),
        pos: (m[4] || '').trim(),
      });
    }

    if (foundInLine.length >= 1) {
      const cleanedNoCells = rawLine.indexOf('|') !== -1 ? rawLine.replace(/\|/g, ' ').trim() : rawLine;
      const wordCount = cleanedNoCells.split(/\s+/).length;
      const lastCh = cleanedNoCells[cleanedNoCells.length - 1];
      if (foundInLine.length >= 2 || (wordCount <= 4 && lastCh !== '.' && lastCh !== '?' && lastCh !== '!')) {
        for (const item of foundInLine) {
          byLabel.set(item.label, item);
        }
        consumedLineIndexes.add(i);
      }
    }
  }

  if (byLabel.size < 8) {
    return { wordBank: [], consumedLineIndexes: new Set<number>() };
  }

  if (consumedLineIndexes.size > 0) {
    for (let i = 0; i < lines.length; i++) {
      if (RE_TABLE_SEP.test(lines[i].trim())) {
        consumedLineIndexes.add(i);
      }
    }
  }

  const sorted = Array.from(byLabel.values()).sort((a, b) => a.label.localeCompare(b.label));
  return { wordBank: sorted, consumedLineIndexes };
}

function extractInlineOptions(line: string): { label: string; text: string }[] {
  RE_INLINE_OPTS.lastIndex = 0;
  const matches: { label: string; idx: number; contentStart: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = RE_INLINE_OPTS.exec(line)) !== null) {
    matches.push({
      label: m[1].toUpperCase(),
      idx: m.index,
      contentStart: m.index + m[0].length,
    });
  }
  if (matches.length === 0) return [];
  if (matches.length === 1 && matches[0].idx > 6) return [];

  const result: { label: string; text: string }[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].contentStart;
    const end = i + 1 < matches.length ? matches[i + 1].idx : line.length;
    const text = cleanInlineMarkdownAndHtml(line.slice(start, end));
    if (text) result.push({ label: matches[i].label, text });
  }
  return result;
}

function getParagraphTokensForMatch(lowerText: string): Set<string> {
  RE_WORD_TOKENS.lastIndex = 0;
  const set = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = RE_WORD_TOKENS.exec(lowerText)) !== null) {
    const w = m[0];
    if (STOP_WORDS.has(w)) continue;
    set.add(w);
    if (w.length >= 5) {
      const stemmed = fastStemWord(w);
      if (stemmed.length >= 4 && !STOP_WORDS.has(stemmed)) {
        set.add(stemmed);
      }
    }
  }
  return set;
}

function splitQuickSentences(text: string): string[] {
  const matches = text.match(RE_SENT_SPLIT);
  if (!matches) return [text];
  const out: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const t = matches[i].trim();
    if (t) out.push(t);
  }
  return out;
}

/**
 * 一次性预建段落词汇倒排索引（O(P)），供后续全部题目 O(1) 匹配复用
 */
export function buildParagraphMatchIndex(paragraphs: ExamParagraph[]): ParagraphMatchEntry[] {
  return paragraphs.map((para) => {
    const lowerText = para.text.toLowerCase();
    const sentences = splitQuickSentences(para.text);
    const sentenceLower = sentences.map((s) => s.toLowerCase());
    const sentenceTokens = sentenceLower.map((sl) => getParagraphTokensForMatch(sl));
    return {
      para,
      lowerText,
      tokens: getParagraphTokensForMatch(lowerText),
      sentences,
      sentenceLower,
      sentenceTokens,
    };
  });
}

/**
 * 本地快速题号 <-> 原文段落预关联（支持传入预建索引实现零冗余分词）
 */
export function linkQuestionToParagraphLocally(
  question: ExamQuestion,
  paragraphs: ExamParagraph[],
  paperType: PaperType,
  precomputedIndex?: ParagraphMatchEntry[]
): { paraId?: string; evidenceQuote?: string; paraMatchSource?: 'auto' } {
  if (paragraphs.length === 0) return {};

  const indexList = precomputedIndex ?? buildParagraphMatchIndex(paragraphs);

  // 1. 选词填空直接按 `[26]` / `【26】` 编号空格精确定位到段落
  if (paperType === 'banked_cloze') {
    const bracketTag = `[${question.number}]`;
    for (let i = 0; i < indexList.length; i++) {
      const entry = indexList[i];
      if (entry.para.text.includes(bracketTag)) {
        const sent = entry.sentences.find((s) => s.includes(bracketTag));
        return {
          paraId: entry.para.id,
          evidenceQuote: sent,
          paraMatchSource: 'auto',
        };
      }
    }
    const blankRe = new RegExp(`(?:\\[|【|\\()\\s*${question.number}\\s*(?:\\]|】|\\))`);
    for (let i = 0; i < indexList.length; i++) {
      const entry = indexList[i];
      if (blankRe.test(entry.para.text)) {
        return {
          paraId: entry.para.id,
          evidenceQuote: entry.sentences.find((s) => blankRe.test(s)),
          paraMatchSource: 'auto',
        };
      }
    }
  }

  // 2. 题干显式提到段落序号
  const stem = question.stem;
  const explicitNumMatch = stem.match(RE_EXPLICIT_PARA);
  if (explicitNumMatch) {
    let idx = -1;
    if (explicitNumMatch[1]) {
      const key = explicitNumMatch[1].toLowerCase();
      idx = key === 'last' || key === 'final' ? indexList.length - 1 : ORDINAL_MAP[key] ?? -1;
    } else {
      const n = Number(explicitNumMatch[2] || explicitNumMatch[3]);
      if (n >= 1 && n <= indexList.length) idx = n - 1;
    }
    if (idx >= 0 && idx < indexList.length) {
      return {
        paraId: indexList[idx].para.id,
        evidenceQuote: indexList[idx].sentences[0],
        paraMatchSource: 'auto',
      };
    }
  }

  // 3. 引号短语 / 数字 / 题干核心词在预建段落索引上直接 O(1) 查表计分
  const lowerStem = stem.toLowerCase();
  const qTokens = getParagraphTokensForMatch(lowerStem);
  RE_QUOTED_PHRASE.lastIndex = 0;
  const quotedPhrases = Array.from(stem.matchAll(RE_QUOTED_PHRASE), (m) => m[1].toLowerCase().trim());
  RE_NUMBERS.lastIndex = 0;
  const numbersInStem = Array.from(stem.matchAll(RE_NUMBERS), (m) => m[0]);

  if (qTokens.size === 0 && quotedPhrases.length === 0 && numbersInStem.length === 0) {
    return {};
  }

  let bestEntry: ParagraphMatchEntry | null = null;
  let bestScore = -1;
  let secondScore = -1;

  for (let i = 0; i < indexList.length; i++) {
    const entry = indexList[i];
    let score = 0;
    for (let j = 0; j < quotedPhrases.length; j++) {
      if (entry.lowerText.includes(quotedPhrases[j])) score += 6;
    }
    for (let j = 0; j < numbersInStem.length; j++) {
      if (entry.lowerText.includes(numbersInStem[j])) score += 4;
    }
    for (const tok of qTokens) {
      if (entry.tokens.has(tok)) {
        score += tok.length >= 7 ? 2.2 : 1.2;
      }
    }

    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestEntry = entry;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  if (
    bestEntry &&
    bestScore >= 2.4 &&
    (secondScore < 0 || bestScore >= secondScore * 1.18 || bestScore >= 5)
  ) {
    let bestSent = bestEntry.sentences[0];
    let bestSentScore = -1;
    for (let si = 0; si < bestEntry.sentences.length; si++) {
      const sl = bestEntry.sentenceLower[si];
      const st = bestEntry.sentenceTokens[si];
      let sScore = 0;
      for (let j = 0; j < quotedPhrases.length; j++) {
        if (sl.includes(quotedPhrases[j])) sScore += 6;
      }
      for (const tok of qTokens) {
        if (st.has(tok)) sScore += 1.5;
      }
      if (sScore > bestSentScore) {
        bestSentScore = sScore;
        bestSent = bestEntry.sentences[si];
      }
    }
    return {
      paraId: bestEntry.para.id,
      evidenceQuote: bestSent,
      paraMatchSource: 'auto',
    };
  }

  return {};
}

function linkQuestionsBatch(
  questions: ExamQuestion[],
  paragraphs: ExamParagraph[],
  paperType: PaperType
): ExamQuestion[] {
  if (questions.length === 0 || paragraphs.length === 0) return questions;
  const indexList = buildParagraphMatchIndex(paragraphs);
  return questions.map((q) => {
    const match = linkQuestionToParagraphLocally(q, paragraphs, paperType, indexList);
    return {
      ...q,
      paraId: match.paraId,
      evidenceQuote: match.evidenceQuote,
      paraMatchSource: match.paraMatchSource,
    };
  });
}

function formatQuestionRangeLabel(
  questions: ExamQuestion[],
  declaredRange: [number, number] | null
): string {
  if (questions.length > 0) {
    let min = questions[0].number;
    let max = questions[0].number;
    for (let i = 1; i < questions.length; i++) {
      const n = questions[i].number;
      if (n < min) min = n;
      if (n > max) max = n;
    }
    return min === max ? `第 ${min} 题` : `第 ${min}–${max} 题（${questions.length}题）`;
  }
  if (declaredRange) {
    return `声明题号 ${declaredRange[0]}–${declaredRange[1]}`;
  }
  return '暂无识别题号';
}

function parseChunkToDraft(
  chunk: RawChunk,
  draftIndex: number,
  globalAnswers: Map<number, { answer: string; explanation?: string }>,
  docTitle?: string
): DocumentSectionDraft | null {
  if (chunk.partContext === 'answer') return null;

  const lines = chunk.lines;
  const rawJoined = lines.join('\n').trim();
  if (rawJoined.length < 25) return null;

  const isNonPassagePart = chunk.partContext === 'writing' || chunk.partContext === 'translation';
  const isListening =
    chunk.partContext === 'listening' ||
    RE_LISTENING_CUE.test(`${chunk.title}\n${rawJoined.slice(0, 350)}`);

  const declaredRange = detectQuestionRangeText(lines);
  const { wordBank, consumedLineIndexes } =
    isListening || isNonPassagePart
      ? { wordBank: [] as WordBankItem[], consumedLineIndexes: new Set<number>() }
      : extractWordBankFromLines(lines);

  const paragraphBlocks: string[] = [];
  const questions: ExamQuestion[] = [];

  let currentQuestion: {
    number: number;
    stemLines: string[];
    options: { label: string; text: string }[];
  } | null = null;
  let currentParaLines: string[] = [];
  let inQuestionZone = false;
  let extractedSubtitle = '';

  const flushParagraph = () => {
    if (currentParaLines.length === 0) return;
    const combined =
      currentParaLines.length === 1
        ? cleanInlineMarkdownAndHtml(currentParaLines[0])
        : currentParaLines.map(cleanInlineMarkdownAndHtml).filter(Boolean).join(' ').trim();
    currentParaLines = [];
    if (!combined || RE_EMPTY_OR_SEP_BLOCK.test(combined)) return;

    if (
      !extractedSubtitle &&
      paragraphBlocks.length === 0 &&
      combined.length < 90 &&
      !/[.?!]$/.test(combined) &&
      !/^\[\d{1,2}\]/.test(combined)
    ) {
      extractedSubtitle = combined;
      return;
    }
    paragraphBlocks.push(combined);
  };

  const flushQuestion = () => {
    if (!currentQuestion) return;
    const stem =
      cleanInlineMarkdownAndHtml(currentQuestion.stemLines.join(' ')) ||
      `Question ${currentQuestion.number}`;
    const ansEntry = globalAnswers.get(currentQuestion.number);
    questions.push({
      id: `q-${draftIndex + 1}-${currentQuestion.number}`,
      number: currentQuestion.number,
      stem,
      options: currentQuestion.options,
      answer: ansEntry?.answer ?? '',
      explanation: ansEntry?.explanation ?? '',
    });
    currentQuestion = null;
  };

  for (let i = 0; i < lines.length; i++) {
    if (consumedLineIndexes.has(i)) {
      flushParagraph();
      continue;
    }

    const line = lines[i].trim();
    if (!line) {
      flushParagraph();
      continue;
    }

    if (isDirectionsLine(line) || isPartOrSectionMetaLine(line)) {
      flushParagraph();
      continue;
    }

    const firstCh = line.charCodeAt(0);
    if ((firstCh >= 48 && firstCh <= 57) || firstCh === 81 || firstCh === 113) {
      const qStartMatch = line.match(RE_Q_START);
      if (qStartMatch) {
        const qNum = Number(qStartMatch[1]);
        if (qNum > 0 && qNum <= 70) {
          flushParagraph();
          flushQuestion();
          inQuestionZone = true;

          const rest = qStartMatch[2].trim();
          const inlineOpts = extractInlineOptions(rest);
          if (inlineOpts.length > 0 && RE_OPT_PREFIX_CHECK.test(rest)) {
            currentQuestion = { number: qNum, stemLines: [], options: inlineOpts };
          } else {
            currentQuestion = {
              number: qNum,
              stemLines: rest ? [rest] : [],
              options: [],
            };
          }
          continue;
        }
      }
    }

    if (currentQuestion) {
      const optStartMatch = line.match(RE_OPT_START);
      if (optStartMatch) {
        const inlineOpts = extractInlineOptions(line);
        if (inlineOpts.length > 0) {
          for (const opt of inlineOpts) {
            if (!currentQuestion.options.some((o) => o.label === opt.label)) {
              currentQuestion.options.push(opt);
            }
          }
        } else {
          const label = (optStartMatch[1] || optStartMatch[2]).toUpperCase();
          currentQuestion.options.push({
            label,
            text: cleanInlineMarkdownAndHtml(optStartMatch[3]),
          });
        }
        continue;
      }

      if (currentQuestion.options.length > 0) {
        const lastOpt = currentQuestion.options[currentQuestion.options.length - 1];
        lastOpt.text = `${lastOpt.text} ${cleanInlineMarkdownAndHtml(line)}`.trim();
      } else {
        currentQuestion.stemLines.push(line);
      }
      continue;
    }

    if (!inQuestionZone) {
      currentParaLines.push(line);
    }
  }

  flushParagraph();
  flushQuestion();

  let uniqueBlankNums: number[] = [];
  if (!isListening && !isNonPassagePart && paragraphBlocks.length > 0) {
    const blankSet = new Set<number>();
    for (let p = 0; p < paragraphBlocks.length; p++) {
      RE_BLANK_NUMS.lastIndex = 0;
      let bm: RegExpExecArray | null;
      while ((bm = RE_BLANK_NUMS.exec(paragraphBlocks[p])) !== null) {
        const n = Number(bm[1]);
        if (n >= 1 && n <= 65) blankSet.add(n);
      }
    }
    if (blankSet.size > 0) {
      uniqueBlankNums = Array.from(blankSet).sort((a, b) => a - b);
    }
  }

  let kind: DraftSectionKind = 'reading';
  let skipReason: string | undefined;

  if (isListening) {
    kind = 'other';
    skipReason = '听力题目（无原文短文）';
  } else if (isNonPassagePart || RE_NON_READING_TITLE.test(chunk.title)) {
    kind = 'other';
    skipReason = chunk.partContext === 'writing' ? '写作题' : '翻译题';
  } else if (
    wordBank.length >= 8 ||
    (uniqueBlankNums.length >= 5 && RE_BANKED_TITLE_CUE.test(chunk.title))
  ) {
    kind = 'banked_cloze';
  } else if (
    RE_MATCHING_TITLE_CUE.test(chunk.title) ||
    (questions.length >= 6 &&
      questions.every((q) => q.options.length === 0) &&
      paragraphBlocks.filter((p) => RE_MATCHING_PARA_LBL.test(p)).length >= 6)
  ) {
    kind = 'matching';
  } else if (paragraphBlocks.length === 0 && questions.length === 0) {
    kind = 'other';
    skipReason = '说明/非阅读片段';
  }

  let finalQuestions = questions;
  if (kind === 'banked_cloze' && finalQuestions.length === 0 && uniqueBlankNums.length > 0) {
    const bankOptions = wordBank.map((wb) => ({
      label: wb.label,
      text: `${wb.word}${wb.pos ? ` (${wb.pos})` : ''}`,
    }));
    finalQuestions = uniqueBlankNums.map((num) => {
      const ans = globalAnswers.get(num);
      return {
        id: `q-${draftIndex + 1}-${num}`,
        number: num,
        stem: `Blank [${num}]`,
        options: bankOptions,
        answer: ans?.answer ?? '',
        explanation: ans?.explanation ?? '',
      };
    });
  } else if (kind === 'banked_cloze' && wordBank.length > 0) {
    const bankOptions = wordBank.map((wb) => ({
      label: wb.label,
      text: `${wb.word}${wb.pos ? ` (${wb.pos})` : ''}`,
    }));
    finalQuestions = finalQuestions.map((q) => ({
      ...q,
      options: q.options.length > 0 ? q.options : bankOptions,
    }));
  } else if (kind === 'matching') {
    const matchOptions: { label: string; text: string }[] = [];
    for (const p of paragraphBlocks) {
      const m = p.match(RE_MATCHING_PARA_LBL);
      if (m) {
        const lbl = m[1].toUpperCase();
        matchOptions.push({ label: lbl, text: `段落 [${lbl}]` });
      }
    }
    finalQuestions = finalQuestions.map((q) => ({
      ...q,
      options: q.options.length > 0 ? q.options : matchOptions,
    }));
  }

  if (kind !== 'other' && paragraphBlocks.length > 0 && finalQuestions.length > 0) {
    const tempParas: ExamParagraph[] = paragraphBlocks.map((text, idx) => ({
      id: `p${idx + 1}`,
      text,
    }));
    finalQuestions = linkQuestionsBatch(
      finalQuestions,
      tempParas,
      kind === 'banked_cloze' ? 'banked_cloze' : 'reading'
    );
  }

  let displayTitle = chunk.title.startsWith('#')
    ? chunk.title.replace(/^#+\s*/, '').trim()
    : chunk.title.trim();
  if (extractedSubtitle && !displayTitle.toLowerCase().includes(extractedSubtitle.toLowerCase())) {
    displayTitle = `${displayTitle} · ${extractedSubtitle}`;
  }
  if (docTitle && !displayTitle.includes(docTitle)) {
    const shortDoc = docTitle.replace(RE_EXT_CLEAN, '').trim();
    if (shortDoc && shortDoc.length <= 28) {
      displayTitle = `${shortDoc} · ${displayTitle}`;
    }
  }

  return {
    id: `draft-${draftIndex + 1}-${Date.now().toString(36).slice(-4)}`,
    title: displayTitle,
    kind,
    rawText: rawJoined,
    paragraphs: paragraphBlocks,
    questions: finalQuestions,
    wordBank: wordBank.length > 0 ? wordBank : undefined,
    questionRangeLabel: formatQuestionRangeLabel(finalQuestions, declaredRange),
    defaultSelected: kind === 'reading',
    skipReason,
  };
}

function hasAtLeastNWordsAndTerminalPunct(line: string, minWords: number): boolean {
  let words = 0;
  let inWord = false;
  let hasTerminal = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line.charCodeAt(i);
    const isAlpha = (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122);
    if (isAlpha) {
      if (!inWord) {
        words++;
        inWord = true;
      }
    } else {
      inWord = false;
      if (ch === 46 || ch === 63 || ch === 33) hasTerminal = true;
    }
  }
  return hasTerminal && words >= minWords;
}

function splitChunkByImplicitPassages(chunk: RawChunk): RawChunk[] {
  if (
    chunk.partContext === 'listening' ||
    chunk.partContext === 'writing' ||
    chunk.partContext === 'translation' ||
    chunk.partContext === 'answer'
  ) {
    return [chunk];
  }

  const lines = chunk.lines;
  const subChunks: RawChunk[] = [];
  let buf: string[] = [];
  let seenQuestionCount = 0;
  let seenOptionsInCurrentZone = false;
  let splitCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed) {
      const firstCh = trimmed.charCodeAt(0);
      if (
        (firstCh >= 48 && firstCh <= 57) ||
        firstCh === 81 ||
        firstCh === 113
      ) {
        if (RE_Q_START.test(trimmed)) seenQuestionCount++;
      } else if (seenQuestionCount > 0 && RE_OPT_START.test(trimmed)) {
        seenOptionsInCurrentZone = true;
      }

      if (
        seenQuestionCount >= 2 &&
        seenOptionsInCurrentZone &&
        trimmed.length >= 36 &&
        !RE_IMPLICIT_NOT_PROSE.test(trimmed) &&
        hasAtLeastNWordsAndTerminalPunct(trimmed, 8)
      ) {
        const remaining = lines.slice(i + 1, Math.min(lines.length, i + 45)).join('\n');
        if (RE_FUTURE_Q.test(remaining) && buf.length > 3) {
          splitCount++;
          subChunks.push({
            title: splitCount === 1 ? chunk.title : `${chunk.title} (${splitCount})`,
            partContext: chunk.partContext,
            lines: buf,
          });
          buf = [lines[i]];
          seenQuestionCount = 0;
          seenOptionsInCurrentZone = false;
          continue;
        }
      }
    }

    buf.push(lines[i]);
  }

  if (buf.length > 0) {
    splitCount++;
    subChunks.push({
      title: splitCount === 1 ? chunk.title : `${chunk.title} (${splitCount})`,
      partContext: chunk.partContext,
      lines: buf,
    });
  }

  return subChunks.length > 0 ? subChunks : [chunk];
}

/**
 * 将任意四级文档（PDF/DOCX/MD/TXT/粘贴文本）毫秒级智能划分为「短文 + 对应题号」结构草稿列表
 */
export function splitDocumentIntoDrafts(
  rawText: string,
  docTitle?: string
): { drafts: DocumentSectionDraft[]; globalAnswersCount: number } {
  const normalized = normalizeExamRawText(rawText);
  if (!normalized) return { drafts: [], globalAnswersCount: 0 };

  const lines = normalized.split('\n');
  const globalAnswers = extractGlobalAnswerMapFromLines(lines);

  const rawChunks: RawChunk[] = [];
  let partContext: RawChunk['partContext'] = 'unknown';
  let currentSectionPrefix = '';
  let currentTitle = docTitle?.replace(RE_EXT_CLEAN, '').trim() || '导入短文';
  let currentLines: string[] = [];

  const flushChunk = () => {
    if (currentLines.length === 0) return;
    let totalLen = 0;
    for (let i = 0; i < currentLines.length; i++) {
      totalLen += currentLines[i].trim().length;
      if (totalLen >= 25) break;
    }
    if (totalLen >= 25) {
      rawChunks.push({
        title: currentTitle,
        partContext,
        lines: currentLines,
      });
    }
    currentLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      currentLines.push(line);
      continue;
    }

    let hashCount = 0;
    let cleanLine = trimmed;
    if (trimmed.charCodeAt(0) === 35 /* '#' */) {
      const headingMatch = trimmed.match(RE_MD_HEAD);
      if (headingMatch) {
        hashCount = headingMatch[1].length;
        cleanLine = headingMatch[2];
      }
    }
    if (cleanLine.indexOf('*') !== -1) cleanLine = cleanLine.replace(/\*\*/g, '');
    cleanLine = cleanLine.trim();

    if (RE_PART_HEAD.test(cleanLine)) {
      flushChunk();
      if (/writing|写作/i.test(cleanLine)) partContext = 'writing';
      else if (/listening|听力/i.test(cleanLine)) partContext = 'listening';
      else if (/reading|阅读/i.test(cleanLine)) partContext = 'reading';
      else if (/translation|翻译/i.test(cleanLine)) partContext = 'translation';
      else partContext = 'unknown';
      currentSectionPrefix = '';
      currentTitle = cleanLine;
      continue;
    }

    if (RE_ANSWER_ZONE_HEAD.test(cleanLine)) {
      flushChunk();
      partContext = 'answer';
      currentTitle = cleanLine;
      continue;
    }

    const secMatch = cleanLine.match(RE_SECTION_HEAD);
    if (secMatch) {
      flushChunk();
      const secLetter = secMatch[1].toUpperCase();
      currentSectionPrefix = `Section ${secLetter}`;
      const suffix =
        partContext === 'reading'
          ? secLetter === 'A'
            ? '选词填空'
            : secLetter === 'B'
            ? '长篇匹配'
            : '仔细阅读'
          : partContext === 'listening'
          ? '听力'
          : '';
      currentTitle = suffix ? `Section ${secLetter} · ${suffix}` : `Section ${secLetter}`;
      continue;
    }

    if (RE_PASSAGE_HEAD.test(cleanLine)) {
      flushChunk();
      if (partContext === 'unknown') partContext = 'reading';
      currentTitle = currentSectionPrefix ? `${currentSectionPrefix} · ${cleanLine}` : cleanLine;
      continue;
    }

    if (hashCount > 0 && hashCount <= 3 && cleanLine.length <= 80 && !/^Questions?\s+\d+/i.test(cleanLine)) {
      flushChunk();
      currentTitle = cleanLine;
      continue;
    }

    currentLines.push(line);
  }
  flushChunk();

  const expandedChunks = rawChunks.flatMap(splitChunkByImplicitPassages);
  const drafts: DocumentSectionDraft[] = [];

  for (const chunk of expandedChunks) {
    const draft = parseChunkToDraft(chunk, drafts.length, globalAnswers, docTitle);
    if (draft) {
      if (draft.paragraphs.length === 0 && draft.questions.length === 0) continue;
      drafts.push(draft);
    }
  }

  const autoJoined: DocumentSectionDraft[] = [];
  for (const d of drafts) {
    const prev = autoJoined[autoJoined.length - 1];
    if (
      prev &&
      prev.kind !== 'other' &&
      prev.paragraphs.length > 0 &&
      prev.questions.length === 0 &&
      d.paragraphs.length === 0 &&
      d.questions.length > 0
    ) {
      autoJoined[autoJoined.length - 1] = mergeTwoDrafts(prev, d);
    } else {
      autoJoined.push(d);
    }
  }

  if (autoJoined.length > 0 && !autoJoined.some((d) => d.defaultSelected)) {
    const preferred =
      autoJoined.find((d) => d.kind === 'banked_cloze') ??
      autoJoined.find((d) => d.kind !== 'other') ??
      autoJoined[0];
    preferred.defaultSelected = true;
  }

  return {
    drafts: autoJoined,
    globalAnswersCount: globalAnswers.size,
  };
}

export function mergeTwoDrafts(
  first: DocumentSectionDraft,
  second: DocumentSectionDraft
): DocumentSectionDraft {
  const paragraphs = [...first.paragraphs, ...second.paragraphs];
  const tempParas: ExamParagraph[] = paragraphs.map((text, idx) => ({ id: `p${idx + 1}`, text }));
  const kind: DraftSectionKind =
    first.kind === 'banked_cloze' || second.kind === 'banked_cloze'
      ? 'banked_cloze'
      : first.kind === 'matching' || second.kind === 'matching'
      ? 'matching'
      : first.kind === 'reading' || second.kind === 'reading'
      ? 'reading'
      : 'other';

  const paperTypeForLink: PaperType = kind === 'banked_cloze' ? 'banked_cloze' : 'reading';
  const combinedQuestions = linkQuestionsBatch(
    [...first.questions, ...second.questions],
    tempParas,
    paperTypeForLink
  );

  const combinedTitle =
    first.paragraphs.length > 0 && second.paragraphs.length === 0
      ? first.title
      : first.title === second.title
      ? first.title
      : `${first.title} + ${second.title}`;

  return {
    ...first,
    title: combinedTitle,
    kind,
    rawText: `${first.rawText}\n\n${second.rawText}`.trim(),
    paragraphs,
    questions: combinedQuestions,
    wordBank: first.wordBank ?? second.wordBank,
    questionRangeLabel: formatQuestionRangeLabel(combinedQuestions, null),
    defaultSelected: first.defaultSelected || second.defaultSelected,
    skipReason: kind === 'other' ? first.skipReason || second.skipReason : undefined,
  };
}

export function splitDraftAtParagraphIndex(
  draft: DocumentSectionDraft,
  splitBeforeParaIdx: number
): [DocumentSectionDraft, DocumentSectionDraft] | null {
  if (splitBeforeParaIdx <= 0 || splitBeforeParaIdx >= draft.paragraphs.length) return null;

  const parasA = draft.paragraphs.slice(0, splitBeforeParaIdx);
  const parasB = draft.paragraphs.slice(splitBeforeParaIdx);

  const examParasA: ExamParagraph[] = parasA.map((text, idx) => ({ id: `p${idx + 1}`, text }));
  const examParasB: ExamParagraph[] = parasB.map((text, idx) => ({ id: `p${idx + 1}`, text }));
  const indexA = buildParagraphMatchIndex(examParasA);
  const indexB = buildParagraphMatchIndex(examParasB);

  const qListA: ExamQuestion[] = [];
  const qListB: ExamQuestion[] = [];
  const totalQ = draft.questions.length;

  draft.questions.forEach((q, idx) => {
    const matchA = linkQuestionToParagraphLocally(q, examParasA, 'reading', indexA);
    const matchB = linkQuestionToParagraphLocally(q, examParasB, 'reading', indexB);
    const prevIdxMatch = q.paraId ? Number(q.paraId.replace(/^p/, '')) - 1 : -1;
    const goToB =
      prevIdxMatch >= splitBeforeParaIdx ||
      (prevIdxMatch < 0 && !matchA.paraId && Boolean(matchB.paraId)) ||
      (prevIdxMatch < 0 && totalQ >= 6 && idx >= Math.ceil(totalQ / 2));

    if (goToB) {
      qListB.push({
        ...q,
        paraId: matchB.paraId,
        evidenceQuote: matchB.evidenceQuote,
        paraMatchSource: matchB.paraMatchSource,
      });
    } else {
      qListA.push({
        ...q,
        paraId: matchA.paraId,
        evidenceQuote: matchA.evidenceQuote,
        paraMatchSource: matchA.paraMatchSource,
      });
    }
  });

  const baseId = `split-${Date.now().toString(36)}`;
  return [
    {
      ...draft,
      id: `${baseId}-1`,
      title: `${draft.title}（上篇）`,
      paragraphs: parasA,
      questions: qListA,
      questionRangeLabel: formatQuestionRangeLabel(qListA, null),
    },
    {
      ...draft,
      id: `${baseId}-2`,
      title: `${draft.title}（下篇）`,
      paragraphs: parasB,
      questions: qListB,
      questionRangeLabel: formatQuestionRangeLabel(qListB, null),
    },
  ];
}

/**
 * 将勾选的草稿瞬间转换为 1 份（合并模式）或 N 份（按篇独立模式）ExamPaper（< 1ms）
 */
export function buildPapersFromDrafts(
  selectedDrafts: DocumentSectionDraft[],
  mode: 'split' | 'merged',
  options?: { mergedTitle?: string; sourceRef?: string }
): ExamPaper[] {
  if (selectedDrafts.length === 0) return [];
  const baseTs = Date.now();

  if (mode === 'split' || selectedDrafts.length === 1) {
    return selectedDrafts.map((draft, idx) => {
      const paperType: PaperType = draft.kind === 'banked_cloze' ? 'banked_cloze' : 'reading';
      const sectionId = `sec-1`;
      const paragraphs: ExamParagraph[] = draft.paragraphs.map((text, pIdx) => ({
        id: `p${pIdx + 1}`,
        text,
        sectionId,
        sectionTitle: draft.title,
      }));
      const needsLink = draft.questions.some((q) => !q.paraId);
      const indexList = needsLink && paragraphs.length > 0 ? buildParagraphMatchIndex(paragraphs) : undefined;
      const questions: ExamQuestion[] = draft.questions.map((q, qIdx) => {
        const linked = q.paraId
          ? q
          : { ...q, ...linkQuestionToParagraphLocally(q, paragraphs, paperType, indexList) };
        return {
          ...linked,
          id: q.id || `q${qIdx + 1}`,
          sectionId,
        };
      });
      const sections: PaperSection[] = [
        {
          id: sectionId,
          title: draft.title,
          paperType,
          questionNumbers: questions.map((q) => q.number),
          paraIds: paragraphs.map((p) => p.id),
        },
      ];
      const hasAllAnswers = questions.length > 0 && questions.every((q) => Boolean(q.answer));

      return {
        id: `paper-${baseTs + idx}-${Math.random().toString(36).slice(2, 6)}`,
        title: draft.title,
        createdAt: baseTs + (selectedDrafts.length - idx) * 10,
        paragraphs,
        questions,
        collocations: [],
        pinnedNotes: [],
        submitted: false,
        paperType,
        wordBank: draft.wordBank,
        sourceRef: options?.sourceRef,
        sections,
        aiStatus: hasAllAnswers ? 'ready' : 'local_only',
      };
    });
  }

  const allParagraphs: ExamParagraph[] = [];
  const allQuestions: ExamQuestion[] = [];
  const sections: PaperSection[] = [];
  let pCounter = 0;

  selectedDrafts.forEach((draft, dIdx) => {
    const sectionId = `sec-${dIdx + 1}`;
    const sectionType: PaperType = draft.kind === 'banked_cloze' ? 'banked_cloze' : 'reading';
    const sectionStartOffset = pCounter;
    const sectionParas: ExamParagraph[] = draft.paragraphs.map((text) => {
      pCounter++;
      return {
        id: `p${pCounter}`,
        text,
        sectionId,
        sectionTitle: draft.title,
      };
    });
    allParagraphs.push(...sectionParas);

    const needsLink = draft.questions.some((q) => !q.paraId);
    const indexList = needsLink && sectionParas.length > 0 ? buildParagraphMatchIndex(sectionParas) : undefined;

    const sectionQuestions: ExamQuestion[] = draft.questions.map((q, qIdx) => {
      if (q.paraId) {
        const localIdx = Number(q.paraId.slice(1));
        const remappedId =
          localIdx >= 1 && localIdx <= sectionParas.length
            ? `p${sectionStartOffset + localIdx}`
            : undefined;
        if (remappedId) {
          return {
            ...q,
            id: `q-${sectionId}-${q.number || qIdx + 1}`,
            sectionId,
            paraId: remappedId,
          };
        }
      }
      const localLink = linkQuestionToParagraphLocally(q, sectionParas, sectionType, indexList);
      return {
        ...q,
        id: `q-${sectionId}-${q.number || qIdx + 1}`,
        sectionId,
        paraId: localLink.paraId,
        evidenceQuote: localLink.evidenceQuote,
        paraMatchSource: localLink.paraMatchSource,
      };
    });
    allQuestions.push(...sectionQuestions);

    sections.push({
      id: sectionId,
      title: draft.title,
      paperType: sectionType,
      questionNumbers: sectionQuestions.map((q) => q.number),
      paraIds: sectionParas.map((p) => p.id),
    });
  });

  const firstBanked = selectedDrafts.find((d) => d.wordBank && d.wordBank.length > 0);
  const paperType: PaperType =
    selectedDrafts.length === 1 && selectedDrafts[0].kind === 'banked_cloze'
      ? 'banked_cloze'
      : 'reading';
  const hasAllAnswers = allQuestions.length > 0 && allQuestions.every((q) => Boolean(q.answer));

  return [
    {
      id: `paper-${baseTs}-${Math.random().toString(36).slice(2, 6)}`,
      title:
        options?.mergedTitle?.trim() ||
        selectedDrafts.map((d) => d.title).join(' + ').slice(0, 64),
      createdAt: baseTs,
      paragraphs: allParagraphs,
      questions: allQuestions,
      collocations: [],
      pinnedNotes: [],
      submitted: false,
      paperType,
      wordBank: firstBanked?.wordBank,
      sourceRef: options?.sourceRef,
      sections,
      aiStatus: hasAllAnswers ? 'ready' : 'local_only',
    },
  ];
}

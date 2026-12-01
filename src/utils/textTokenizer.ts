import type { CollocationMark, PaperType } from '../types';

export interface WordOrPunctToken {
  id: string;
  text: string;
  isWord: boolean;
  cleanWord?: string;
  isBlank?: boolean;
  blankNumber?: number;
}

export interface PhraseSpan {
  id: string;
  collocation?: CollocationMark;
  tokens: WordOrPunctToken[];
}

export interface SentenceSegment {
  sentenceIndex: number;
  raw: string;
  spans: PhraseSpan[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenizeWords(
  text: string,
  prefix: string,
  paperType: PaperType = 'reading'
): WordOrPunctToken[] {
  if (paperType === 'banked_cloze') {
    const tokens: WordOrPunctToken[] = [];
    // 识别选词填空占位符：[26] / 【26】 / __26__ / (26)
    const blankRegex = /(\[\s*(\d{1,2})\s*\]|【\s*(\d{1,2})\s*】|_{2,}\s*(\d{1,2})\s*_{2,}|\(\s*(\d{1,2})\s*\))/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let segIdx = 0;

    while ((match = blankRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        const plain = text.slice(lastIndex, match.index);
        tokens.push(...tokenizePlainWords(plain, `${prefix}-b${segIdx++}`));
      }
      const numStr = match[2] || match[3] || match[4] || match[5];
      tokens.push({
        id: `${prefix}-blank-${numStr}-${segIdx++}`,
        text: match[0],
        isWord: false,
        isBlank: true,
        blankNumber: Number(numStr),
      });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
      tokens.push(...tokenizePlainWords(text.slice(lastIndex), `${prefix}-b${segIdx++}`));
    }
    return tokens;
  }

  return tokenizePlainWords(text, prefix);
}

function tokenizePlainWords(text: string, prefix: string): WordOrPunctToken[] {
  const parts = text.match(/[A-Za-z]+(?:[-'][A-Za-z]+)*|[^A-Za-z]+/g) ?? [text];
  return parts.map((part, idx) => {
    const isWord = /^[A-Za-z]/.test(part);
    return {
      id: `${prefix}-t${idx}`,
      text: part,
      isWord,
      cleanWord: isWord ? part.toLowerCase() : undefined,
    };
  });
}

function splitSentenceByCollocations(
  sentenceText: string,
  collocations: CollocationMark[],
  sentencePrefix: string,
  paperType: PaperType
): PhraseSpan[] {
  if (collocations.length === 0) {
    return [
      {
        id: `${sentencePrefix}-s0`,
        tokens: tokenizeWords(sentenceText, `${sentencePrefix}-s0`, paperType),
      },
    ];
  }

  // 长短语优先匹配，防止子串覆盖长搭配
  const sorted = [...collocations].sort((a, b) => b.phrase.length - a.phrase.length);
  const matches: { start: number; end: number; collocation: CollocationMark }[] = [];

  for (const col of sorted) {
    const pattern = new RegExp(`\\b${escapeRegExp(col.phrase.trim())}\\b`, 'gi');
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(sentenceText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = matches.some((m) => !(end <= m.start || start >= m.end));
      if (!overlaps) {
        matches.push({ start, end, collocation: col });
      }
    }
  }

  if (matches.length === 0) {
    return [
      {
        id: `${sentencePrefix}-s0`,
        tokens: tokenizeWords(sentenceText, `${sentencePrefix}-s0`, paperType),
      },
    ];
  }

  matches.sort((a, b) => a.start - b.start);

  const spans: PhraseSpan[] = [];
  let cursor = 0;
  let spanIdx = 0;

  for (const m of matches) {
    if (m.start > cursor) {
      const plainChunk = sentenceText.slice(cursor, m.start);
      const id = `${sentencePrefix}-s${spanIdx++}`;
      spans.push({
        id,
        tokens: tokenizeWords(plainChunk, id, paperType),
      });
    }
    const phraseChunk = sentenceText.slice(m.start, m.end);
    const id = `${sentencePrefix}-s${spanIdx++}`;
    spans.push({
      id,
      collocation: m.collocation,
      tokens: tokenizeWords(phraseChunk, id, paperType),
    });
    cursor = m.end;
  }

  if (cursor < sentenceText.length) {
    const tailChunk = sentenceText.slice(cursor);
    const id = `${sentencePrefix}-s${spanIdx++}`;
    spans.push({
      id,
      tokens: tokenizeWords(tailChunk, id, paperType),
    });
  }

  return spans;
}

/**
 * 将段落文本无损拆分为「句子 -> 短语/搭配段 -> 单词/空格/标点」层级节点
 */
export function parseParagraphSentences(
  paraId: string,
  text: string,
  paraCollocations: CollocationMark[],
  paperType: PaperType = 'reading'
): SentenceSegment[] {
  const rawSentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [text];

  return rawSentences.map((raw, sentenceIndex) => {
    const prefix = `${paraId}-sent${sentenceIndex}`;
    return {
      sentenceIndex,
      raw,
      spans: splitSentenceByCollocations(raw, paraCollocations, prefix, paperType),
    };
  });
}

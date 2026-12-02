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

const RE_BLANK = /(\[\s*(\d{1,2})\s*\]|【\s*(\d{1,2})\s*】|_{2,}\s*(\d{1,2})\s*_{2,}|\(\s*(\d{1,2})\s*\))/g;
const RE_PLAIN_WORDS = /[A-Za-z]+(?:[-'][A-Za-z]+)*|[^A-Za-z]+/g;
const RE_SENTENCES = /[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g;
const RE_STARTS_ALPHA = /^[A-Za-z]/;
const COLLOCATION_RE_CACHE = new Map<string, RegExp>();

function getCollocationRegex(phrase: string): RegExp {
  const key = phrase.trim().toLowerCase();
  let re = COLLOCATION_RE_CACHE.get(key);
  if (!re) {
    re = new RegExp(`\\b${escapeRegExp(phrase.trim())}\\b`, 'gi');
    if (COLLOCATION_RE_CACHE.size > 1000) COLLOCATION_RE_CACHE.clear();
    COLLOCATION_RE_CACHE.set(key, re);
  }
  re.lastIndex = 0;
  return re;
}

function tokenizeWords(
  text: string,
  prefix: string,
  paperType: PaperType = 'reading'
): WordOrPunctToken[] {
  if (
    paperType === 'banked_cloze' &&
    (text.indexOf('[') !== -1 || text.indexOf('【') !== -1 || text.indexOf('_') !== -1 || text.indexOf('(') !== -1)
  ) {
    const tokens: WordOrPunctToken[] = [];
    RE_BLANK.lastIndex = 0;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let segIdx = 0;

    while ((match = RE_BLANK.exec(text)) !== null) {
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
  const parts = text.match(RE_PLAIN_WORDS);
  if (!parts) return [{ id: `${prefix}-t0`, text, isWord: false }];
  const tokens = new Array<WordOrPunctToken>(parts.length);
  for (let idx = 0; idx < parts.length; idx++) {
    const part = parts[idx];
    const isWord = RE_STARTS_ALPHA.test(part);
    tokens[idx] = {
      id: `${prefix}-t${idx}`,
      text: part,
      isWord,
      cleanWord: isWord ? part.toLowerCase() : undefined,
    };
  }
  return tokens;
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
  const sorted =
    collocations.length > 1
      ? [...collocations].sort((a, b) => b.phrase.length - a.phrase.length)
      : collocations;
  const matches: { start: number; end: number; collocation: CollocationMark }[] = [];
  const lowerSentence = sentenceText.toLowerCase();

  for (let cIdx = 0; cIdx < sorted.length; cIdx++) {
    const col = sorted[cIdx];
    const cleanPhrase = col.phrase.trim();
    if (!cleanPhrase || !lowerSentence.includes(cleanPhrase.toLowerCase())) continue;

    const pattern = getCollocationRegex(cleanPhrase);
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
  const rawSentences = text.match(RE_SENTENCES) ?? [text];

  return rawSentences.map((raw, sentenceIndex) => {
    const prefix = `${paraId}-sent${sentenceIndex}`;
    return {
      sentenceIndex,
      raw,
      spans: splitSentenceByCollocations(raw, paraCollocations, prefix, paperType),
    };
  });
}

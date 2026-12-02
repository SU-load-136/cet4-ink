import { db } from '../db/dexie';
import { getWordLookupKeys, normalizeWordKey } from '../data/cet4MiniDict';
import type { ExamPaper, MasteryLevel, VocabItem } from '../types';

export interface VocabLookupMaps {
  wordItems: Map<string, VocabItem>;
  collocationItems: Map<string, VocabItem>;
}

export async function loadAllVocabItems(): Promise<VocabItem[]> {
  return db.vocabItems.orderBy('updatedAt').reverse().toArray();
}

export async function upsertVocabItem(params: {
  key: string;
  type: 'word' | 'collocation';
  level: MasteryLevel;
  phonetic?: string;
  basicMeaning: string;
  aiNotes?: string;
  context?: { paperId: string; sentence: string };
}): Promise<VocabItem> {
  const normalizedKey =
    params.type === 'word'
      ? normalizeWordKey(params.key) || params.key.trim().toLowerCase()
      : params.key.trim().toLowerCase();

  const existing = await db.vocabItems.get(normalizedKey);
  const nextContexts = [...(existing?.contexts ?? [])];

  if (params.context && params.context.sentence.trim()) {
    const cleanSent = params.context.sentence.trim();
    const alreadyHas = nextContexts.some(
      (c) => c.paperId === params.context!.paperId && c.sentence === cleanSent
    );
    if (!alreadyHas) {
      nextContexts.unshift({ paperId: params.context.paperId, sentence: cleanSent });
    }
  }

  const item: VocabItem = {
    key: normalizedKey,
    type: params.type,
    level: params.level,
    phonetic: params.phonetic ?? existing?.phonetic,
    basicMeaning: params.basicMeaning || existing?.basicMeaning || '待补充释义',
    aiNotes: params.aiNotes ?? existing?.aiNotes,
    contexts: nextContexts,
    updatedAt: Date.now(),
  };

  await db.vocabItems.put(item);
  return item;
}

export async function deleteVocabItem(key: string): Promise<void> {
  await db.vocabItems.delete(key);
}

/**
 * 构建词汇与固定搭配的快速检索索引，用于精读模式跨真题着色
 */
export function buildVocabLookupMaps(items: VocabItem[]): VocabLookupMaps {
  const wordItems = new Map<string, VocabItem>();
  const collocationItems = new Map<string, VocabItem>();

  for (const item of items) {
    const k = item.key.trim().toLowerCase();
    if (!k) continue;
    if (item.type === 'collocation') {
      collocationItems.set(k, item);
    } else {
      wordItems.set(k, item);
    }
  }

  return { wordItems, collocationItems };
}

/**
 * 按原形与词形还原匹配某单词在 vocabItems 中的历史熟知度记录（快速路径直接 O(1) 命中）
 */
export function findWordVocabRecord(
  rawWord: string,
  wordItems: Map<string, VocabItem>
): VocabItem | undefined {
  if (wordItems.size === 0) return undefined;
  const quickLower = rawWord.toLowerCase();
  const quickHit = wordItems.get(quickLower);
  if (quickHit) return quickHit;

  const keys = getWordLookupKeys(quickLower);
  for (let i = 0; i < keys.length; i++) {
    const match = wordItems.get(keys[i]);
    if (match) return match;
  }
  return undefined;
}

/**
 * 导入新真题或切换试卷时扫描全文，统计历史「陌生/眼熟」词搭数量以便自动提示
 */
export function scanPaperWeakVocabCount(
  paper: ExamPaper,
  items: VocabItem[]
): { weakWords: number; weakCollocations: number } {
  const { wordItems, collocationItems } = buildVocabLookupMaps(items);
  const seenWeakWords = new Set<string>();
  const seenWeakCols = new Set<string>();

  for (const para of paper.paragraphs) {
    const words = para.text.match(/[A-Za-z]+(?:[-'][A-Za-z]+)*/g) ?? [];
    for (const w of words) {
      const matched = findWordVocabRecord(w, wordItems);
      if (matched && (matched.level === 1 || matched.level === 2)) {
        seenWeakWords.add(matched.key);
      }
    }
  }

  for (const col of paper.collocations) {
    const matched = collocationItems.get(col.phrase.trim().toLowerCase());
    if (matched && (matched.level === 1 || matched.level === 2)) {
      seenWeakCols.add(matched.key);
    }
  }

  return {
    weakWords: seenWeakWords.size,
    weakCollocations: seenWeakCols.size,
  };
}

import { db, loadAppSettings } from '../db/dexie';
import type {
  AppSettings,
  CollocationMark,
  ExamPaper,
  ExamQuestion,
  PaperType,
  SentenceAnalysis,
  SentenceClauseItem,
  SynonymPair,
  SyntaxTagColor,
  WordBankItem,
  WordContextExplanation,
} from '../types';

export class MissingApiKeyError extends Error {
  constructor(message = '尚未配置 API Key，请先点击右上角「设置」填写 DeepSeek 或兼容接口密钥。') {
    super(message);
    this.name = 'MissingApiKeyError';
  }
}

export const DEFAULT_PARSE_PAPER_PROMPT = [
  '你是专注中国大学英语四级（CET-4）真题教研的专家。',
  '请把用户粘贴的四级真题文本严格整理为纯 JSON（不要输出任何多余解释或 markdown 标记）。',
  'JSON 字段格式如下：',
  '{',
  '  "title": "真题标题（中文简要归纳，如：2023年12月四级阅读 · 主题）",',
  '  "paperType": "reading 或 banked_cloze（若原文为10个编号空格配A-O 15个备选词的选词填空则填 banked_cloze，否则填 reading）",',
  '  "paragraphs": [{ "id": "p1", "text": "第一段完整英文原文（若是选词填空，请保留 [26]、[27] 等编号方括号占位符）" }],',
  '  "wordBank": [',
  '    { "label": "A", "word": "单词", "pos": "n./v./adj./adv.", "meaning": "简洁中文义" }',
  '  ],',
  '  "questions": [',
  '    {',
  '      "number": 1,',
  '      "stem": "题干英文（选词填空可填 Blank [26]）",',
  '      "options": [',
  '        { "label": "A", "text": "选项A" },',
  '        { "label": "B", "text": "选项B" }',
  '      ],',
  '      "answer": "A",',
  '      "explanation": "简体中文解析，包含原文定位句与同义替换或词性语法分析"',
  '    }',
  '  ],',
  '  "collocations": [',
  '    {',
  '      "paraId": "p1",',
  '      "phrase": "必须与对应段落原文一字不差匹配的英文固定搭配短语",',
  '      "meaning": "简洁中文释义",',
  '      "examTip": "四级常考用法或同义替换（中文）"',
  '    }',
  '  ]',
  '}',
  '要求：1) paragraphs 按原文分段依次编号 p1, p2...，保留完整英文原文不得改写；',
  '2) 若原文未附带答案，请根据文章自行严谨作答并给出简体中文解析；若原文未附题目，questions 可返回空数组；',
  '3) 若为 reading 题，questions 含 A-D 四个选项；若为 banked_cloze，wordBank 填 A-O 备选词并标注词性，questions 按题号 26-35 返回答案（A-O）；',
  '4) collocations 提取 6~15 个全文最值得积累的四级高频动词短语/介词搭配，phrase 必须在对应段落原文中真实出现。',
].join('\n');

export const DEFAULT_WORD_CONTEXT_PROMPT = [
  '你是大学英语四级（CET-4）阅读名师。请结合给定英文原句，用简体中文精准解析目标单词。',
  '严格只返回纯 JSON，格式如下：',
  '{',
  '  "word": "目标词原型或原文形式",',
  '  "phonetic": "/音标/",',
  '  "pos": "当前句中的词性，如 v. / n. / adj.",',
  '  "contextMeaning": "该词在当前句语境下最贴切的简体中文释义（简洁精确，15字以内为佳）",',
  '  "commonMeaning": "该词最常见的基础释义",',
  '  "polysemyTip": "若存在熟词僻义或四级阅读陷阱请点明；否则给一条实用记忆/搭配提示",',
  '  "synonyms": ["四级常考英文同义替换词1", "同义替换词2"]',
  '}',
].join('\n');

export const DEFAULT_LONG_SENTENCE_PROMPT = [
  '你是大学英语四级（CET-4）语法与长难句解析专家。请对给定的英文长难句做 X 光结构拆解，全程使用简体中文讲解。',
  '严格只返回纯 JSON，格式如下：',
  '{',
  '  "backbone": {',
  '    "subject": "主语英文片段",',
  '    "verb": "核心谓语动词英文片段",',
  '    "objectOrComplement": "宾语/表语英文片段（若无填无）",',
  '    "summary": "去掉修饰成分后的英文核心主干句"',
  '  },',
  '  "clauses": [',
  '    {',
  '      "text": "句中的关键从句、非谓语或修饰片段（尽量保留原文片段）",',
  '      "role": "语法角色标签（如：主句主干、时间状语从句、定语从句、非谓语作状语、插入语）",',
  '      "color": "从 sky / amber / emerald / rose / purple 五选一",',
  '      "explanation": "该部分在句中的作用与理解切入点（简体中文）"',
  '    }',
  '  ],',
  '  "grammarPoints": ["四级考点标签1（如：which引导非限制性定语从句）", "四级考点标签2"],',
  '  "translation": "通顺自然的直白简体中文翻译"',
  '}',
].join('\n');

const VALID_TAG_COLORS = new Set<SyntaxTagColor>(['sky', 'amber', 'emerald', 'rose', 'purple']);

export function hashText(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(16)}_${input.length}`;
}

export function buildAiCacheKey(
  type: 'word' | 'sentence' | 'paper' | 'synonyms',
  target: string,
  sentenceOrText: string
): string {
  return `${type}:${target.trim().toLowerCase()}:${hashText(sentenceOrText.trim())}`;
}

/**
 * 容错提取 LLM 返回文本中的 JSON（自动剥离 markdown 代码块围栏与前后说明文字）
 */
export function parseAiJsonResponse<T>(rawContent: string): T {
  const cleaned = rawContent
    .trim()
    .replace(/^```(?:json|JSON)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const slice = cleaned.slice(firstBrace, lastBrace + 1);
      return JSON.parse(slice) as T;
    }
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const slice = cleaned.slice(firstBracket, lastBracket + 1);
      return JSON.parse(slice) as T;
    }
    throw new Error('AI 返回内容不是有效 JSON 格式，请重试。');
  }
}

interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

async function resolveSettings(override?: AppSettings): Promise<AppSettings> {
  if (override) return override;
  return loadAppSettings();
}

async function callChatCompletion(
  messages: ChatMessage[],
  settingsOverride?: AppSettings
): Promise<string> {
  const settings = await resolveSettings(settingsOverride);
  const apiKey = settings.apiKey.trim();
  if (!apiKey) {
    throw new MissingApiKeyError();
  }

  const baseUrl = (settings.apiBaseUrl.trim() || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const model = settings.apiModel.trim() || 'deepseek-chat';
  const endpoint = `${baseUrl}/chat/completions`;

  const doFetch = async (withResponseFormat: boolean) => {
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: 0.2,
    };
    if (withResponseFormat) {
      body.response_format = { type: 'json_object' };
    }

    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
  };

  let res = await doFetch(true);
  if (res.status === 400) {
    const text = await res.text();
    if (/response_format/i.test(text)) {
      res = await doFetch(false);
    } else {
      throw new Error(`AI 接口请求失败 (400)：${text.slice(0, 180)}`);
    }
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    if (res.status === 401 || res.status === 403) {
      throw new Error(`API Key 鉴权失败 (${res.status})，请检查设置页密钥或 BaseURL。`);
    }
    throw new Error(`AI 接口返回错误 (${res.status})：${errBody.slice(0, 180) || res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('AI 接口未返回有效文本内容。');
  }
  return content;
}

async function readCache<T>(hash: string): Promise<T | null> {
  const cached = await db.aiCache.get(hash);
  if (!cached) return null;
  try {
    return JSON.parse(cached.payload) as T;
  } catch {
    return null;
  }
}

async function writeCache(hash: string, payload: unknown): Promise<void> {
  await db.aiCache.put({
    hash,
    payload: JSON.stringify(payload),
    createdAt: Date.now(),
  });
}

interface RawParsedPaper {
  title?: string;
  paperType?: string;
  paragraphs?: Array<{ id?: string; text?: string } | string>;
  wordBank?: Array<{ label?: string; word?: string; pos?: string; meaning?: string }>;
  questions?: Array<{
    id?: string;
    number?: number;
    stem?: string;
    options?: Array<{ label?: string; text?: string }>;
    answer?: string;
    explanation?: string;
  }>;
  collocations?: Array<{
    id?: string;
    paraId?: string;
    phrase?: string;
    meaning?: string;
    examTip?: string;
  }>;
}

export interface ParseExamPaperOptions {
  paperTypeHint?: PaperType;
  sourceRef?: string;
}

/**
 * a) 将粘贴/抓取/解析的英语四级真题原文整理为结构化 ExamPaper（支持仔细阅读与选词填空）
 */
export async function parseExamPaper(
  rawText: string,
  settingsOverride?: AppSettings,
  options?: ParseExamPaperOptions
): Promise<ExamPaper> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('请先输入或解析四级真题文本。');
  }

  const settings = await resolveSettings(settingsOverride);
  const customPrompt = settings.customPrompts?.parseExamPaper?.trim();
  const hintKey = `${options?.paperTypeHint ?? 'auto'}:${hashText(customPrompt || 'default')}`;
  const cacheKey = buildAiCacheKey('paper', hintKey, trimmed);
  const cachedPaper = await readCache<RawParsedPaper>(cacheKey);

  let parsed: RawParsedPaper;
  if (cachedPaper) {
    parsed = cachedPaper;
  } else {
    const systemPrompt = customPrompt || DEFAULT_PARSE_PAPER_PROMPT;
    const userPrompt = options?.paperTypeHint
      ? `请按题型「${options.paperTypeHint === 'banked_cloze' ? '选词填空 banked_cloze' : '仔细阅读 reading'}」优先解析：\n\n${trimmed}`
      : trimmed;

    const rawReply = await callChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      settings
    );

    parsed = parseAiJsonResponse<RawParsedPaper>(rawReply);
    await writeCache(cacheKey, parsed);
  }

  const paragraphs = (parsed.paragraphs ?? [])
    .map((p, idx) => {
      const text = typeof p === 'string' ? p.trim() : (p?.text ?? '').trim();
      const id = typeof p === 'object' && p?.id ? p.id : `p${idx + 1}`;
      return { id, text };
    })
    .filter((p) => p.text.length > 0);

  if (paragraphs.length === 0) {
    throw new Error('未能从文本中识别出有效英文段落，请检查导入内容后重试。');
  }

  const wordBank: WordBankItem[] = (parsed.wordBank ?? [])
    .map((wb, idx) => ({
      label: (wb.label?.trim().toUpperCase() || String.fromCharCode(65 + idx)).slice(0, 2),
      word: (wb.word ?? '').trim(),
      pos: (wb.pos ?? '').trim() || 'other',
      meaning: wb.meaning?.trim(),
    }))
    .filter((wb) => wb.word.length > 0);

  const paperType: PaperType =
    options?.paperTypeHint ||
    (parsed.paperType === 'banked_cloze' || wordBank.length >= 10 ? 'banked_cloze' : 'reading');

  const validParaIds = new Set(paragraphs.map((p) => p.id));

  const questions: ExamQuestion[] = (parsed.questions ?? []).map((q, idx) => {
    const rawAns = (q.answer ?? 'A').trim().toUpperCase();
    const answer = rawAns || 'A';

    let options: { label: string; text: string }[];
    if (paperType === 'banked_cloze' && wordBank.length > 0) {
      options = wordBank.map((wb) => ({
        label: wb.label,
        text: `${wb.word}${wb.pos ? ` (${wb.pos})` : ''}`,
      }));
    } else {
      const labels = ['A', 'B', 'C', 'D'];
      options = labels.map((lbl, optIdx) => {
        const found = q.options?.find((o) => o.label?.toUpperCase() === lbl) ?? q.options?.[optIdx];
        return {
          label: lbl,
          text: found?.text?.trim() || `选项 ${lbl}`,
        };
      });
    }

    return {
      id: q.id || `q${idx + 1}`,
      number: typeof q.number === 'number' ? q.number : paperType === 'banked_cloze' ? 26 + idx : idx + 1,
      stem: q.stem?.trim() || (paperType === 'banked_cloze' ? `Blank [${26 + idx}]` : `Question ${idx + 1}`),
      options,
      answer,
      explanation: q.explanation?.trim() || '暂无解析，可结合上下文逻辑与词性判断作答。',
    };
  });

  const collocations: CollocationMark[] = [];
  (parsed.collocations ?? []).forEach((col, idx) => {
    const phrase = col.phrase?.trim();
    const meaning = col.meaning?.trim();
    if (!phrase || !meaning) return;

    let resolvedParaId = col.paraId && validParaIds.has(col.paraId) ? col.paraId : '';
    const lowerPhrase = phrase.toLowerCase();
    const currentPara = paragraphs.find((p) => p.id === resolvedParaId);
    if (!currentPara || !currentPara.text.toLowerCase().includes(lowerPhrase)) {
      const actual = paragraphs.find((p) => p.text.toLowerCase().includes(lowerPhrase));
      if (!actual) return;
      resolvedParaId = actual.id;
    }

    collocations.push({
      id: col.id || `col-${Date.now()}-${idx + 1}`,
      paraId: resolvedParaId,
      phrase,
      meaning,
      examTip: col.examTip?.trim(),
    });
  });

  return {
    id: `paper-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: parsed.title?.trim() || '导入的四级真题阅读',
    createdAt: Date.now(),
    paragraphs,
    questions,
    collocations,
    pinnedNotes: [],
    submitted: false,
    paperType,
    wordBank: wordBank.length > 0 ? wordBank : undefined,
    sourceRef: options?.sourceRef,
  };
}

/**
 * b) 语境深析：结合所在原句解释目标单词的精准中文义、词性、熟词僻义与同义替换
 */
export async function explainWordInContext(
  word: string,
  sentence: string,
  settingsOverride?: AppSettings
): Promise<WordContextExplanation> {
  const settings = await resolveSettings(settingsOverride);
  const customPrompt = settings.customPrompts?.explainWordInContext?.trim();
  const cleanWord = word.trim();
  const cleanSentence = sentence.trim();
  const cacheKey = buildAiCacheKey(
    'word',
    `${cleanWord}:${hashText(customPrompt || 'default')}`,
    cleanSentence
  );
  const cached = await readCache<WordContextExplanation>(cacheKey);
  if (cached) return cached;

  const systemPrompt = customPrompt || DEFAULT_WORD_CONTEXT_PROMPT;

  const rawReply = await callChatCompletion(
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `目标单词：${cleanWord}\n所在完整原句：${cleanSentence}`,
      },
    ],
    settings
  );

  const parsed = parseAiJsonResponse<Partial<WordContextExplanation>>(rawReply);
  const result: WordContextExplanation = {
    word: parsed.word?.trim() || cleanWord,
    phonetic: parsed.phonetic?.trim(),
    pos: parsed.pos?.trim() || '',
    contextMeaning: parsed.contextMeaning?.trim() || '未能提取语境释义',
    commonMeaning: parsed.commonMeaning?.trim(),
    polysemyTip: parsed.polysemyTip?.trim(),
    synonyms: Array.isArray(parsed.synonyms)
      ? parsed.synonyms.map((s) => String(s).trim()).filter(Boolean)
      : [],
  };

  await writeCache(cacheKey, result);
  return result;
}

/**
 * c) 长难句 X 光拆解：输出主干、带彩色标签的从句/修饰片段、四级语法考点与直白中文翻译
 */
export async function analyzeLongSentence(
  sentence: string,
  settingsOverride?: AppSettings
): Promise<SentenceAnalysis> {
  const settings = await resolveSettings(settingsOverride);
  const customPrompt = settings.customPrompts?.analyzeLongSentence?.trim();
  const cleanSentence = sentence.trim();
  const cacheKey = buildAiCacheKey(
    'sentence',
    `xray:${hashText(customPrompt || 'default')}`,
    cleanSentence
  );
  const cached = await readCache<SentenceAnalysis>(cacheKey);
  if (cached) return cached;

  const systemPrompt = customPrompt || DEFAULT_LONG_SENTENCE_PROMPT;

  const rawReply = await callChatCompletion(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `请拆解下面这句四级长难句：\n${cleanSentence}` },
    ],
    settings
  );

  const parsed = parseAiJsonResponse<Partial<SentenceAnalysis>>(rawReply);
  const clauses: SentenceClauseItem[] = Array.isArray(parsed.clauses)
    ? parsed.clauses
        .map((c) => ({
          text: String(c?.text ?? '').trim(),
          role: String(c?.role ?? '语法成分').trim(),
          color: VALID_TAG_COLORS.has(c?.color as SyntaxTagColor)
            ? (c.color as SyntaxTagColor)
            : 'sky',
          explanation: String(c?.explanation ?? '').trim(),
        }))
        .filter((c) => c.text.length > 0)
    : [];

  const result: SentenceAnalysis = {
    sentence: cleanSentence,
    backbone: {
      subject: parsed.backbone?.subject?.trim() || '—',
      verb: parsed.backbone?.verb?.trim() || '—',
      objectOrComplement: parsed.backbone?.objectOrComplement?.trim() || '—',
      summary: parsed.backbone?.summary?.trim() || cleanSentence,
    },
    clauses,
    grammarPoints: Array.isArray(parsed.grammarPoints)
      ? parsed.grammarPoints.map((g) => String(g).trim()).filter(Boolean)
      : [],
    translation: parsed.translation?.trim() || '',
  };

  await writeCache(cacheKey, result);
  return result;
}

/**
 * d) 提取本篇真题「原文表达 ↔ 正确选项同义替换」清单（优化 3）
 */
export async function extractPaperSynonyms(
  paper: ExamPaper,
  settingsOverride?: AppSettings
): Promise<SynonymPair[]> {
  const settings = await resolveSettings(settingsOverride);
  const digestSource = JSON.stringify({
    paragraphs: paper.paragraphs.map((p) => p.text),
    questions: paper.questions.map((q) => ({
      number: q.number,
      stem: q.stem,
      answer: q.answer,
      correctOption: q.options.find((o) => o.label === q.answer)?.text ?? q.answer,
    })),
  });

  const cacheKey = buildAiCacheKey('synonyms', paper.id, digestSource);
  const cached = await readCache<SynonymPair[]>(cacheKey);
  if (cached && cached.length > 0) return cached;

  const systemPrompt = [
    '你是大学英语四级（CET-4）阅读命题与同义替换专家。',
    '请对照文章段落与各题正确选项，提取每道题中最核心的「原文表达 ↔ 正确选项同义替换词/短语」对照表。',
    '严格只返回纯 JSON：',
    '{',
    '  "synonyms": [',
    '    {',
    '      "questionNum": 1,',
    '      "original": "文章原文中的对应英文词句片段",',
    '      "optionWord": "正确选项或题干中的同义替换英文词句",',
    '      "note": "中文简评（如：语义等价/因果同义改写/反义否定替换）"',
    '    }',
    '  ]',
    '}',
  ].join('\n');

  const rawReply = await callChatCompletion(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: digestSource },
    ],
    settings
  );

  const parsed = parseAiJsonResponse<{
    synonyms?: Array<{
      questionNum?: number;
      original?: string;
      optionWord?: string;
      note?: string;
    }>;
  }>(rawReply);

  const result: SynonymPair[] = (parsed.synonyms ?? [])
    .map((item, idx) => ({
      id: `syn-${paper.id}-${idx + 1}`,
      questionNum: typeof item.questionNum === 'number' ? item.questionNum : idx + 1,
      original: String(item.original ?? '').trim(),
      optionWord: String(item.optionWord ?? '').trim(),
      note: String(item.note ?? '').trim() || '同义改写考点',
    }))
    .filter((s) => s.original.length > 0 && s.optionWord.length > 0);

  await writeCache(cacheKey, result);
  return result;
}

interface RawEnrichPaperResponse {
  title?: string;
  questions?: Array<{
    number?: number;
    answer?: string;
    paraId?: string;
    evidenceQuote?: string;
    explanation?: string;
  }>;
  collocations?: Array<{
    id?: string;
    paraId?: string;
    phrase?: string;
    meaning?: string;
    examTip?: string;
  }>;
}

/**
 * 极速增量 AI 补全：不重抄英文段落与题干，仅补全答案、逐题定位段落/定位句与高频固定搭配，速度提升 3-5 倍
 */
export async function enrichPaperWithAi(
  paper: ExamPaper,
  settingsOverride?: AppSettings
): Promise<ExamPaper> {
  const settings = await resolveSettings(settingsOverride);

  const compactInput = [
    `标题：${paper.title}`,
    `题型：${paper.paperType === 'banked_cloze' ? '选词填空 banked_cloze' : '阅读理解 reading'}`,
    '',
    '【正文段落（已编号）】',
    ...paper.paragraphs.map((p) => `[${p.id}] ${p.text}`),
    ...(paper.wordBank && paper.wordBank.length > 0
      ? ['', '【备选词库】', paper.wordBank.map((w) => `${w.label}) ${w.word}`).join('  ')]
      : []),
    '',
    '【题目列表】',
    ...paper.questions.map((q) => {
      const opts =
        paper.paperType === 'banked_cloze'
          ? ''
          : ' | ' + q.options.map((o) => `${o.label}) ${o.text}`).join(' / ');
      return `#${q.number}: ${q.stem}${opts}`;
    }),
  ].join('\n');

  const cacheKey = buildAiCacheKey('paper', `enrich:${paper.paperType ?? 'reading'}`, compactInput);
  let parsed = await readCache<RawEnrichPaperResponse>(cacheKey);

  if (!parsed) {
    const systemPrompt = [
      '你是专注中国大学英语四级（CET-4）真题教研的专家。',
      '原文段落与题干已经结构化完成，请不要重复抄写英文正文和选项，只需严格返回纯 JSON 补全结果：',
      '{',
      '  "title": "精准的真题中文主题标题（保留原有年份/Passage信息）",',
      '  "questions": [',
      '    {',
      '      "number": 46,',
      '      "answer": "A",',
      '      "paraId": "p1",',
      '      "evidenceQuote": "对应段落中最关键的一句或短语原文（保持原样）",',
      '      "explanation": "简洁清晰的简体中文解析，点明定位与同义替换或词性逻辑"',
      '    }',
      '  ],',
      '  "collocations": [',
      '    {',
      '      "paraId": "p1",',
      '      "phrase": "必须与对应段落原文一字不差匹配的英文固定搭配",',
      '      "meaning": "简洁中文义",',
      '      "examTip": "四级常考搭配或替换（中文）"',
      '    }',
      '  ]',
      '}',
      '要求：1) 每道题都必须给出最准确的 answer、对应正文段落 paraId（如 p1）和 evidenceQuote；',
      '2) collocations 提取 6~12 个高频核心动词/介词搭配。',
    ].join('\n');

    const rawReply = await callChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: compactInput },
      ],
      settings
    );

    parsed = parseAiJsonResponse<RawEnrichPaperResponse>(rawReply);
    await writeCache(cacheKey, parsed);
  }

  const validParaIds = new Set(paper.paragraphs.map((p) => p.id));
  const aiQByNum = new Map<number, NonNullable<RawEnrichPaperResponse['questions']>[number]>();
  for (const q of parsed.questions ?? []) {
    if (typeof q.number === 'number') {
      aiQByNum.set(q.number, q);
    }
  }

  const mergedQuestions: ExamQuestion[] = paper.questions.map((existingQ) => {
    const aiQ = aiQByNum.get(existingQ.number);
    if (!aiQ) return existingQ;

    let resolvedParaId = existingQ.paraId;
    let resolvedQuote = existingQ.evidenceQuote;
    let resolvedSource = existingQ.paraMatchSource;

    // 若用户未手动固定段落，采用 AI 的精确段落定位
    if (resolvedSource !== 'manual') {
      if (aiQ.paraId && validParaIds.has(aiQ.paraId)) {
        resolvedParaId = aiQ.paraId;
        resolvedSource = 'ai';
      } else if (aiQ.evidenceQuote?.trim()) {
        const qLower = aiQ.evidenceQuote.trim().toLowerCase();
        const foundPara = paper.paragraphs.find((p) => p.text.toLowerCase().includes(qLower));
        if (foundPara) {
          resolvedParaId = foundPara.id;
          resolvedSource = 'ai';
        }
      }
      if (aiQ.evidenceQuote?.trim()) {
        resolvedQuote = aiQ.evidenceQuote.trim();
      }
    }

    return {
      ...existingQ,
      answer: existingQ.answer || aiQ.answer?.trim().toUpperCase() || existingQ.answer,
      explanation: existingQ.explanation || aiQ.explanation?.trim() || existingQ.explanation,
      paraId: resolvedParaId,
      evidenceQuote: resolvedQuote,
      paraMatchSource: resolvedSource,
    };
  });

  const existingColKeys = new Set(paper.collocations.map((c) => c.phrase.trim().toLowerCase()));
  const mergedCollocations: CollocationMark[] = [...paper.collocations];

  (parsed.collocations ?? []).forEach((col, idx) => {
    const phrase = col.phrase?.trim();
    const meaning = col.meaning?.trim();
    if (!phrase || !meaning) return;
    const lowerPhrase = phrase.toLowerCase();
    if (existingColKeys.has(lowerPhrase)) return;

    let resolvedParaId = col.paraId && validParaIds.has(col.paraId) ? col.paraId : '';
    const currentPara = paper.paragraphs.find((p) => p.id === resolvedParaId);
    if (!currentPara || !currentPara.text.toLowerCase().includes(lowerPhrase)) {
      const actual = paper.paragraphs.find((p) => p.text.toLowerCase().includes(lowerPhrase));
      if (!actual) return;
      resolvedParaId = actual.id;
    }

    existingColKeys.add(lowerPhrase);
    mergedCollocations.push({
      id: col.id || `col-${Date.now()}-${idx + 1}`,
      paraId: resolvedParaId,
      phrase,
      meaning,
      examTip: col.examTip?.trim(),
    });
  });

  return {
    ...paper,
    title: parsed.title?.trim() || paper.title,
    questions: mergedQuestions,
    collocations: mergedCollocations,
    aiStatus: 'ready',
  };
}

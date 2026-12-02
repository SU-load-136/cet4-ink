export type MasteryLevel = 1 | 2 | 3; // 1=陌生, 2=眼熟, 3=已掌握

export interface CollocationMark {
  id: string;
  paraId: string;
  phrase: string; // 原文中的固定搭配短语
  meaning: string; // 中文释义
  examTip?: string; // 四级考点或同义替换
}

export interface PinnedNote {
  id: string;
  paraId: string;
  type: 'word' | 'sentence';
  targetKey: string; // 单词位置标识或句子索引
  title: string; // 单词或原句预览
  content: string; // 极简释义或序列化语法拆解
  collapsed?: boolean;
}

export interface ExamQuestion {
  id: string;
  number: number;
  stem: string;
  options: { label: string; text: string }[]; // 支持 A-D 与选词填空 A-O
  answer: string;
  explanation: string;
  userChoice?: string;
  userReason?: string; // 逐题精做定位依据
  sectionId?: string; // 所属短文分区 ID
  paraId?: string; // 对应的原文段落 ID（如 p2）
  evidenceQuote?: string; // 对应的原文定位句或短语
  paraMatchSource?: 'auto' | 'ai' | 'manual';
}

export interface ExamParagraph {
  id: string;
  text: string;
  sectionId?: string; // 多篇合卷时的短文分区 ID
  sectionTitle?: string;
}

export interface PaperSection {
  id: string;
  title: string;
  paperType: PaperType;
  questionNumbers: number[];
  paraIds: string[];
}

export type PaperType = 'reading' | 'banked_cloze';

export interface WordBankItem {
  label: string; // A-O
  word: string;
  pos: string; // n. / v. / adj. / adv. 等
  meaning?: string;
}

export interface SynonymPair {
  id: string;
  original: string;
  optionWord: string;
  questionNum: number;
  note: string;
}

export interface ExamPaper {
  id: string;
  title: string;
  createdAt: number;
  paragraphs: ExamParagraph[];
  questions: ExamQuestion[];
  collocations: CollocationMark[];
  pinnedNotes: PinnedNote[];
  submitted?: boolean;
  paperType?: PaperType;
  wordBank?: WordBankItem[];
  synonyms?: SynonymPair[];
  sourceRef?: string; // 如 online repo 文件路径，用于书架标注已导入
  sections?: PaperSection[]; // 短文与题号分区元数据
  aiStatus?: 'local_only' | 'enriching' | 'ready'; // 本地秒开导入后的 AI 补全状态
}

export interface InkStroke {
  id: string;
  paperId: string;
  paraId: string;
  tool: 'pen' | 'highlighter';
  color: string;
  size: number;
  points: [number, number, number][]; // [xLogic, yLogic, pressure]
  createdAt: number;
}

export interface VocabItem {
  key: string; // 主键：小写单词或搭配
  type: 'word' | 'collocation';
  level: MasteryLevel;
  phonetic?: string;
  basicMeaning: string;
  aiNotes?: string;
  contexts: { paperId: string; sentence: string }[];
  updatedAt: number;
}

export interface AiCacheItem {
  hash: string; // 主键：type:target:sentenceHash
  payload: string; // JSON 字符串
  createdAt: number;
}

export interface SettingItem {
  key: string;
  value: unknown;
}

export type PaperTheme = 'white' | 'sepia' | 'night';
export type StudyMode = 'exam' | 'review';
export type DrawTool = 'pen' | 'highlighter' | 'eraser';
export type DrawerTab = 'answer' | 'ai' | 'vocab';

export interface CustomAiPrompts {
  parseExamPaper?: string;
  explainWordInContext?: string;
  analyzeLongSentence?: string;
}

export interface AppSettings {
  apiBaseUrl: string;
  apiKey: string;
  apiModel: string;
  paperTheme: PaperTheme;
  zoom: number;
  allowFingerDraw: boolean;
  // 优化 2：平板手写手感参数
  palmCooldownMs: number;
  palmSizeThreshold: number;
  penSize: number;
  highlighterSize: number;
  forceSimulatePressure: boolean;
  stylusOnlyMode: boolean;
  // 优化 1 & 2：在线真题书架镜像与自定义 Prompt
  onlineRepo: string;
  githubMirrorPrefix: string;
  customPrompts?: CustomAiPrompts;
}

export interface DictEntry {
  word: string;
  phonetic: string;
  meaning: string;
  pos?: string;
}

export interface WordContextExplanation {
  word: string;
  phonetic?: string;
  pos: string;
  contextMeaning: string; // 当前句子语境下的精准中文义
  commonMeaning?: string; // 常见基础义
  polysemyTip?: string; // 熟词僻义或四级考点提示
  synonyms: string[]; // 四级常考同义替换
}

export type SyntaxTagColor = 'sky' | 'amber' | 'emerald' | 'rose' | 'purple';

export interface SentenceClauseItem {
  text: string; // 原句中的语法片段
  role: string; // 语法角色
  color: SyntaxTagColor;
  explanation: string; // 中文简要解析
}

export interface SentenceAnalysis {
  sentence: string;
  backbone: {
    subject: string;
    verb: string;
    objectOrComplement: string;
    summary: string; // 提炼后的英文主干句
  };
  clauses: SentenceClauseItem[];
  grammarPoints: string[]; // 四级语法考点标签
  translation: string; // 直白中文翻译
}

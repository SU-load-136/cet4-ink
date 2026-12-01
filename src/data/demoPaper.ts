import type { ExamPaper } from '../types';

export const DEMO_PAPER_ID = 'demo-cet4-digital-reading-2024';

export const DEMO_PAPER: ExamPaper = {
  id: DEMO_PAPER_ID,
  title: '【内置真题示例】CET-4 仔细阅读 · 数字阅读时代的深度专注',
  createdAt: 1733000000000,
  paragraphs: [
    {
      id: 'p1',
      text: "In recent years, smartphones and tablets have transformed how college students consume academic material, with digital screens estimated to account for more than half of their daily reading time. While online platforms offer instant access to vast databases, researchers warn that students who rely on quick summaries often struggle when confronted with dense journal articles. This shift in reading habits, which encourages rapid scrolling rather than sustained reflection, has gradually weakened readers' patience for complex arguments.",
    },
    {
      id: 'p2',
      text: 'A growing body of evidence suggests that comprehension gaps between print and digital media can be attributed to shallow cognitive processing rather than poor eyesight. In terms of factual recall, participants reading on paper consistently outperformed screen readers, especially when asked to reconstruct the logical sequence of events. Psychologists note that readers rarely pay attention to spatial cues on a glowing screen, whereas physical pages provide fixed landmarks that help the brain organize key ideas.',
    },
    {
      id: 'p3',
      text: 'However, digital reading does not inevitably lead to weaker understanding if learners adopt deliberate study strategies. Taking handwritten notes in the margins and underlining vital clauses can significantly contribute to deeper memory retention, because physical movement activates motor pathways linked to comprehension. Moreover, difficulties that result from unfamiliar vocabulary can be reduced when students pause to make sense of tricky expressions within their surrounding context instead of immediately switching to another app.',
    },
    {
      id: 'p4',
      text: 'Therefore, educators argue that universities should help students cope with information overload by teaching active annotation skills rather than banning tablets from classrooms. When learners take advantage of stylus-based note-taking combined with structured grammar review, digital tools can actually play a vital role in building academic literacy. Ultimately, mastering thoughtful reading habits enables young adults to turn endless streams of online text into lasting knowledge.',
    },
  ],
  collocations: [
    {
      id: 'col-1',
      paraId: 'p1',
      phrase: 'account for',
      meaning: '占（比例）；解释（原因）',
      examTip: '四级阅读高频短语，常与比例数字连用，等价于 make up / explain。',
    },
    {
      id: 'col-2',
      paraId: 'p1',
      phrase: 'rely on',
      meaning: '依赖，依靠',
      examTip: '常与 depend on / count on 构成同义替换。',
    },
    {
      id: 'col-3',
      paraId: 'p2',
      phrase: 'be attributed to',
      meaning: '归因于；由……引起',
      examTip: '因果题核心考点，等价于 result from / be caused by / owe to。',
    },
    {
      id: 'col-4',
      paraId: 'p2',
      phrase: 'In terms of',
      meaning: '就……而言；在……方面',
      examTip: '常置于句首引出比较维度，等价于 regarding / with respect to。',
    },
    {
      id: 'col-5',
      paraId: 'p2',
      phrase: 'pay attention to',
      meaning: '注意，留意',
      examTip: '介词 to 后接名词或动名词，常考与 focus on 的替换。',
    },
    {
      id: 'col-6',
      paraId: 'p3',
      phrase: 'contribute to',
      meaning: '有助于；促成；导致',
      examTip: '注意 to 为介词；在阅读中既可表积极“促进”，也可表“导致”。',
    },
    {
      id: 'col-7',
      paraId: 'p3',
      phrase: 'result from',
      meaning: '由……引起；因……而产生',
      examTip: '注意区分 result from（后接原因）与 result in（后接结果）。',
    },
    {
      id: 'col-8',
      paraId: 'p3',
      phrase: 'make sense of',
      meaning: '理解，弄懂',
      examTip: '四级精读高频搭配，等价于 understand / figure out。',
    },
    {
      id: 'col-9',
      paraId: 'p4',
      phrase: 'cope with',
      meaning: '应对，处理（困难或压力）',
      examTip: '等价于 deal with / handle / address。',
    },
    {
      id: 'col-10',
      paraId: 'p4',
      phrase: 'take advantage of',
      meaning: '充分利用',
      examTip: '阅读中常与 make full use of 构成同义替换。',
    },
    {
      id: 'col-11',
      paraId: 'p4',
      phrase: 'play a vital role in',
      meaning: '在……中起至关重要的作用',
      examTip: '主旨态度题与写作高频句型，vital 常替换为 crucial / essential。',
    },
  ],
  questions: [
    {
      id: 'q1',
      number: 1,
      stem: 'Why do many college students struggle with dense journal articles according to Paragraph 1?',
      options: [
        { label: 'A', text: 'They lack access to academic databases on campus.' },
        { label: 'B', text: 'Rapid scrolling and relying on summaries weaken sustained concentration.' },
        { label: 'C', text: 'Digital screens cause severe eye strain during long reading sessions.' },
        { label: 'D', text: 'Journal articles rarely provide clear background explanations.' },
      ],
      answer: 'B',
      explanation:
        '定位第一段第 2–3 句：依赖快速摘要（rely on quick summaries）和快速滑动（rapid scrolling）削弱了持续专注与耐心（weakened readers\' patience）。同义替换：rapid scrolling / rely on quick summaries → weakens sustained concentration。',
    },
    {
      id: 'q2',
      number: 2,
      stem: 'What does research show about readers using printed pages compared with screen readers?',
      options: [
        { label: 'A', text: 'Print readers spend less time reviewing spatial layouts.' },
        { label: 'B', text: 'Print readers perform better at recalling facts and logical order.' },
        { label: 'C', text: 'Screen readers have higher accuracy when organizing complex ideas.' },
        { label: 'D', text: 'Both groups achieve identical results once eyesight is controlled.' },
      ],
      answer: 'B',
      explanation:
        '定位第二段第 2 句：在事实记忆方面（In terms of factual recall），纸质阅读者持续胜过屏幕阅读者（consistently outperformed screen readers），尤其在重构事件逻辑顺序时。同义替换：reconstruct the logical sequence → recalling facts and logical order。',
    },
    {
      id: 'q3',
      number: 3,
      stem: 'The phrase "be attributed to" in Paragraph 2 most likely means ________.',
      options: [
        { label: 'A', text: 'be caused or explained by' },
        { label: 'B', text: 'be separated from' },
        { label: 'C', text: 'be replaced with' },
        { label: 'D', text: 'be ignored by' },
      ],
      answer: 'A',
      explanation:
        '语义推测与固定搭配题。第二段首句指出“纸质与数字媒体的理解差距可以归因于浅层认知加工，而非视力不佳”，因此 be attributed to 意为“由……引起 / 归因于”，对应 A 项 be caused or explained by。',
    },
    {
      id: 'q4',
      number: 4,
      stem: 'How can learners overcome the drawbacks of digital reading according to Paragraph 3?',
      options: [
        { label: 'A', text: 'By switching immediately to vocabulary apps whenever encountering new words.' },
        { label: 'B', text: 'By memorizing isolated word lists before opening a passage.' },
        { label: 'C', text: 'By making handwritten annotations and understanding phrases in context.' },
        { label: 'D', text: 'By avoiding lengthy articles that contain unfamiliar grammar.' },
      ],
      answer: 'C',
      explanation:
        '定位第三段第 2–3 句：在页边手写笔记（Taking handwritten notes in the margins）并借助上下文理解难词表达（make sense of tricky expressions within their surrounding context）有助于加深记忆、减少生词障碍。A 项与原文 instead of immediately switching to another app 相反。',
    },
    {
      id: 'q5',
      number: 5,
      stem: "What is the author's attitude toward using tablets for academic reading?",
      options: [
        { label: 'A', text: 'Tablets should be strictly banned from university classrooms.' },
        { label: 'B', text: 'Digital reading will inevitably replace traditional literacy.' },
        { label: 'C', text: 'Tablets are beneficial when paired with active reading and annotation habits.' },
        { label: 'D', text: 'Educators should stop teaching paper-based reading strategies.' },
      ],
      answer: 'C',
      explanation:
        '定位第四段：作者反对禁用平板（rather than banning tablets），并指出当学生利用手写笔笔记结合结构化语法复盘时，数字工具能在培养学术读写能力中发挥重要作用（play a vital role in building academic literacy）。',
    },
  ],
  pinnedNotes: [],
  submitted: false,
};

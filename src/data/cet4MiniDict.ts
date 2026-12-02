import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { DictEntry } from '../types';

/**
 * 内置轻量英语四级（CET-4）基础词典：
 * - 完整覆盖内置 Demo 真题正文的全部核心词汇
 * - 补充高频四级核心阅读词汇（240+ 词条）
 * - 支持通过 registerExternalDict / loadExternalDictFromJson 接入外部 JSON 词库
 */
const BASE_CET4_DICT: Record<string, Omit<DictEntry, 'word'>> = {
  // === Demo 正文与题干核心词 ===
  recent: { phonetic: '/ˈriːsnt/', meaning: 'adj. 最近的，近来的', pos: 'adj.' },
  year: { phonetic: '/jɪə(r)/', meaning: 'n. 年；年度；年代', pos: 'n.' },
  smartphone: { phonetic: '/ˈsmɑːtfəʊn/', meaning: 'n. 智能手机', pos: 'n.' },
  tablet: { phonetic: '/ˈtæblət/', meaning: 'n. 平板电脑；药片', pos: 'n.' },
  transform: { phonetic: '/trænsˈfɔːm/', meaning: 'v. 使改变形态；使改观，彻底改变', pos: 'v.' },
  college: { phonetic: '/ˈkɒlɪdʒ/', meaning: 'n. 学院；大学', pos: 'n.' },
  student: { phonetic: '/ˈstjuːdnt/', meaning: 'n. 学生；大学生', pos: 'n.' },
  consume: { phonetic: '/kənˈsjuːm/', meaning: 'v. 消耗，消费；阅读/浏览（信息）', pos: 'v.' },
  academic: { phonetic: '/ˌækəˈdemɪk/', meaning: 'adj. 学术的；教学的', pos: 'adj.' },
  material: { phonetic: '/məˈtɪəriəl/', meaning: 'n. 材料，资料；adj. 物质的', pos: 'n./adj.' },
  digital: { phonetic: '/ˈdɪdʒɪtl/', meaning: 'adj. 数字的，数码的', pos: 'adj.' },
  screen: { phonetic: '/skriːn/', meaning: 'n. 屏幕；银幕；v. 筛选', pos: 'n./v.' },
  estimate: { phonetic: '/ˈestɪmeɪt/', meaning: 'v. 估计，估算；n. 评估', pos: 'v./n.' },
  account: { phonetic: '/əˈkaʊnt/', meaning: 'v. 占（比例）；解释；n. 账户；描述', pos: 'v./n.' },
  half: { phonetic: '/hɑːf/', meaning: 'n./pron. 一半；adj. 一半的', pos: 'n./adj.' },
  daily: { phonetic: '/ˈdeɪli/', meaning: 'adj. 每日的，日常的；adv. 每天', pos: 'adj./adv.' },
  reading: { phonetic: '/ˈriːdɪŋ/', meaning: 'n. 阅读；读物；理解', pos: 'n.' },
  read: { phonetic: '/riːd/', meaning: 'v. 阅读，朗读；理解', pos: 'v.' },
  time: { phonetic: '/taɪm/', meaning: 'n. 时间；次数；时代', pos: 'n.' },
  online: { phonetic: '/ˌɒnˈlaɪn/', meaning: 'adj. 在线的，网上的；adv. 在线地', pos: 'adj./adv.' },
  platform: { phonetic: '/ˈplætfɔːm/', meaning: 'n. 平台；站台；纲领', pos: 'n.' },
  offer: { phonetic: '/ˈɒfə(r)/', meaning: 'v. 提供；主动提出；n. 提议', pos: 'v./n.' },
  instant: { phonetic: '/ˈɪnstənt/', meaning: 'adj. 即时的，立刻的；n. 瞬间', pos: 'adj./n.' },
  access: { phonetic: '/ˈækses/', meaning: 'n. 接近，获取途径；v. 访问，获取', pos: 'n./v.' },
  vast: { phonetic: '/vɑːst/', meaning: 'adj. 巨大的，辽阔的，海量的', pos: 'adj.' },
  database: { phonetic: '/ˈdeɪtəbeɪs/', meaning: 'n. 数据库，资料库', pos: 'n.' },
  researcher: { phonetic: '/rɪˈsɜːtʃə(r)/', meaning: 'n. 研究员，调查者', pos: 'n.' },
  research: { phonetic: '/rɪˈsɜːtʃ/', meaning: 'n./v. 研究，调查', pos: 'n./v.' },
  warn: { phonetic: '/wɔːn/', meaning: 'v. 警告，提醒注意', pos: 'v.' },
  rely: { phonetic: '/rɪˈlaɪ/', meaning: 'v. 依赖，依靠；信赖', pos: 'v.' },
  quick: { phonetic: '/kwɪk/', meaning: 'adj. 快的，迅速的', pos: 'adj.' },
  summary: { phonetic: '/ˈsʌməri/', meaning: 'n. 摘要，概要；adj. 概括的', pos: 'n./adj.' },
  often: { phonetic: '/ˈɒfn/', meaning: 'adv. 经常，常常', pos: 'adv.' },
  struggle: { phonetic: '/ˈstrʌɡl/', meaning: 'v./n. 挣扎，苦苦应对；奋斗', pos: 'v./n.' },
  confront: { phonetic: '/kənˈfrʌnt/', meaning: 'v. 面对，面临；正视', pos: 'v.' },
  dense: { phonetic: '/dens/', meaning: 'adj. 密集的；内容晦涩难懂的', pos: 'adj.' },
  journal: { phonetic: '/ˈdʒɜːnl/', meaning: 'n. 期刊，杂志；日志', pos: 'n.' },
  article: { phonetic: '/ˈɑːtɪkl/', meaning: 'n. 文章，论文；物品；冠词', pos: 'n.' },
  shift: { phonetic: '/ʃɪft/', meaning: 'n. 转变，转移；轮班；v. 转移', pos: 'n./v.' },
  habit: { phonetic: '/ˈhæbɪt/', meaning: 'n. 习惯，习性', pos: 'n.' },
  encourage: { phonetic: '/ɪnˈkʌrɪdʒ/', meaning: 'v. 鼓励，激励；助长', pos: 'v.' },
  rapid: { phonetic: '/ˈræpɪd/', meaning: 'adj. 迅速的，快速的', pos: 'adj.' },
  scroll: { phonetic: '/skrəʊl/', meaning: 'v. 滚动（屏幕）；n. 卷轴', pos: 'v./n.' },
  rather: { phonetic: '/ˈrɑːðə(r)/', meaning: 'adv. 相当；宁可，而不是', pos: 'adv.' },
  sustain: { phonetic: '/səˈsteɪn/', meaning: 'v. 维持，保持；承受', pos: 'v.' },
  sustained: { phonetic: '/səˈsteɪnd/', meaning: 'adj. 持续的，持久的', pos: 'adj.' },
  reflection: { phonetic: '/rɪˈflekʃn/', meaning: 'n. 沉思，反思；倒影，反映', pos: 'n.' },
  gradually: { phonetic: '/ˈɡrædʒuəli/', meaning: 'adv. 逐渐地，逐步地', pos: 'adv.' },
  weaken: { phonetic: '/ˈwiːkən/', meaning: 'v. 削弱，减弱；变弱', pos: 'v.' },
  patience: { phonetic: '/ˈpeɪʃns/', meaning: 'n. 耐心，忍耐力', pos: 'n.' },
  complex: { phonetic: '/ˈkɒmpleks/', meaning: 'adj. 复杂的，难懂的；n. 综合体', pos: 'adj./n.' },
  argument: { phonetic: '/ˈɑːɡjumənt/', meaning: 'n. 论点，论据；争论', pos: 'n.' },
  grow: { phonetic: '/ɡrəʊ/', meaning: 'v. 增长；生长；变得', pos: 'v.' },
  growing: { phonetic: '/ˈɡrəʊɪŋ/', meaning: 'adj. 不断增长的，日益增强的', pos: 'adj.' },
  body: { phonetic: '/ˈbɒdi/', meaning: 'n. 身体；大量（a body of）；机构', pos: 'n.' },
  evidence: { phonetic: '/ˈevɪdəns/', meaning: 'n. 证据，证明', pos: 'n.' },
  suggest: { phonetic: '/səˈdʒest/', meaning: 'v. 表明，暗示；建议', pos: 'v.' },
  comprehension: { phonetic: '/ˌkɒmprɪˈhenʃn/', meaning: 'n. 理解，理解力', pos: 'n.' },
  gap: { phonetic: '/ɡæp/', meaning: 'n. 差距，缺口；间隔', pos: 'n.' },
  print: { phonetic: '/prɪnt/', meaning: 'n. 印刷品，纸质版；v. 印刷，打印', pos: 'n./v.' },
  media: { phonetic: '/ˈmiːdiə/', meaning: 'n. 媒体，媒介（medium 的复数）', pos: 'n.' },
  attribute: { phonetic: '/əˈtrɪbjuːt/', meaning: 'v. 把……归因于；n. 属性', pos: 'v./n.' },
  shallow: { phonetic: '/ˈʃæləʊ/', meaning: 'adj. 浅层的，肤浅的；浅的', pos: 'adj.' },
  cognitive: { phonetic: '/ˈkɒɡnətɪv/', meaning: 'adj. 认知的，认识的', pos: 'adj.' },
  process: { phonetic: '/ˈprəʊses/', meaning: 'n. 过程，进程；v. 加工，处理', pos: 'n./v.' },
  processing: { phonetic: '/ˈprəʊsesɪŋ/', meaning: 'n. 信息加工，处理', pos: 'n.' },
  poor: { phonetic: '/pʊə(r)/', meaning: 'adj. 差的，弱的；贫穷的', pos: 'adj.' },
  eyesight: { phonetic: '/ˈaɪsaɪt/', meaning: 'n. 视力，视觉', pos: 'n.' },
  term: { phonetic: '/tɜːm/', meaning: 'n. 术语；学期；方面（in terms of）', pos: 'n.' },
  factual: { phonetic: '/ˈfæktʃuəl/', meaning: 'adj. 事实的，基于事实的', pos: 'adj.' },
  recall: { phonetic: '/rɪˈkɔːl/', meaning: 'v./n. 回忆，记忆；召回', pos: 'v./n.' },
  participant: { phonetic: '/pɑːˈtɪsɪpənt/', meaning: 'n. 参与者，受试者', pos: 'n.' },
  paper: { phonetic: '/ˈpeɪpə(r)/', meaning: 'n. 纸；论文；试卷', pos: 'n.' },
  consistently: { phonetic: '/kənˈsɪstəntli/', meaning: 'adv. 一贯地，始终如一地', pos: 'adv.' },
  outperform: { phonetic: '/ˌaʊtpəˈfɔːm/', meaning: 'v. 胜过，表现优于', pos: 'v.' },
  especially: { phonetic: '/ɪˈspeʃəli/', meaning: 'adv. 尤其，特别', pos: 'adv.' },
  reconstruct: { phonetic: '/ˌriːkənˈstrʌkt/', meaning: 'v. 重建，重构，复原', pos: 'v.' },
  logical: { phonetic: '/ˈlɒdʒɪkl/', meaning: 'adj. 逻辑的，合乎逻辑的', pos: 'adj.' },
  sequence: { phonetic: '/ˈsiːkwəns/', meaning: 'n. 顺序，次序；序列', pos: 'n.' },
  event: { phonetic: '/ɪˈvent/', meaning: 'n. 事件，大事；活动', pos: 'n.' },
  psychologist: { phonetic: '/saɪˈkɒlədʒɪst/', meaning: 'n. 心理学家', pos: 'n.' },
  note: { phonetic: '/nəʊt/', meaning: 'v. 指出，注意到；n. 笔记，注释', pos: 'v./n.' },
  rarely: { phonetic: '/ˈreəli/', meaning: 'adv. 很少，罕见地', pos: 'adv.' },
  attention: { phonetic: '/əˈtenʃn/', meaning: 'n. 注意，注意力', pos: 'n.' },
  spatial: { phonetic: '/ˈspeɪʃl/', meaning: 'adj. 空间的', pos: 'adj.' },
  cue: { phonetic: '/kjuː/', meaning: 'n. 线索，提示，信号', pos: 'n.' },
  glow: { phonetic: '/ɡləʊ/', meaning: 'v. 发光；adj. 发光的（glowing）', pos: 'v.' },
  glowing: { phonetic: '/ˈɡləʊɪŋ/', meaning: 'adj. 发光的；热烈的', pos: 'adj.' },
  whereas: { phonetic: '/ˌweərˈæz/', meaning: 'conj. 然而，鉴于，反之', pos: 'conj.' },
  physical: { phonetic: '/ˈfɪzɪkl/', meaning: 'adj. 实体的，物理的；身体的', pos: 'adj.' },
  page: { phonetic: '/peɪdʒ/', meaning: 'n. 页，页面', pos: 'n.' },
  provide: { phonetic: '/prəˈvaɪd/', meaning: 'v. 提供，供给', pos: 'v.' },
  fixed: { phonetic: '/fɪkst/', meaning: 'adj. 固定的，不变的', pos: 'adj.' },
  landmark: { phonetic: '/ˈlændmɑːk/', meaning: 'n. 地标，标志；定位标记', pos: 'n.' },
  organize: { phonetic: '/ˈɔːɡənaɪz/', meaning: 'v. 组织，整理，规划', pos: 'v.' },
  key: { phonetic: '/kiː/', meaning: 'adj. 关键的；n. 钥匙；答案；键', pos: 'adj./n.' },
  idea: { phonetic: '/aɪˈdɪə/', meaning: 'n. 想法，主意，观点', pos: 'n.' },
  however: { phonetic: '/haʊˈevə(r)/', meaning: 'adv. 然而，不过', pos: 'adv.' },
  inevitably: { phonetic: '/ɪnˈevɪtəbli/', meaning: 'adv. 不可避免地，必然地', pos: 'adv.' },
  lead: { phonetic: '/liːd/', meaning: 'v. 导致（lead to）；引导；n. 领先', pos: 'v./n.' },
  weak: { phonetic: '/wiːk/', meaning: 'adj. 虚弱的；薄弱的，不足的', pos: 'adj.' },
  understanding: { phonetic: '/ˌʌndəˈstændɪŋ/', meaning: 'n. 理解，领悟；adj. 通情达理的', pos: 'n./adj.' },
  learner: { phonetic: '/ˈlɜːnə(r)/', meaning: 'n. 学习者', pos: 'n.' },
  adopt: { phonetic: '/əˈdɒpt/', meaning: 'v. 采用，采取；收养', pos: 'v.' },
  deliberate: { phonetic: '/dɪˈlɪbərət/', meaning: 'adj. 有意识的，刻意的；慎重的', pos: 'adj.' },
  strategy: { phonetic: '/ˈstrætədʒi/', meaning: 'n. 策略，战略，方法', pos: 'n.' },
  handwritten: { phonetic: '/ˌhændˈrɪtn/', meaning: 'adj. 手写的', pos: 'adj.' },
  margin: { phonetic: '/ˈmɑːdʒɪn/', meaning: 'n. 页边空白；边缘；利润空间', pos: 'n.' },
  underline: { phonetic: '/ˌʌndəˈlaɪn/', meaning: 'v. 在……下划线；强调', pos: 'v.' },
  vital: { phonetic: '/ˈvaɪtl/', meaning: 'adj. 至关重要的，必不可少的', pos: 'adj.' },
  clause: { phonetic: '/klɔːz/', meaning: 'n. 从句，分句；条款', pos: 'n.' },
  significantly: { phonetic: '/sɪɡˈnɪfɪkəntli/', meaning: 'adv. 显著地，明显地', pos: 'adv.' },
  contribute: { phonetic: '/kənˈtrɪbjuːt/', meaning: 'v. 有助于，促成；贡献', pos: 'v.' },
  deep: { phonetic: '/diːp/', meaning: 'adj. 深的，深入的；adv. 深深地', pos: 'adj./adv.' },
  memory: { phonetic: '/ˈmeməri/', meaning: 'n. 记忆，记忆力；回忆', pos: 'n.' },
  retention: { phonetic: '/rɪˈtenʃn/', meaning: 'n. 记忆保持，留存；保留', pos: 'n.' },
  because: { phonetic: '/bɪˈkɒz/', meaning: 'conj. 因为', pos: 'conj.' },
  movement: { phonetic: '/ˈmuːvmənt/', meaning: 'n. 运动，动作；活动', pos: 'n.' },
  activate: { phonetic: '/ˈæktɪveɪt/', meaning: 'v. 激活，触发，使活跃', pos: 'v.' },
  motor: { phonetic: '/ˈməʊtə(r)/', meaning: 'adj. 运动神经的，肌肉运动的；n. 马达', pos: 'adj./n.' },
  pathway: { phonetic: '/ˈpɑːθweɪ/', meaning: 'n. 路径，神经通路', pos: 'n.' },
  link: { phonetic: '/lɪŋk/', meaning: 'v. 联系，连接；n. 链接，关联', pos: 'v./n.' },
  moreover: { phonetic: '/mɔːrˈəʊvə(r)/', meaning: 'adv. 此外，而且', pos: 'adv.' },
  difficulty: { phonetic: '/ˈdɪfɪkəlti/', meaning: 'n. 困难，难题', pos: 'n.' },
  result: { phonetic: '/rɪˈzʌlt/', meaning: 'v. 起因于（result from）；n. 结果', pos: 'v./n.' },
  unfamiliar: { phonetic: '/ˌʌnfəˈmɪliə(r)/', meaning: 'adj. 不熟悉的，陌生的', pos: 'adj.' },
  vocabulary: { phonetic: '/vəˈkæbjələri/', meaning: 'n. 词汇，词汇量', pos: 'n.' },
  reduce: { phonetic: '/rɪˈdjuːs/', meaning: 'v. 减少，降低，减轻', pos: 'v.' },
  pause: { phonetic: '/pɔːz/', meaning: 'v./n. 暂停，停顿', pos: 'v./n.' },
  sense: { phonetic: '/sens/', meaning: 'n. 意义，感觉；v. 察觉', pos: 'n./v.' },
  tricky: { phonetic: '/ˈtrɪki/', meaning: 'adj. 棘手的，难处理的', pos: 'adj.' },
  expression: { phonetic: '/ɪkˈspreʃn/', meaning: 'n. 表达，词组；表情', pos: 'n.' },
  surrounding: { phonetic: '/səˈraʊndɪŋ/', meaning: 'adj. 周围的，附近的', pos: 'adj.' },
  context: { phonetic: '/ˈkɒntekst/', meaning: 'n. 上下文，语境，背景', pos: 'n.' },
  instead: { phonetic: '/ɪnˈsted/', meaning: 'adv. 反而，代替（instead of 而不是）', pos: 'adv.' },
  immediately: { phonetic: '/ɪˈmiːdiətli/', meaning: 'adv. 立即，马上', pos: 'adv.' },
  switch: { phonetic: '/swɪtʃ/', meaning: 'v. 切换，转变；n. 开关', pos: 'v./n.' },
  therefore: { phonetic: '/ˈðeəfɔː(r)/', meaning: 'adv. 因此，所以', pos: 'adv.' },
  educator: { phonetic: '/ˈedʒukeɪtə(r)/', meaning: 'n. 教育工作者，教育家', pos: 'n.' },
  argue: { phonetic: '/ˈɑːɡjuː/', meaning: 'v. 主张，论证；争论', pos: 'v.' },
  university: { phonetic: '/ˌjuːnɪˈvɜːsəti/', meaning: 'n. 大学', pos: 'n.' },
  cope: { phonetic: '/kəʊp/', meaning: 'v. 对付，应对（cope with）', pos: 'v.' },
  information: { phonetic: '/ˌɪnfəˈmeɪʃn/', meaning: 'n. 信息，资料', pos: 'n.' },
  overload: { phonetic: '/ˌəʊvəˈləʊd/', meaning: 'n. 过载，超负荷；v. 使超载', pos: 'n./v.' },
  teach: { phonetic: '/tiːtʃ/', meaning: 'v. 教，教授，教导', pos: 'v.' },
  active: { phonetic: '/ˈæktɪv/', meaning: 'adj. 主动的，积极的，活跃的', pos: 'adj.' },
  annotation: { phonetic: '/ˌænəˈteɪʃn/', meaning: 'n. 批注，注释，注解', pos: 'n.' },
  skill: { phonetic: '/skɪl/', meaning: 'n. 技能，技巧', pos: 'n.' },
  ban: { phonetic: '/bæn/', meaning: 'v. 禁止，取缔；n. 禁令', pos: 'v./n.' },
  classroom: { phonetic: '/ˈklɑːsruːm/', meaning: 'n. 教室，课堂', pos: 'n.' },
  advantage: { phonetic: '/ədˈvɑːntɪdʒ/', meaning: 'n. 优势，益处；利用（take advantage of）', pos: 'n.' },
  stylus: { phonetic: '/ˈstaɪləs/', meaning: 'n. 触控笔，手写笔', pos: 'n.' },
  note_taking: { phonetic: '/ˈnəʊtˌteɪkɪŋ/', meaning: 'n. 记笔记', pos: 'n.' },
  combine: { phonetic: '/kəmˈbaɪn/', meaning: 'v. 结合，联合，兼备', pos: 'v.' },
  structured: { phonetic: '/ˈstrʌktʃəd/', meaning: 'adj. 有结构的，系统化的', pos: 'adj.' },
  grammar: { phonetic: '/ˈɡræmə(r)/', meaning: 'n. 语法', pos: 'n.' },
  review: { phonetic: '/rɪˈvjuː/', meaning: 'n./v. 复习，复盘，回顾；评论', pos: 'n./v.' },
  tool: { phonetic: '/tuːl/', meaning: 'n. 工具，手段', pos: 'n.' },
  actually: { phonetic: '/ˈæktʃuəli/', meaning: 'adv. 实际上，事实上', pos: 'adv.' },
  role: { phonetic: '/rəʊl/', meaning: 'n. 作用，角色', pos: 'n.' },
  build: { phonetic: '/bɪld/', meaning: 'v. 建立，培养，构建', pos: 'v.' },
  literacy: { phonetic: '/ˈlɪtərəsi/', meaning: 'n. 读写能力，文化素养', pos: 'n.' },
  ultimately: { phonetic: '/ˈʌltɪmətli/', meaning: 'adv. 最终，归根结底', pos: 'adv.' },
  master: { phonetic: '/ˈmɑːstə(r)/', meaning: 'v. 掌握，精通；n. 硕士；大师', pos: 'v./n.' },
  thoughtful: { phonetic: '/ˈθɔːtfl/', meaning: 'adj. 深思熟虑的；体贴的', pos: 'adj.' },
  enable: { phonetic: '/ɪˈneɪbl/', meaning: 'v. 使能够，使成为可能', pos: 'v.' },
  young: { phonetic: '/jʌŋ/', meaning: 'adj. 年轻的', pos: 'adj.' },
  adult: { phonetic: '/ˈædʌlt/', meaning: 'n. 成年人；adj. 成年的', pos: 'n./adj.' },
  turn: { phonetic: '/tɜːn/', meaning: 'v. 转变，变成；转向', pos: 'v.' },
  endless: { phonetic: '/ˈendləs/', meaning: 'adj. 无止境的，无穷的', pos: 'adj.' },
  stream: { phonetic: '/striːm/', meaning: 'n. 信息流，溪流；v. 流动', pos: 'n./v.' },
  lasting: { phonetic: '/ˈlɑːstɪŋ/', meaning: 'adj. 持久的，长久的', pos: 'adj.' },
  knowledge: { phonetic: '/ˈnɒlɪdʒ/', meaning: 'n. 知识，学问，了解', pos: 'n.' },

  // === 补齐 Demo 原文常用实词与基础结构词 ===
  reader: { phonetic: '/ˈriːdə(r)/', meaning: 'n. 读者；阅读器', pos: 'n.' },
  ask: { phonetic: '/ɑːsk/', meaning: 'v. 询问；要求', pos: 'v.' },
  pay: { phonetic: '/peɪ/', meaning: 'v. 付出，给予（注意）；支付', pos: 'v.' },
  help: { phonetic: '/help/', meaning: 'v./n. 帮助，有助于', pos: 'v./n.' },
  brain: { phonetic: '/breɪn/', meaning: 'n. 大脑，脑力', pos: 'n.' },
  study: { phonetic: '/ˈstʌdi/', meaning: 'n./v. 学习，研究', pos: 'n./v.' },
  take: { phonetic: '/teɪk/', meaning: 'v. 采取；利用；花费', pos: 'v.' },
  make: { phonetic: '/meɪk/', meaning: 'v. 制造；使得；构成（make sense of 理解）', pos: 'v.' },
  within: { phonetic: '/wɪˈðɪn/', meaning: 'prep. 在……之内', pos: 'prep.' },
  another: { phonetic: '/əˈnʌðə(r)/', meaning: 'adj./pron. 另一个，又一', pos: 'adj./pron.' },
  app: { phonetic: '/æp/', meaning: 'n. 应用程序（application 简称）', pos: 'n.' },
  stylus_based: { phonetic: '/ˈstaɪləs beɪst/', meaning: 'adj. 基于触控笔的', pos: 'adj.' },
  play: { phonetic: '/pleɪ/', meaning: 'v. 发挥（作用）；玩；演奏', pos: 'v.' },
  text: { phonetic: '/tekst/', meaning: 'n. 文本，课文，正文', pos: 'n.' },
  in: { phonetic: '/ɪn/', meaning: 'prep. 在……里面；在……方面', pos: 'prep.' },
  and: { phonetic: '/ænd/', meaning: 'conj. 和，与，并且', pos: 'conj.' },
  have: { phonetic: '/hæv/', meaning: 'v. 有；aux. 已经（构成完成时）', pos: 'v.' },
  has: { phonetic: '/hæz/', meaning: 'v. 有（have 的第三人称单数）', pos: 'v.' },
  how: { phonetic: '/haʊ/', meaning: 'adv. 如何，怎样', pos: 'adv.' },
  with: { phonetic: '/wɪð/', meaning: 'prep. 随着；具有；用', pos: 'prep.' },
  to: { phonetic: '/tuː/', meaning: 'prep./part. 到，向；不定式符号', pos: 'prep.' },
  for: { phonetic: '/fɔː(r)/', meaning: 'prep. 为了；对于；占（account for）', pos: 'prep.' },
  more: { phonetic: '/mɔː(r)/', meaning: 'adj./adv. 更多的，更', pos: 'adj./adv.' },
  than: { phonetic: '/ðæn/', meaning: 'conj./prep. 比（用于比较）', pos: 'conj.' },
  of: { phonetic: '/ɒv/', meaning: 'prep. ……的；关于', pos: 'prep.' },
  their: { phonetic: '/ðeə(r)/', meaning: 'pron. 他们的，她们的，它们的', pos: 'pron.' },
  while: { phonetic: '/waɪl/', meaning: 'conj. 虽然，尽管；当……时；然而', pos: 'conj.' },
  that: { phonetic: '/ðæt/', meaning: 'pron./conj. 那个；引导定语/宾语从句', pos: 'conj.' },
  who: { phonetic: '/huː/', meaning: 'pron. 谁；引导定语从句（指人）', pos: 'pron.' },
  on: { phonetic: '/ɒn/', meaning: 'prep. 在……上；关于；依靠（rely on）', pos: 'prep.' },
  when: { phonetic: '/wen/', meaning: 'conj./adv. 当……的时候；何时', pos: 'conj.' },
  this: { phonetic: '/ðɪs/', meaning: 'pron./adj. 这，这个', pos: 'pron.' },
  which: { phonetic: '/wɪtʃ/', meaning: 'pron. 哪一个；引导定语从句（指物）', pos: 'pron.' },
  a: { phonetic: '/ə/', meaning: 'art. 一（个，件）', pos: 'art.' },
  the: { phonetic: '/ðə/', meaning: 'art. 这，那（特指）', pos: 'art.' },
  between: { phonetic: '/bɪˈtwiːn/', meaning: 'prep. 在……之间', pos: 'prep.' },
  can: { phonetic: '/kæn/', meaning: 'modal v. 能够，可以', pos: 'v.' },
  be: { phonetic: '/biː/', meaning: 'v. 是；存在；构成被动语态', pos: 'v.' },
  does: { phonetic: '/dʌz/', meaning: 'v. 做；助动词（do 的第三人称单数）', pos: 'v.' },
  not: { phonetic: '/nɒt/', meaning: 'adv. 不，没有', pos: 'adv.' },
  if: { phonetic: '/ɪf/', meaning: 'conj. 如果，假如；是否', pos: 'conj.' },
  from: { phonetic: '/frəm/', meaning: 'prep. 从，来自；由……引起', pos: 'prep.' },
  should: { phonetic: '/ʃʊd/', meaning: 'modal v. 应该，应当', pos: 'v.' },
  by: { phonetic: '/baɪ/', meaning: 'prep. 通过；被；在……旁边', pos: 'prep.' },
  into: { phonetic: '/ˈɪntuː/', meaning: 'prep. 进入，变成', pos: 'prep.' },

  // === 四级阅读题干与选项常用高频词（共补齐 280+ 词条） ===
  attitude: { phonetic: '/ˈætɪtjuːd/', meaning: 'n. 态度，看法', pos: 'n.' },
  author: { phonetic: '/ˈɔːθə(r)/', meaning: 'n. 作者，著作家', pos: 'n.' },
  according: { phonetic: '/əˈkɔːdɪŋ/', meaning: 'prep. 根据，按照（according to）', pos: 'prep.' },
  concentration: { phonetic: '/ˌkɒnsnˈtreɪʃn/', meaning: 'n. 专注，专心；浓度', pos: 'n.' },
  severe: { phonetic: '/sɪˈvɪə(r)/', meaning: 'adj. 严重的，严峻的；严厉的', pos: 'adj.' },
  strain: { phonetic: '/streɪn/', meaning: 'n. 劳损，压力；v. 拉紧', pos: 'n./v.' },
  background: { phonetic: '/ˈbækɡraʊnd/', meaning: 'n. 背景；经历', pos: 'n.' },
  explanation: { phonetic: '/ˌekspləˈneɪʃn/', meaning: 'n. 解释，说明', pos: 'n.' },
  compare: { phonetic: '/kəmˈpeə(r)/', meaning: 'v. 比较，对比', pos: 'v.' },
  layout: { phonetic: '/ˈleɪaʊt/', meaning: 'n. 版面，布局，设计', pos: 'n.' },
  accuracy: { phonetic: '/ˈækjərəsi/', meaning: 'n. 准确性，精确度', pos: 'n.' },
  identical: { phonetic: '/aɪˈdentɪkl/', meaning: 'adj. 完全相同的，同一的', pos: 'adj.' },
  control: { phonetic: '/kənˈtrəʊl/', meaning: 'v./n. 控制，支配', pos: 'v./n.' },
  phrase: { phonetic: '/freɪz/', meaning: 'n. 短语，词组；措辞', pos: 'n.' },
  separate: { phonetic: '/ˈsepəreɪt/', meaning: 'v. 分开，隔离；adj. 单独的', pos: 'v./adj.' },
  replace: { phonetic: '/rɪˈpleɪs/', meaning: 'v. 替换，取代', pos: 'v.' },
  ignore: { phonetic: '/ɪɡˈnɔː(r)/', meaning: 'v. 忽视，忽略', pos: 'v.' },
  overcome: { phonetic: '/ˌəʊvəˈkʌm/', meaning: 'v. 克服，战胜', pos: 'v.' },
  drawback: { phonetic: '/ˈdrɔːbæk/', meaning: 'n. 缺点，不利条件', pos: 'n.' },
  memorize: { phonetic: '/ˈmeməraɪz/', meaning: 'v. 记住，背诵', pos: 'v.' },
  isolate: { phonetic: '/ˈaɪsəleɪt/', meaning: 'v. 孤立，隔离', pos: 'v.' },
  isolated: { phonetic: '/ˈaɪsəleɪtɪd/', meaning: 'adj. 孤立的，零散的', pos: 'adj.' },
  passage: { phonetic: '/ˈpæsɪdʒ/', meaning: 'n. 文章段落，短文；通道', pos: 'n.' },
  avoid: { phonetic: '/əˈvɔɪd/', meaning: 'v. 避免，避开', pos: 'v.' },
  lengthy: { phonetic: '/ˈleŋθi/', meaning: 'adj. 漫长的，冗长的', pos: 'adj.' },
  strictly: { phonetic: '/ˈstrɪktli/', meaning: 'adv. 严格地，严厉地', pos: 'adv.' },
  beneficial: { phonetic: '/ˌbenɪˈfɪʃl/', meaning: 'adj. 有益的，有利的', pos: 'adj.' },
  pair: { phonetic: '/peə(r)/', meaning: 'v. 配对，结合；n. 一对', pos: 'v./n.' },
  traditional: { phonetic: '/trəˈdɪʃənl/', meaning: 'adj. 传统的，惯例的', pos: 'adj.' },
  achieve: { phonetic: '/əˈtʃiːv/', meaning: 'v. 达到，完成，实现', pos: 'v.' },
  address: { phonetic: '/əˈdres/', meaning: 'v. 解决，应对；演说；n. 地址', pos: 'v./n.' },
  affect: { phonetic: '/əˈfekt/', meaning: 'v. 影响；打动', pos: 'v.' },
  allow: { phonetic: '/əˈlaʊ/', meaning: 'v. 允许，准许；使能够', pos: 'v.' },
  alternative: { phonetic: '/ɔːlˈtɜːnətɪv/', meaning: 'n. 替代选择；adj. 可替代的', pos: 'n./adj.' },
  analyze: { phonetic: '/ˈænəlaɪz/', meaning: 'v. 分析，解析', pos: 'v.' },
  approach: { phonetic: '/əˈprəʊtʃ/', meaning: 'n. 方法，途径；v. 接近；处理', pos: 'n./v.' },
  appropriate: { phonetic: '/əˈprəʊpriət/', meaning: 'adj. 适当的，恰当的', pos: 'adj.' },
  assess: { phonetic: '/əˈses/', meaning: 'v. 评估，评价，估算', pos: 'v.' },
  associate: { phonetic: '/əˈsəʊsieɪt/', meaning: 'v. 联想，联系；n. 同伴', pos: 'v./n.' },
  assume: { phonetic: '/əˈsjuːm/', meaning: 'v. 假定，假设；承担', pos: 'v.' },
  available: { phonetic: '/əˈveɪləbl/', meaning: 'adj. 可获得的，可用的', pos: 'adj.' },
  average: { phonetic: '/ˈævərɪdʒ/', meaning: 'n. 平均数；adj. 平均的，普通的', pos: 'n./adj.' },
  aware: { phonetic: '/əˈweə(r)/', meaning: 'adj. 意识到的，知道的', pos: 'adj.' },
  balance: { phonetic: '/ˈbæləns/', meaning: 'n./v. 平衡；权衡', pos: 'n./v.' },
  behavior: { phonetic: '/bɪˈheɪvjə(r)/', meaning: 'n. 行为，举止', pos: 'n.' },
  benefit: { phonetic: '/ˈbenɪfɪt/', meaning: 'n. 益处，好处；v. 受益，有利于', pos: 'n./v.' },
  boost: { phonetic: '/buːst/', meaning: 'v./n. 提高，促进，增强', pos: 'v./n.' },
  capable: { phonetic: '/ˈkeɪpəbl/', meaning: 'adj. 有能力的，能胜任的', pos: 'adj.' },
  challenge: { phonetic: '/ˈtʃælɪndʒ/', meaning: 'n. 挑战；v. 向……挑战，质疑', pos: 'n./v.' },
  characteristic: { phonetic: '/ˌkærəktəˈrɪstɪk/', meaning: 'n. 特征，特点；adj. 特有的', pos: 'n./adj.' },
  claim: { phonetic: '/kleɪm/', meaning: 'v. 声称，宣称；索取；n. 声明', pos: 'v./n.' },
  clarify: { phonetic: '/ˈklærəfaɪ/', meaning: 'v. 澄清，阐明', pos: 'v.' },
  comment: { phonetic: '/ˈkɒment/', meaning: 'n./v. 评论，意见', pos: 'n./v.' },
  communicate: { phonetic: '/kəˈmjuːnɪkeɪt/', meaning: 'v. 交流，沟通；传达', pos: 'v.' },
  concept: { phonetic: '/ˈkɒnsept/', meaning: 'n. 概念，观念', pos: 'n.' },
  concern: { phonetic: '/kənˈsɜːn/', meaning: 'n. 担忧，关心；v. 涉及，使担忧', pos: 'n./v.' },
  conclude: { phonetic: '/kənˈkluːd/', meaning: 'v. 得出结论；结束', pos: 'v.' },
  conclusion: { phonetic: '/kənˈkluːʒn/', meaning: 'n. 结论，推论；结尾', pos: 'n.' },
  condition: { phonetic: '/kənˈdɪʃn/', meaning: 'n. 条件，状况；环境', pos: 'n.' },
  conduct: { phonetic: '/kənˈdʌkt/', meaning: 'v. 进行，实施；引导；n. 行为', pos: 'v./n.' },
  confirm: { phonetic: '/kənˈfɜːm/', meaning: 'v. 证实，确认', pos: 'v.' },
  consequence: { phonetic: '/ˈkɒnsɪkwəns/', meaning: 'n. 后果，结果；重要性', pos: 'n.' },
  considerable: { phonetic: '/kənˈsɪdərəbl/', meaning: 'adj. 相当大的，可观的', pos: 'adj.' },
  constant: { phonetic: '/ˈkɒnstənt/', meaning: 'adj. 持续的，恒定的；n. 常数', pos: 'adj./n.' },
  contrast: { phonetic: '/ˈkɒntrɑːst/', meaning: 'n./v. 对比，对照', pos: 'n./v.' },
  conventional: { phonetic: '/kənˈvenʃənl/', meaning: 'adj. 传统的，常规的', pos: 'adj.' },
  convince: { phonetic: '/kənˈvɪns/', meaning: 'v. 使信服，说服', pos: 'v.' },
  critical: { phonetic: '/ˈkrɪtɪkl/', meaning: 'adj. 关键的；批判性的；严重的', pos: 'adj.' },
  crucial: { phonetic: '/ˈkruːʃl/', meaning: 'adj. 至关重要的，决定性的', pos: 'adj.' },
  decline: { phonetic: '/dɪˈklaɪn/', meaning: 'v./n. 下降，衰退；婉拒', pos: 'v./n.' },
  demonstrate: { phonetic: '/ˈdemənstreɪt/', meaning: 'v. 证明，展示，示范', pos: 'v.' },
  depend: { phonetic: '/dɪˈpend/', meaning: 'v. 取决于，依赖（depend on）', pos: 'v.' },
  derive: { phonetic: '/dɪˈraɪv/', meaning: 'v. 源自，获得（derive from）', pos: 'v.' },
  describe: { phonetic: '/dɪˈskraɪb/', meaning: 'v. 描述，形容', pos: 'v.' },
  determine: { phonetic: '/dɪˈtɜːmɪn/', meaning: 'v. 决定，确定；下决心', pos: 'v.' },
  develop: { phonetic: '/dɪˈveləp/', meaning: 'v. 发展，培养；开发', pos: 'v.' },
  device: { phonetic: '/dɪˈvaɪs/', meaning: 'n. 设备，装置；手段', pos: 'n.' },
  distinct: { phonetic: '/dɪˈstɪŋkt/', meaning: 'adj. 明显的，截然不同的', pos: 'adj.' },
  distinguish: { phonetic: '/dɪˈstɪŋɡwɪʃ/', meaning: 'v. 区分，辨别', pos: 'v.' },
  diverse: { phonetic: '/daɪˈvɜːs/', meaning: 'adj. 多样的，不同的', pos: 'adj.' },
  dominate: { phonetic: '/ˈdɒmɪneɪt/', meaning: 'v. 支配，占主导地位', pos: 'v.' },
  effective: { phonetic: '/ɪˈfektɪv/', meaning: 'adj. 有效的，产生预期效果的', pos: 'adj.' },
  efficient: { phonetic: '/ɪˈfɪʃnt/', meaning: 'adj. 高效的，效率高的', pos: 'adj.' },
  eliminate: { phonetic: '/ɪˈlɪmɪneɪt/', meaning: 'v. 消除，排除，淘汰', pos: 'v.' },
  emerge: { phonetic: '/ɪˈmɜːdʒ/', meaning: 'v. 出现，浮现，兴起', pos: 'v.' },
  emphasize: { phonetic: '/ˈemfəsaɪz/', meaning: 'v. 强调，着重', pos: 'v.' },
  engage: { phonetic: '/ɪnˈɡeɪdʒ/', meaning: 'v. 参与，从事；吸引（注意力）', pos: 'v.' },
  enhance: { phonetic: '/ɪnˈhɑːns/', meaning: 'v. 增强，提高，改善', pos: 'v.' },
  ensure: { phonetic: '/ɪnˈʃʊə(r)/', meaning: 'v. 确保，保证', pos: 'v.' },
  environment: { phonetic: '/ɪnˈvaɪrənmənt/', meaning: 'n. 环境，周围状况', pos: 'n.' },
  essential: { phonetic: '/ɪˈsenʃl/', meaning: 'adj. 必不可少的，本质的', pos: 'adj.' },
  evaluate: { phonetic: '/ɪˈvæljueɪt/', meaning: 'v. 评估，评价', pos: 'v.' },
  eventually: { phonetic: '/ɪˈventʃuəli/', meaning: 'adv. 最终，终于', pos: 'adv.' },
  expand: { phonetic: '/ɪkˈspænd/', meaning: 'v. 扩大，扩展，详述', pos: 'v.' },
  experiment: { phonetic: '/ɪkˈsperɪmənt/', meaning: 'n./v. 实验，试验', pos: 'n./v.' },
  explore: { phonetic: '/ɪkˈsplɔː(r)/', meaning: 'v. 探索，探究，考察', pos: 'v.' },
  expose: { phonetic: '/ɪkˈspəʊz/', meaning: 'v. 暴露，使接触；揭露', pos: 'v.' },
  extensive: { phonetic: '/ɪkˈstensɪv/', meaning: 'adj. 广泛的，大量的', pos: 'adj.' },
  factor: { phonetic: '/ˈfæktə(r)/', meaning: 'n. 因素，要素', pos: 'n.' },
  feature: { phonetic: '/ˈfiːtʃə(r)/', meaning: 'n. 特征，特色；v. 以……为特色', pos: 'n./v.' },
  focus: { phonetic: '/ˈfəʊkəs/', meaning: 'v./n. 聚焦，集中注意力；焦点', pos: 'v./n.' },
  frequently: { phonetic: '/ˈfriːkwəntli/', meaning: 'adv. 频繁地，经常地', pos: 'adv.' },
  function: { phonetic: '/ˈfʌŋkʃn/', meaning: 'n. 功能，作用；v. 运行', pos: 'n./v.' },
  generate: { phonetic: '/ˈdʒenəreɪt/', meaning: 'v. 产生，引起，生成', pos: 'v.' },
  highlight: { phonetic: '/ˈhaɪlaɪt/', meaning: 'v. 突出，强调；n. 亮点', pos: 'v./n.' },
  identify: { phonetic: '/aɪˈdentɪfaɪ/', meaning: 'v. 识别，认出；确定', pos: 'v.' },
  impact: { phonetic: '/ˈɪmpækt/', meaning: 'n./v. 影响，冲击', pos: 'n./v.' },
  implement: { phonetic: '/ˈɪmplɪment/', meaning: 'v. 实施，执行；n. 工具', pos: 'v./n.' },
  imply: { phonetic: '/ɪmˈplaɪ/', meaning: 'v. 暗示，意味', pos: 'v.' },
  improve: { phonetic: '/ɪmˈpruːv/', meaning: 'v. 改善，提高，改进', pos: 'v.' },
  incentive: { phonetic: '/ɪnˈsentɪv/', meaning: 'n. 激励，动机，刺激', pos: 'n.' },
  increase: { phonetic: '/ɪnˈkriːs/', meaning: 'v./n. 增加，增长', pos: 'v./n.' },
  indicate: { phonetic: '/ˈɪndɪkeɪt/', meaning: 'v. 表明，指出，显示', pos: 'v.' },
  individual: { phonetic: '/ˌɪndɪˈvɪdʒuəl/', meaning: 'n. 个人；adj. 个别的，个人的', pos: 'n./adj.' },
  influence: { phonetic: '/ˈɪnfluəns/', meaning: 'n./v. 影响，感化', pos: 'n./v.' },
  initial: { phonetic: '/ɪˈnɪʃl/', meaning: 'adj. 最初的，开始的', pos: 'adj.' },
  insight: { phonetic: '/ˈɪnsaɪt/', meaning: 'n. 洞察力，深刻见解', pos: 'n.' },
  integrate: { phonetic: '/ˈɪntɪɡreɪt/', meaning: 'v. 整合，融入，结合', pos: 'v.' },
  interact: { phonetic: '/ˌɪntərˈækt/', meaning: 'v. 互动，相互作用', pos: 'v.' },
  interpret: { phonetic: '/ɪnˈtɜːprɪt/', meaning: 'v. 解释，理解；口译', pos: 'v.' },
  involve: { phonetic: '/ɪnˈvɒlv/', meaning: 'v. 包含，涉及；使参与', pos: 'v.' },
  issue: { phonetic: '/ˈɪʃuː/', meaning: 'n. 问题，议题；期号；v. 发布', pos: 'n./v.' },
  justify: { phonetic: '/ˈdʒʌstɪfaɪ/', meaning: 'v. 证明……合理，为……辩护', pos: 'v.' },
  lack: { phonetic: '/læk/', meaning: 'v./n. 缺乏，缺少', pos: 'v./n.' },
  limit: { phonetic: '/ˈlɪmɪt/', meaning: 'v./n. 限制，限定；限度', pos: 'v./n.' },
  maintain: { phonetic: '/meɪnˈteɪn/', meaning: 'v. 维持，保持；主张', pos: 'v.' },
  major: { phonetic: '/ˈmeɪdʒə(r)/', meaning: 'adj. 主要的，重大的；n. 专业', pos: 'adj./n.' },
  measure: { phonetic: '/ˈmeʒə(r)/', meaning: 'n. 措施，办法；v. 测量，衡量', pos: 'n./v.' },
  mental: { phonetic: '/ˈmentl/', meaning: 'adj. 心理的，智力的，精神的', pos: 'adj.' },
  method: { phonetic: '/ˈmeθəd/', meaning: 'n. 方法，办法', pos: 'n.' },
  monitor: { phonetic: '/ˈmɒnɪtə(r)/', meaning: 'v. 监控，监测；n. 显示器', pos: 'v./n.' },
  negative: { phonetic: '/ˈneɡətɪv/', meaning: 'adj. 消极的，负面的；否定的', pos: 'adj.' },
  obvious: { phonetic: '/ˈɒbviəs/', meaning: 'adj. 明显的，显而易见的', pos: 'adj.' },
  occur: { phonetic: '/əˈkɜː(r)/', meaning: 'v. 发生，出现；想到', pos: 'v.' },
  opportunity: { phonetic: '/ˌɒpəˈtjuːnəti/', meaning: 'n. 机会，时机', pos: 'n.' },
  outcome: { phonetic: '/ˈaʊtkʌm/', meaning: 'n. 结果，结局，成果', pos: 'n.' },
  overall: { phonetic: '/ˌəʊvərˈɔːl/', meaning: 'adj. 总体的，全面的；adv. 总体上', pos: 'adj./adv.' },
  pattern: { phonetic: '/ˈpætn/', meaning: 'n. 模式，规律；图案', pos: 'n.' },
  perceive: { phonetic: '/pəˈsiːv/', meaning: 'v. 感知，察觉，认为', pos: 'v.' },
  perform: { phonetic: '/pəˈfɔːm/', meaning: 'v. 表现，执行；表演', pos: 'v.' },
  perspective: { phonetic: '/pəˈspektɪv/', meaning: 'n. 视角，观点，看法', pos: 'n.' },
  phenomenon: { phonetic: '/fəˈnɒmɪnən/', meaning: 'n. 现象', pos: 'n.' },
  positive: { phonetic: '/ˈpɒzətɪv/', meaning: 'adj. 积极的，正面的；肯定的', pos: 'adj.' },
  potential: { phonetic: '/pəˈtenʃl/', meaning: 'adj. 潜在的；n. 潜力，潜能', pos: 'adj./n.' },
  practical: { phonetic: '/ˈpræktɪkl/', meaning: 'adj. 实用的，实际的', pos: 'adj.' },
  predict: { phonetic: '/prɪˈdɪkt/', meaning: 'v. 预测，预言', pos: 'v.' },
  prefer: { phonetic: '/prɪˈfɜː(r)/', meaning: 'v. 更喜欢，偏爱', pos: 'v.' },
  primary: { phonetic: '/ˈpraɪməri/', meaning: 'adj. 主要的，首要的；初级的', pos: 'adj.' },
  priority: { phonetic: '/praɪˈɒrəti/', meaning: 'n. 优先事项，重点', pos: 'n.' },
  promote: { phonetic: '/prəˈməʊt/', meaning: 'v. 促进，推动；晋升', pos: 'v.' },
  pursue: { phonetic: '/pəˈsjuː/', meaning: 'v. 追求，从事，追赶', pos: 'v.' },
  quality: { phonetic: '/ˈkwɒləti/', meaning: 'n. 质量，品质，素质', pos: 'n.' },
  range: { phonetic: '/reɪndʒ/', meaning: 'n. 范围，幅度；v. 排列，变化', pos: 'n./v.' },
  react: { phonetic: '/riˈækt/', meaning: 'v. 反应，做出反应', pos: 'v.' },
  recognize: { phonetic: '/ˈrekəɡnaɪz/', meaning: 'v. 认出，识别；承认', pos: 'v.' },
  recommend: { phonetic: '/ˌrekəˈmend/', meaning: 'v. 推荐，建议', pos: 'v.' },
  reflect: { phonetic: '/rɪˈflekt/', meaning: 'v. 反映，反射；反思', pos: 'v.' },
  relevant: { phonetic: '/ˈreləvənt/', meaning: 'adj. 相关的，切题的', pos: 'adj.' },
  require: { phonetic: '/rɪˈkwaɪə(r)/', meaning: 'v. 需要，要求', pos: 'v.' },
  respond: { phonetic: '/rɪˈspɒnd/', meaning: 'v. 回应，答复，作出反应', pos: 'v.' },
  reveal: { phonetic: '/rɪˈviːl/', meaning: 'v. 揭示，透露，显示', pos: 'v.' },
  shift_verb: { phonetic: '/ʃɪft/', meaning: 'v. 转移，改变', pos: 'v.' },
  significant: { phonetic: '/sɪɡˈnɪfɪkənt/', meaning: 'adj. 显著的，重大的，有意义的', pos: 'adj.' },
  similar: { phonetic: '/ˈsɪmələ(r)/', meaning: 'adj. 相似的，类似的', pos: 'adj.' },
  solution: { phonetic: '/səˈluːʃn/', meaning: 'n. 解决办法，答案；溶液', pos: 'n.' },
  source: { phonetic: '/sɔːs/', meaning: 'n. 来源，出处', pos: 'n.' },
  specific: { phonetic: '/spəˈsɪfɪk/', meaning: 'adj. 具体的，特定的', pos: 'adj.' },
  structure: { phonetic: '/ˈstrʌktʃə(r)/', meaning: 'n. 结构，构造；v. 组织，安排', pos: 'n./v.' },
  sufficient: { phonetic: '/səˈfɪʃnt/', meaning: 'adj. 充足的，足够的', pos: 'adj.' },
  support: { phonetic: '/səˈpɔːt/', meaning: 'v./n. 支持，支撑，证实', pos: 'v./n.' },
  survey: { phonetic: '/ˈsɜːveɪ/', meaning: 'n./v. 调查，民意测验；概述', pos: 'n./v.' },
  tendency: { phonetic: '/ˈtendənsi/', meaning: 'n. 趋势，倾向', pos: 'n.' },
  theory: { phonetic: '/ˈθɪəri/', meaning: 'n. 理论，学说', pos: 'n.' },
  trend: { phonetic: '/trend/', meaning: 'n. 趋势，潮流，动态', pos: 'n.' },
  unique: { phonetic: '/juːˈniːk/', meaning: 'adj. 独特的，唯一的', pos: 'adj.' },
  valuable: { phonetic: '/ˈvæljuəbl/', meaning: 'adj. 有价值的，宝贵的', pos: 'adj.' },
  various: { phonetic: '/ˈveəriəs/', meaning: 'adj. 各种各样的，不同的', pos: 'adj.' },
  viewpoint: { phonetic: '/ˈvjuːpɔɪnt/', meaning: 'n. 观点，看法', pos: 'n.' },
  widespread: { phonetic: '/ˈwaɪdspred/', meaning: 'adj. 广泛的，普遍的', pos: 'adj.' },
};

const externalDictStore: Record<string, Omit<DictEntry, 'word'>> = {};
const LOOKUP_KEYS_CACHE = new Map<string, string[]>();
const DICT_LOOKUP_CACHE = new Map<string, DictEntry | null>();

/**
 * 扩展词库接口：允许运行时导入外部 CET-4 JSON 词典
 */
export function registerExternalDict(entries: Record<string, Omit<DictEntry, 'word'>>): number {
  let count = 0;
  for (const [rawKey, entry] of Object.entries(entries)) {
    const key = rawKey.trim().toLowerCase();
    if (!key || !entry.meaning) continue;
    externalDictStore[key] = entry;
    count += 1;
  }
  if (count > 0) {
    DICT_LOOKUP_CACHE.clear();
  }
  return count;
}

export function getExternalDictSnapshot(): Record<string, Omit<DictEntry, 'word'>> {
  return { ...externalDictStore };
}

function formatPhonetic(raw?: string): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return '';
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}/`;
}

/**
 * 解析外部 JSON 词典（兼容 Qwerty Learner CET4_T.json、标准词典数组或对象映射）并注册至内存 Map
 */
export function loadExternalDictFromJson(jsonData: unknown): number {
  if (Array.isArray(jsonData)) {
    const mapped: Record<string, Omit<DictEntry, 'word'>> = {};
    for (const item of jsonData) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;

      // 1. 兼容 Qwerty Learner CET4_T.json 格式：{ name, trans, usphone, ukphone }
      if (typeof obj.name === 'string' && ('trans' in obj || 'meaning' in obj)) {
        const wordKey = obj.name.trim().toLowerCase();
        const rawTrans = Array.isArray(obj.trans)
          ? obj.trans.map((t) => String(t).trim()).filter(Boolean).join('；')
          : typeof obj.trans === 'string'
          ? obj.trans.trim()
          : typeof obj.meaning === 'string'
          ? obj.meaning.trim()
          : '';
        if (wordKey && rawTrans) {
          const phone =
            typeof obj.usphone === 'string' && obj.usphone.trim()
              ? obj.usphone
              : typeof obj.ukphone === 'string'
              ? obj.ukphone
              : '';
          mapped[wordKey] = {
            phonetic: formatPhonetic(phone),
            meaning: rawTrans,
          };
        }
        continue;
      }

      // 2. 标准数组格式：{ word, phonetic, meaning, pos }
      if (typeof obj.word === 'string' && typeof obj.meaning === 'string') {
        mapped[obj.word] = {
          phonetic: typeof obj.phonetic === 'string' ? formatPhonetic(obj.phonetic) : '',
          meaning: obj.meaning,
          pos: typeof obj.pos === 'string' ? obj.pos : undefined,
        };
      }
    }
    return registerExternalDict(mapped);
  }
  if (jsonData && typeof jsonData === 'object') {
    return registerExternalDict(jsonData as Record<string, Omit<DictEntry, 'word'>>);
  }
  return 0;
}

/**
 * 在线一键拉取开源四级核心词库（Qwerty Learner CET4_T.json，约 4000+ 词）
 */
export async function fetchOpenSourceCet4Dict(mirrorPrefix = ''): Promise<number> {
  const mirror = mirrorPrefix.trim()
    ? mirrorPrefix.trim().endsWith('/')
      ? mirrorPrefix.trim()
      : `${mirrorPrefix.trim()}/`
    : '';
  const rawUrl =
    'https://raw.githubusercontent.com/RealKai42/qwerty-learner/master/public/dicts/CET4_T.json';
  const jsdUrl =
    'https://cdn.jsdelivr.net/gh/RealKai42/qwerty-learner@master/public/dicts/CET4_T.json';
  const candidates = mirror ? [`${mirror}${rawUrl}`, jsdUrl, rawUrl] : [jsdUrl, rawUrl];

  let lastErr: unknown = null;
  for (const url of candidates) {
    try {
      let jsonData: unknown;
      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.get({ url, connectTimeout: 15000, readTimeout: 15000 });
        if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
        jsonData = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      } else {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        jsonData = await res.json();
      }
      const added = loadExternalDictFromJson(jsonData);
      if (added > 0) return added;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('拉取开源四级词库失败，请检查网络连接。');
}

function getCombinedEntry(key: string): Omit<DictEntry, 'word'> | undefined {
  return externalDictStore[key] ?? BASE_CET4_DICT[key];
}

const IRREGULAR_LEMMAS: Record<string, string> = {
  children: 'child',
  better: 'good',
  best: 'good',
  worse: 'bad',
  worst: 'bad',
  taken: 'take',
  took: 'take',
  written: 'write',
  wrote: 'write',
  found: 'find',
  built: 'build',
  taught: 'teach',
  led: 'lead',
  understood: 'understand',
  seen: 'see',
  saw: 'see',
  shown: 'show',
};

function generateCandidateLemmas(word: string): string[] {
  const candidates = new Set<string>([word]);
  if (IRREGULAR_LEMMAS[word]) {
    candidates.add(IRREGULAR_LEMMAS[word]);
  }
  if (word.endsWith('ies') && word.length > 4) {
    candidates.add(`${word.slice(0, -3)}y`);
  }
  if (word.endsWith('es') && word.length > 3) {
    candidates.add(word.slice(0, -2));
    candidates.add(word.slice(0, -1));
  }
  if (word.endsWith('s') && word.length > 2) {
    candidates.add(word.slice(0, -1));
  }
  if (word.endsWith('ied') && word.length > 4) {
    candidates.add(`${word.slice(0, -3)}y`);
  }
  if (word.endsWith('ed') && word.length > 3) {
    candidates.add(word.slice(0, -2));
    candidates.add(word.slice(0, -1));
    const stem = word.slice(0, -2);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.add(stem.slice(0, -1));
    }
  }
  if (word.endsWith('ing') && word.length > 4) {
    const stem = word.slice(0, -3);
    candidates.add(stem);
    candidates.add(`${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.add(stem.slice(0, -1));
    }
  }
  if (word.endsWith('ly') && word.length > 4) {
    candidates.add(word.slice(0, -2));
  }
  if (word.endsWith('er') && word.length > 4) {
    candidates.add(word.slice(0, -2));
    candidates.add(word.slice(0, -1));
  }
  return Array.from(candidates);
}

const RE_PURE_ALPHA = /^[a-z]+$/;
const RE_TRIM_NON_ALPHA = /^[^a-z]+|[^a-z'-]+$/g;
const RE_POSSESSIVE_S = /'s$/;

export function normalizeWordKey(rawWord: string): string {
  const lower = rawWord.trim().toLowerCase();
  if (!lower || RE_PURE_ALPHA.test(lower)) return lower;
  return lower.replace(RE_TRIM_NON_ALPHA, '').replace(RE_POSSESSIVE_S, '');
}

/**
 * 返回单词的规范化检索键候选（带内存记忆化缓存，高频重复词实现 0 分配 O(1) 返回）
 */
export function getWordLookupKeys(rawWord: string): string[] {
  const cleaned = normalizeWordKey(rawWord);
  if (!cleaned) return [];

  const cached = LOOKUP_KEYS_CACHE.get(cleaned);
  if (cached) return cached;

  const keys = new Set<string>([cleaned]);
  if (cleaned.indexOf('-') !== -1) {
    keys.add(cleaned.replace(/-/g, '_'));
  }
  const lemmas = generateCandidateLemmas(cleaned);
  for (let i = 0; i < lemmas.length; i++) {
    keys.add(lemmas[i]);
  }
  const result = Array.from(keys);
  if (LOOKUP_KEYS_CACHE.size > 5000) LOOKUP_KEYS_CACHE.clear();
  LOOKUP_KEYS_CACHE.set(cleaned, result);
  return result;
}

/**
 * 0ms 本地查询英文单词（O(1) 原始词直查 + 记忆化缓存 + 词形还原）
 */
export function lookupLocalWord(rawWord: string): DictEntry | null {
  const fastCached = DICT_LOOKUP_CACHE.get(rawWord);
  if (fastCached !== undefined) return fastCached;

  const cleaned = normalizeWordKey(rawWord);
  if (!cleaned) return null;

  const cached = cleaned === rawWord ? undefined : DICT_LOOKUP_CACHE.get(cleaned);
  if (cached !== undefined) {
    if (DICT_LOOKUP_CACHE.size > 5000) DICT_LOOKUP_CACHE.clear();
    DICT_LOOKUP_CACHE.set(rawWord, cached);
    return cached;
  }

  let resolved: DictEntry | null = null;
  const direct =
    getCombinedEntry(cleaned) ??
    (cleaned.indexOf('-') !== -1 ? getCombinedEntry(cleaned.replace(/-/g, '_')) : undefined);
  if (direct) {
    resolved = { word: cleaned, ...direct };
  } else {
    const keys = getWordLookupKeys(cleaned);
    for (let i = 1; i < keys.length; i++) {
      const candidate = keys[i];
      const found = getCombinedEntry(candidate);
      if (found) {
        resolved = { word: candidate, ...found };
        break;
      }
    }
  }

  if (DICT_LOOKUP_CACHE.size > 5000) DICT_LOOKUP_CACHE.clear();
  DICT_LOOKUP_CACHE.set(cleaned, resolved);
  if (rawWord !== cleaned) DICT_LOOKUP_CACHE.set(rawWord, resolved);
  return resolved;
}

export function getDictCount(): number {
  return new Set([...Object.keys(BASE_CET4_DICT), ...Object.keys(externalDictStore)]).size;
}

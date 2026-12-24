/* 内容层：工具卡、量表、词表、来源。改文案只动这里，逻辑在 app.js / engine.js */
window.RUMI_DATA = {
  version: "1.1.0",
  storageKey: "fanzhua.v1",

  triggers: ["考试/成绩", "和同学朋友", "老师", "爸妈/家里", "外貌/身材", "手机/网络", "关于未来", "说不清"],

  // 0–10 温度计的解释语
  levelBands: [
    { max: 2, label: "基本停得住", tip: "不用打断，去做一件具体的事就行。" },
    { max: 5, label: "在绕圈，但还能觉知", tip: "现在打断，成本最低。" },
    { max: 7, label: "绕了好几圈", tip: "先动身体或换地方，再想事情。" },
    { max: 10, label: "整颗脑子被占住", tip: "这一轮不建议讲道理，只做着陆和呼吸。" }
  ],

  /* ============ 打断卡片 ============ */
  cards: [
    {
      id: "land", glyph: "5", tone: "", title: "5-4-3-2-1 感官着陆", time: "约 2 分钟",
      for: "脑子空转、越想越慌、要马上回到当下",
      why: "反刍是把注意力锁在“过去的自己”上；把感觉通道占满，是最快把注意力搬回来的办法之一。",
      steps: [
        "说出（或在心里写）你此刻看到的 5 样东西",
        "听 4 种声音，越细小越好（风扇、楼下、自己呼吸）",
        "摸 3 处：桌面、衣服缝、自己的手腕",
        "闻 2 种气味",
        "尝 1 种味道，或说 1 件今天吃到嘴里的东西"
      ],
      refs: ["常用于焦虑/创伤情境下的稳定化技术（grounding），是正念与 CBT 练习中的标准做法"]
    },
    {
      id: "breath", glyph: "◌", tone: "b", title: "4-6 呼吸（呼气比吸气长）", time: "2 分钟",
      for: "胸口发紧、睡前停不下来",
      why: "延长呼气会抬高迷走神经张力，是这套工具里唯一“身体先进、脑子后进”的动作；反刍越到晚上越凶时最好用。",
      breath: { inhale: 4, exhale: 6, seconds: 120 },
      steps: ["鼻子吸气 4 秒", "停一下下就好，不用硬憋", "嘴慢慢呼气 6 秒，像吹凉一勺汤", "跟着圈走，走神了回来就行"],
      refs: ["呼吸练习对自主神经与情绪调节的作用有大量研究，但短时练习的效果量因人而异，别指望一次治好"]
    },
    {
      id: "camera", glyph: "镜", tone: "a", title: "换个机位：用“她/他”重述这件事", time: "3 分钟",
      for: "一件事翻来覆去、每遍都是同一个角度",
      why: "用自己的名字或第三人称跟自己说话，会制造出一点心理距离，让人更像在处理“一个人的事”，而不是“我的灾难”。",
      steps: [
        "写下：今天____（你的名字）遇到了什么事",
        "接着写：她/他为什么会难受，她/他想要的是什么",
        "最后写：如果朋友遇到这件事，你会对她说什么",
        "写完回看一遍，找出一句你愿意试的东西"
      ],
      refs: ["Ayduk & Kross (2010, JPSP)；Kross 等 (2014, JPSP)；Moser 等 (2017, Scientific Reports)：第三人称自我对话降低情绪反应且不太耗认知控制。成人实验室证据较强，青少年证据仍在补"]
    },
    {
      id: "move", glyph: "动", tone: "", title: "身体先动 60 秒", time: "1–5 分钟",
      for: "坐着躺着想、想到发麻也起不来",
      why: "反刍常和“不动”绑在一起。心率和肌肉一动，注意力被身体事件打断；行为激活路线正是把“先做再感觉”，而不是“先有心情再做”。",
      steps: ["起身，原地 20 个开合跳 / 高抬腿 30 秒 / 快走下楼再上来", "只给自己一个要求：先离开现在这个姿势", "做完给自己打个分，再回到温度计"],
      refs: ["行为激活（BA）用于抑郁的证据综述：Ekers 等 (2014, PLoS ONE) 荟萃分析", "针对缓解期青少年的反刍聚焦 CBT 研究显示行为激活水平上升：Feldhaus 等 (2020, J Child Fam Stud)"]
    },
    {
      id: "place", glyph: "换", tone: "b", title: "离开这个位置", time: "5 分钟",
      for: "在床上/书桌前/房间里越坐越沉",
      why: "同一个空间会变成反刍的“舞台”。换个场景等于换一个外部线索集，让大脑不再顺原路重播。",
      steps: ["物理上离开这个房间（客厅、走廊、楼下都算）", "手里拿个东西：水杯、外套、作业", "给自己定 5 分钟，不要求“想通”，只要求待在新地方"],
      refs: ["场景与线索依赖的情绪记忆是环境提示干预的实践基础；本工具把它拆成最小动作"]
    },
    {
      id: "worrytime", glyph: "约", tone: "a", title: "给“想”约一个时间", time: "今天不用做",
      for: "一天里随时随地都会被拽进去",
      why: "不是压制念头，而是推迟：把“反复想”收进固定的 15 分钟，其余时间只做“记一下，到点再想”。临床上叫担忧/反刍的时间推迟，常与刺激控制配合。",
      steps: ["选一个固定时段（如 19:30），别贴着睡觉时间", "到点前冒出来的念头：只记一行标题，不展开", "到点后按清单想 15 分钟，时间到就停", "结束后写一句：哪一条其实是可以动手的"],
      refs: ["推迟担忧/反刍时段来自担忧与反刍的元认知与 CBT 处理流程；Topper 等 (2017, Behav Res Ther) 针对过度担忧与反刍的青少年干预即属此类路线"]
    },
    {
      id: "count", glyph: "算", tone: "", title: "给注意力派一个活", time: "2 分钟",
      for: "内容赶不走，就先占掉工作记忆",
      why: "反刍需要语言与工作记忆一起干活。让它抢资源，重复的密度就下来了。这也是分散注意（distraction）在反应风格理论里被视为适应性反应的原因。",
      steps: ["从 100 连续减 7 报数（100 / 93 / 86…）", "或：30 秒内找出房间里所有蓝色的东西", "或：倒着背自己手机号/学号后 6 位"],
      refs: ["Nolen-Hoeksema 反应风格理论：反刍 vs 分心 vs 问题解决（Nolen-Hoeksema, Wisco & Lyubomirsky, 2008, Perspectives on Psychological Science）", "儿童青少年中情绪聚焦反刍与分心的荟萃分析：Rood 等 (2009, Clinical Psychology Review)"]
    },
    {
      id: "next", glyph: "→", tone: "b", title: "把“为什么”换成“下一步”", time: "3 分钟",
      for: "已经绕到第 N 圈，但仍必须面对这件事",
      why: "反刍的特点是抽象、被动、以“为什么”结尾；可行动的思考是具体、现在时、以动词开头。这张卡是把前者翻译到后者。",
      steps: [
        "一句话写下这件事里“已经定死了、不能改”的部分",
        "一句话写下“还在我手里”的部分",
        "写一个今天就能做的最小动作（带动词、有时间、能判断做没做完）",
        "把手机放一边，先做那个动作 5 分钟"
      ],
      refs: ["反刍聚焦 CBT（RFCBT, Edward Watkins）核心：把“为什么型/抽象”处理转成“怎么做型/具体”处理", "Langenecker 等 (2021 前后系列) RFCBT 降低青少年反刍的随机试验报告"]
    }
  ],

  /* ============ 60 秒重启（沉浸式练习，全程本地、不上传） ============ */
  reset: {
    trigger: "我脑子好乱",
    open: "嗨，我知道你脑子现在可能像卡带了一样，一直在循环播放同一首歌。别硬扛了——试图“不要想”，只会让你想得更多。花 60 秒，跟我做个小实验，给大脑按一下暂停键。",
    loading: "正在为你清空大脑缓存…",
    choose: "选一个你喜欢的重启方式",
    modes: [
      {
        id: "scratch", glyph: "擦", name: "擦除乱码", for: "觉得脑子快爆炸的时候",
        lead: "把这些乱码想象成那些烦人的念头，按住来回擦，用力擦掉它。",
        how: "擦到露出后面的天"
      },
      {
        id: "breath", glyph: "泡", name: "深海呼吸", for: "现在想发脾气、很焦虑",
        lead: "按住吸入，松开呼出。把憋在心里的气，慢慢吐出去。",
        how: "长按 4 秒吸气 · 松开 6 秒呼气 · 做 3 轮"
      },
      {
        id: "landing", glyph: "降", name: "感官降落", for: "上课、考试前突然走神",
        lead: "不用想通任何事，跟着仪表盘走就行。",
        how: "5 看 · 4 摸 · 3 听 · 2 闻 · 1 尝"
      }
    ],
    breath: {
      cycles: 3, inhale: 4, exhale: 6, maxHold: 7,
      tooLong: "喂！憋太久啦，快吐气！",
      short: "再按久一点，跟着气泡长大。"
    },
    scratch: { done: "天空露出来了。念头也一样，擦开就淡一点。" },
    steps: [
      { n: 5, sense: "看", ask: "快！在房间里找到 5 个你能看到的东西", hint: "对，就是现在——看看你桌子上的水杯，它是什么颜色的？", btn: "找到了" },
      { n: 4, sense: "摸", ask: "摸 4 个你能碰到的东西", hint: "桌面边缘、衣服的缝、自己的手腕", btn: "摸到了" },
      { n: 3, sense: "听", ask: "听一听，周围有 3 种声音吗", hint: "空调声、车流声、自己的呼吸，都算", btn: "听到了" },
      { n: 2, sense: "闻", ask: "闻到 2 种气味", hint: "书页、袖子、空气本身，都算", btn: "闻到了" },
      { n: 1, sense: "尝", ask: "尝到 1 种味道，或想起今天吃到嘴里的东西", hint: "嘴里的余味、手边的水", btn: "完成了" }
    ],
    stepSeconds: 15,
    end: {
      title: "大脑重启完成",
      star: "专注星星 +1",
      speech: "那些念头就像云：你越去追，它飘得越快；你坐在原地看，它一会儿就散了。如果它又来了，没关系，随时回来按暂停键。",
      exit: "回到现实",
      again: "再来一次",
      local: "这一轮没有联网，也没有上传任何东西。"
    },
    badges: [
      { id: "first", name: "初阶反刍终结者", note: "完成第 1 次重启", need: { total: 1 } },
      { id: "breath3", name: "深海呼吸大师", note: "深海呼吸完成 3 次", need: { mode: "breath", count: 3 } },
      { id: "scratch3", name: "乱码清道夫", note: "擦除乱码完成 3 次", need: { mode: "scratch", count: 3 } },
      { id: "landing3", name: "感官降落员", note: "感官降落完成 3 次", need: { mode: "landing", count: 3 } }
    ]
  },

  /* ============ 反刍是什么（科普页） ============ */
  rumination: {
    lede: "反刍（rumination）是同一件事被反复回放，但每一圈都不产生新东西：同样的问题、同样的自责、同样的假设，转一圈回到原点。它和“想得多”的区别不在想了多久，而在这一圈有没有把你带近下一步。",
    why: "研究里和抑郁症状绑得更紧的是“消极沉思”那一半：抽象地问“为什么我总是这样”；“反省深思”那一半——分析、弄清楚自己为什么难受——和情绪的关系更复杂，不能简单算作积极思考。",
    cases: [
      {
        t: "卡在考场外",
        body: "数学小测最后一题没写完。回家路上你已经想了 20 遍“我当时怎么会先做前面”。第 21 遍时，你没算出任何一道题，也没决定今晚做什么——这就是反刍。",
        alt: "如果停不下来，把它翻译成一个动作：今晚 20:30 重做最后一题的前两问，15 分钟。"
      },
      {
        t: "被当众说了一句",
        body: "你反复回放老师的语气、同学的表情、自己的反应。“她是不是觉得我很差”“我是不是完蛋了”。想了半小时，答案没变，人更低了。",
        alt: "更省力的顺序是：先让身体回到当下（60 秒重启），再决定要不要处理这件事。"
      }
    ],
    check: [
      "这一圈想到的，是新信息，还是同一句结论（“我就是不行”）？",
      "它现在能变成一个 5 分钟内可做的动作吗？",
      "想完之后，你更清楚，还是更沉？"
    ],
    checkNote: "如果第二题答“不能”、第三题答“更沉”，它大概率是反刍——先停下来，比想通更有用。",
    next: "下一步"
  },

  /* ============ 表达性书写 ============ */
  writing: [
    { day: 1, title: "只写事实", prompt: "像监控录像一样写：这件事里发生了什么、几点、有谁、说了哪句话。不写评价。" },
    { day: 2, title: "写最深的感受", prompt: "允许写得难看、允许前后矛盾。写下当时的情绪，以及现在想起它时身体的感觉。" },
    { day: 3, title: "写它连上了什么", prompt: "这件事和谁有关、和你以前的哪些经历像、它碰到了你在意的什么东西。" },
    { day: 4, title: "写现在的看法", prompt: "隔了几天再看，你对这件事的解释变了吗？你从“我当时很糟”往“我下次可以”移动了多少？" }
  ],
  writingNote: "表达性书写源于 Pennebaker & Beall (1986, JPSP) 的范式：连续几天、每次 15–20 分钟写最深的想法。成人研究里对情绪与躯体指标有小到中等效应；青少年、以及正处于高强度痛苦中的样本，结果并不一致，也有人写完更难受。所以这个练习在本工具里是“可选项”，不是任务；写了更糟就停，并考虑找专业人士。",

  /* ============ 第一环节：反刍思维自测（RRS-10 中文版，措辞按老师文档原样） ============ */
  scale: {
    name: "冗思反应量表",
    en: "RRS-10",
    kicker: "第一环节 · 反刍思维自测",
    intro: [
      "人们在感到忧伤时会去想或者去做许多不同的事情。请阅读以下各项，看看当你感到忧伤、沮丧时是否有这些想法和行动及其程度，请在右边相应的数字上打勾。",
      "1分：从来没有；2分：有时；3分：经常；4分：总是发生",
      "请记住依据你通常的做法作答，而不是想当然自己会怎样做。"
    ],
    options: [
      { label: "从来没有", v: 1 }, { label: "有时", v: 2 }, { label: "经常", v: 3 }, { label: "总是发生", v: 4 }
    ],
    items: [
      { n: 1, t: "我究竟做了什么要遭如此报应", d: "brood" },
      { n: 2, t: "分析新近发生的事情试图找到心情沮丧的原因", d: "reflect" },
      { n: 3, t: "想到“我为什么总是有这种反应”", d: "brood" },
      { n: 4, t: "一个人走开，思考自己为什么会有这种感觉", d: "reflect" },
      { n: 5, t: "记录你自己的想法并做分析", d: "reflect" },
      { n: 6, t: "回想新近的情境，希望情形已经好转", d: "brood" },
      { n: 7, t: "想到“为什么我有这样问题而别人没有。”", d: "brood" },
      { n: 8, t: "想到“我为什么不能把事情做得更好一点？”", d: "brood" },
      { n: 9, t: "分析自己的性格试图找到沮丧的原因", d: "reflect" },
      { n: 10, t: "独自去某个地方考虑自己的感受", d: "reflect" }
    ],
    dims: {
      brood: {
        label: "消极沉思", en: "Brooding", items: "第 1、3、6、7、8 题", range: "5–20 分",
        expl: "反复拿“事情为什么会这样”“我怎么这么差”来追问自己，注意力停在已经发生的负面事件和消极感受上，容易越陷进自责和纠结。"
      },
      reflect: {
        label: "反省深思", en: "Reflection", items: "第 2、4、5、9、10 题", range: "5–20 分",
        expl: "带着分析的目的去回想：试着弄清楚自己为什么难受、性格在其中起了什么作用。它更接近主动的自我分析，但并不等于“积极思考”，也不保证带来好心情。"
      }
    },
    totalLabel: "RRS10 总分",
    totalRange: "10–40 分",
    hint: "分数越高，通常表示相应的反刍反应倾向越明显，但不代表心理疾病或严重程度等级。",
    note: "本测评用于帮助用户了解自身的反刍思维倾向，仅供心理健康教育和自我了解，不作为心理疾病的诊断依据。",
    credit: "量表来源：Treynor et al.（2003），中文版参考 Lei et al.（2017）及 He et al.（2021）。",
    start: "开始自测",
    again: "重新自测",
    next: "继续探索"
  },

  /* ============ 第二环节：反刍思维识别互动（教育性情境题，非标准化测验） ============ */
  identify: {
    kicker: "第二环节 · 反刍思维识别互动",
    title: "你的大脑正在怎样思考？",
    lead: "并不是所有的“想太多”都一样。",
    intro: [
      "有时候，我们困在已经发生的事情里；有时候，我们担心尚未发生的事情；还有时候，思考能够帮助我们找到解决问题的方法。",
      "一起来看看，你能识别这些不同的思维方式吗？"
    ],
    concepts: [
      { k: "A", name: "反刍思维", en: "Rumination", short: "困在过去，反复纠结。", def: "反复关注已经发生的负面事件、消极情绪及其原因或后果，容易陷入自责和纠结。" },
      { k: "B", name: "担忧", en: "Worry", short: "面向未来，反复设想不好的结果。", def: "反复思考未来可能发生的不利情况，通常伴随不确定感和焦虑。" },
      { k: "C", name: "建设性反思", en: "Constructive Reflection", short: "具体分析，尝试寻找下一步行动。", def: "具体分析问题，尝试理解事件并寻找可行的解决办法。" }
    ],
    note: "以上是为了方便学习而做的简化说明，三种思维方式在现实生活中可能存在重叠。",
    note2: "本环节属于心理健康教育互动练习，不是标准化心理测评。",
    options: [
      { k: "A", label: "反刍思维" }, { k: "B", label: "担忧" }, { k: "C", label: "建设性反思" }
    ],
    questions: [
      {
        scene: "考试失利",
        text: "小A这次考试没有考好。接下来的几天，他总是想着：“我怎么这么笨？为什么我总是犯这种错误？”即使已经无法改变考试结果，他仍然反复自责。",
        ans: "A",
        why: "小A反复回想已经发生的失败，并陷入消极的自我评价，没有进一步寻找解决方法。"
      },
      {
        scene: "未来升学",
        text: "小B最近开始考虑大学申请，总是担心：“万一申请失败怎么办？万一所有学校都不录取我怎么办？”这些事情还没有发生，但她已经反复想象最坏的结果。",
        ans: "B",
        why: "小B主要关注未来可能出现的负面结果，体现了担忧的典型特点。"
      },
      {
        scene: "朋友之间的矛盾",
        text: "小C和朋友发生了争执。冷静下来后，她回顾了事情的经过，发现自己可能误解了对方的意思，于是决定第二天找朋友沟通。",
        ans: "C",
        why: "小C不仅回顾了问题，还进行了具体分析，并形成了可以采取的行动。"
      },
      {
        scene: "他人的评价",
        text: "小D在课堂发言后听到同学的一句批评。回家后，他不断想着：“大家是不是都觉得我很差？我怎么总是这么丢人？”这个想法在脑海里反复出现，让他越来越难受。",
        ans: "A",
        why: "小D持续围绕过去的负面评价进行自我否定，属于典型的反刍式思考。"
      },
      {
        scene: "期末考试",
        text: "距离期末考试还有两周，小E却经常想着：“如果考试的时候突然忘记知识怎么办？如果成绩退步，老师和家长会不会失望？”",
        ans: "B",
        why: "小E反复设想尚未发生的消极结果，更接近对未来的担忧。"
      }
    ],
    start: "开始挑战",
    next: "下一题",
    finish: "查看结果",
    again: "重新挑战",
    learn: "学习应对方法",
    doneTitle: "挑战完成！",
    summary: [
      { k: "A", name: "反刍思维", text: "反复纠结过去的负面经历。" },
      { k: "B", name: "担忧", text: "反复担心未来的不确定结果。" },
      { k: "C", name: "建设性反思", text: "分析具体问题，寻找可行行动。" }
    ],
    tip: "每个人都可能经历这些思维过程。重要的不是完全不去想，而是逐渐学会识别它们。",
    devNote: "题目为根据心理学理论自行设计的教育性案例，并非直接摘自文献中的标准化测验；答题正确率只反映本次练习表现，不用于诊断个人心理状况，也不直接作为干预有效性的证据。",
    refs: [
      { t: "Smith, J. M., & Alloy, L. B. (2009). A roadmap to rumination: A review of the definition, assessment, and conceptualization of this multifaceted construct. Clinical Psychology Review, 29(2), 116–128.", u: "https://doi.org/10.1016/j.cpr.2008.10.003", w: "作为反刍思维概念及理论特征的主要参考，支持情境题中对重复性消极思考的识别。" },
      { t: "Watkins, E. R. (2008). Constructive and unconstructive repetitive thought. Psychological Bulletin, 134(2), 163–206.", u: "https://doi.org/10.1037/0033-2909.134.2.163", w: "作为区分建设性与非建设性重复思考的理论依据，强调思考的具体程度、情境及其潜在结果。" },
      { t: "Ehring, T., & Watkins, E. R. (2008). Repetitive negative thinking as a transdiagnostic process. International Journal of Cognitive Therapy, 1(3), 192–205.", u: "https://doi.org/10.1521/ijct.2008.1.3.192", w: "帮助理解反刍与担忧的共同特点及两者之间的联系。" }
    ]
  },

  /* ============ 第三环节：5-4-3-2-1 感官接地练习 ============ */
  ground: {
    kicker: "第三环节 · 5-4-3-2-1 感官接地练习",
    title: "让大脑休息一下！",
    intro: [
      "当思绪停不下来时，我们可以试着把注意力带回此时此刻。",
      "接下来，通过五种感官重新感受周围的世界。即使现在心情不错，也可以一起来体验！"
    ],
    start: "开始练习",
    steps: [
      { key: "see", ord: "第一步", n: 5, icon: "👀", title: "5样看到的东西", ask: "观察周围，找出5样你能看到的东西。", hint: "例如书本、窗户、桌子……" },
      { key: "touch", ord: "第二步", n: 4, icon: "✋", title: "4种触觉感受", ask: "留意4种你能感受到的触觉。", hint: "例如衣服的柔软、椅子的支撑感、双脚接触地面的感觉……" },
      { key: "hear", ord: "第三步", n: 3, icon: "👂", title: "3种听到的声音", ask: "仔细听，找出3种你能听到的声音。", hint: "例如空调声、脚步声、窗外的声音……" },
      { key: "smell", ord: "第四步", n: 2, icon: "🌸", title: "2种闻到的气味", ask: "留意2种你能闻到的气味。如果没有明显气味，也可以回想熟悉的气味。", hint: "例如咖啡香、洗衣液的味道……" },
      { key: "taste", ord: "第五步", n: 1, icon: "🍵", title: "1种尝到的味道", ask: "注意口中的一种味道，也可以喝一口水，感受它的味道。", hint: "例如水、茶或口中残留的味道……" }
    ],
    optional: "填写自愿，不强制完成；不写也可以直接点下一步。",
    next: "下一步",
    prev: "← 上一步",
    cardTitle: "我的54321感官记录卡",
    cardEmpty: "（留空）",
    fbTitle: "练习完成！",
    fbQ: "你觉得这个方法在自己感到压力或反复思考时，可能有多大帮助？",
    fbLow: "0分＝完全没有帮助",
    fbHigh: "10分＝非常有帮助",
    fbBtn: "完成体验",
    ref: "NHS inform. Grounding exercises.",
    refUrl: "https://www.nhsinform.scot/healthy-living/mental-wellbeing/breathing-and-relaxation-exercises/grounding-exercises",
    disclaimer: "本环节用于心理健康教育和自我调节练习，不作为临床治疗方法。"
  },

  /* ============ 第四环节：思维与情绪记录及体验反馈 ============ */
  record: {
    kicker: "第四环节 · 思维与情绪记录及体验反馈",
    title: "给思绪一个停靠的地方。",
    intro: "有时候，把脑海中的想法写下来，能够帮助我们更清楚地认识自己的情绪。无论今天心情如何，都可以在这里留下属于自己的记录。",
    moodTitle: "思维与情绪记录",
    moodQ1: "① 今天的心情怎么样？",
    moodLow: "0分＝非常低落",
    moodHigh: "10分＝非常愉快",
    moodQ2: "② 最近有什么事情让你印象深刻，或者反复思考？",
    moodQ3: "③ 这件事让你产生了哪些想法和情绪？",
    moodQ4: "④ 你想尝试怎样应对或调整？",
    moodQ4ph: "例如：尝试54321感官接地法、与朋友交流、采取具体行动等。",
    optional: "选填",
    save: "保存这条记录",
    saved: "已保存到「个人记录」",
    viewRecords: "按日期查看或删除 →",
    fbTitle: "体验反馈",
    fbSub: "采用1–5分量表，每题选择一个分数。",
    fbItems: [
      { key: "helpful", q: "① 你觉得网站的内容和功能对自己有帮助吗？", low: "1＝完全没有帮助", high: "5＝非常有帮助" },
      { key: "easy", q: "② 你觉得网站操作起来方便吗？", low: "1＝非常不方便", high: "5＝非常方便" },
      { key: "reuse", q: "③ 未来有需要时，你愿意再次使用这个网站吗？", low: "1＝完全不愿意", high: "5＝非常愿意" }
    ],
    fbQ4: "④ 你对网站还有什么建议？",
    fbSubmit: "提交反馈",
    fbSkip: "先不填反馈，直接结束探索 →",
    fbNeed: "还有 ",
    fbSaved: "反馈已保存",
    endTitle: "今天的探索完成啦！",
    endText: "感谢你的参与。希望你能慢慢找到适合自己的方式，与那些反复出现的想法相处。",
    endBtn: "完成探索",
    privacy: "个人记录不公开、不默认上传后台；体验反馈与个人记录分开保存，都只存在这台设备。"
  },

  /* ============ 日志分流词表（真实跑的规则） ============ */
  lexicon: {
    repeat: ["为什么", "为什么我", "总是", "每次", "一直", "反复", "一遍又一遍", "是不是我的问题", "都怪", "要是当时", "早知道", "反正", "没救", "我就是这样", "想不通", "丢人", "完蛋", "别人怎么看", "我是不是很差", "停不下来"],
    action: ["下一步", "今天", "明天", "先", "第一步", "我可以", "我去", "试试", "需要", "计划", "具体", "时间点", "问一下", "查一下", "改", "做", "发条消息", "约", "列出来", "写完"]
  },

  crisisWords: ["自杀", "想死", "不想活", "活着没意思", "死了算了", "解脱", "割腕", "割手", "自伤", "吞药", "跳下去", "从楼上", "结束自己"],

  help: {
    lines: [
      { name: "全国统一心理援助热线", num: "12356", tel: "tel:12356", note: "由国家卫健委与工信部设置的全国统一号码，2025 年 5 月 1 日前各地已全部接通；北京等地为 24 小时，由精神科医师、心理治疗师接听。" },
      { name: "紧急情况", num: "120 / 110", tel: "tel:120", note: "已经受伤、或马上就要做点什么——先打 120，或直接去最近的医院急诊。" }
    ],
    steps: [
      "现在就发一条消息给一个活的成年人：爸妈、亲戚、班主任、心理老师、朋友都行，只写“我现在很不好，能陪我说两句吗”",
      "如果联系不上任何人，拨 12356，接通前不要一个人待在能伤到自己的地方",
      "把能立刻伤害到自己的东西放到够不着的地方",
      "这不是靠“想通”能过去的，是需要人来搭一段。要专业帮助不丢人。"
    ]
  },

  /* ============ 家长 / 老师 ============ */
  parent: {
    intro: "如果孩子回家一直在绕同一件事，你多半试过讲道理、也试过让他别想。这两种通常都失败，因为反刍不是懒、不是矫情，而是“注意力卡在抽象解释上”的习惯。",
    dont: [
      { t: "“别想了 / 有什么好想的”", w: "反刍不是开关，命令停用等于给自己再加一层“我连想都控制不了”的证据。" },
      { t: "“我们为你付出这么多”", w: "把议题从“他的事”换成“你的牺牲”，通常会直接加深自责型忧思。" },
      { t: "陪他把同一件事分析到第三遍", w: "这叫共同反刍（co-rumination，Rose 2002, Child Development）。在青少年尤其是女孩身上，它和更多抑郁焦虑症状相关——出于好意，但在给火添柴。" }
    ],
    do: [
      { t: "先只回一句：“这个听起来真挺难受的，你愿意多讲两句吗”", w: "被听见会降温；讲完再由他自己决定要不要建议。" },
      { t: "把问题从“为什么”挪到“接下来”", w: "问他“这里面还有哪一小块是你能动的”，然后一起做那件小事，比如一起把作业拆成两栏。" },
      { t: "约一个固定的 15 分钟“专门想”", w: "其余时间冒出来就记一行，到点再聊。你在旁边做的是不插话、不评价。" },
      { t: "拉他出门动一动", w: "走路、扔垃圾、买东西——身体先动，情绪经常跟在后面。行为激活在青少年抑郁干预里是有效成分之一。" },
      { t: "出现自伤念头、连续两周起不来床、成绩断崖：直接约专业评估", w: "拨打 12356 或去精神科/心理科门诊。工具替代不了评估。" }
    ],
    signs: [
      "夜里躺很久还在反复讲同一件过去的事",
      "写作业前坐在原位数十分钟不动",
      "一次考试失利之后，好几周把自我评价压到极低",
      "开始回避朋友、原来的爱好也停了"
    ]
  },

  /* ============ 来源清单 ============ */
  sources: [
    { t: "Nolen-Hoeksema, S. (1991). Responses to depression and its effects on the duration of depressive episodes. J Abnorm Psychol, 100(4), 569-582.", u: "https://doi.org/10.1037/0021-843X.100.4.569", w: "反应风格理论的起点：反刍延长抑郁发作。" },
    { t: "Nolen-Hoeksema, S., Wisco, B. E., & Lyubomirsky, S. (2008). Rethinking rumination. Perspectives on Psychological Science, 3(5), 400-424.", u: "https://doi.org/10.1111/j.1745-6924.2008.00088.x", w: "反刍分 adaptive/blinking 与 maladaptive 的综合评论。" },
    { t: "Treynor, W., Gonzalez, R., & Nolen-Hoeksema, S. (2003). Rumination reconsidered: A psychometric analysis. Cogn Ther Res, 27(3), 247-259.", u: "https://doi.org/10.1023/A:1025478818180", w: "把 RRS 精简成 10 题两因子（消极沉思 / 反省深思），第一环节自测的骨架；中文版参考 Lei et al. (2017) 及 He et al. (2021)，具体条目按老师提供的量表原文。" },
    { t: "Smith, J. M., & Alloy, L. B. (2009). A roadmap to rumination: A review of the definition, assessment, and conceptualization of this multifaceted construct. Clinical Psychology Review, 29(2), 116–128.", u: "https://doi.org/10.1016/j.cpr.2008.10.003", w: "第二环节的参考：反刍思维概念及理论特征，支持情境题中对重复性消极思考的识别。" },
    { t: "Watkins, E. R. (2008). Constructive and unconstructive repetitive thought. Psychological Bulletin, 134(2), 163–206.", u: "https://doi.org/10.1037/0033-2909.134.2.163", w: "第二环节的参考：区分建设性与非建设性重复思考，强调思考的具体程度、情境及其潜在结果。" },
    { t: "Ehring, T., & Watkins, E. R. (2008). Repetitive negative thinking as a transdiagnostic process. International Journal of Cognitive Therapy, 1(3), 192–205.", u: "https://doi.org/10.1521/ijct.2008.1.3.192", w: "第二环节的补充参考：帮助理解反刍与担忧的共同特点及两者之间的联系。" },
    { t: "NHS inform. Grounding exercises.", u: "https://www.nhsinform.scot/healthy-living/mental-wellbeing/breathing-and-relaxation-exercises/grounding-exercises", w: "第三环节 5-4-3-2-1 感官接地练习的参考来源；用于心理健康教育和自我调节练习，不作为临床治疗方法。" },
    { t: "韩秀、杨宏飞 (2009). Nolen-Hoeksema 反刍思维量表在中国的试用. 中国临床心理学杂志, 17(5), 550-551+549.", u: "https://xueshu.baidu.com/usercenter/paper/show?paperid=1m6n0000tn5w06d0fp2u08k0h2661165", w: "RRS 中文修订的早期工作（22 条目，α=0.91），作为中文量表背景参考；本自测的 10 题措辞按老师提供的量表原文。" },
    { t: "Rood, L., Roelofs, J., Bögels, S. M., Haugan, A., & van Oost, R. (2009). The influence of emotion-focused rumination and distraction on depressive symptoms in non-clinical youth: A meta-analytic review. Clin Psychol Rev, 29(7), 607-616.", u: "https://doi.org/10.1016/j.cpr.2009.08.001", w: "儿童青少年里情绪聚焦反刍与抑郁症状、分心的元分析。" },
    { t: "Muris, P., Fokke, M., & Kwik, D. (2009). The ruminative response style in adolescents: An examination of its specific link to symptoms of depression. Cogn Ther Res, 33(1), 21-32.", u: "https://doi.org/10.1007/s10615-008-0141-8", w: "反刍与抑郁症状的关联并非只靠负性情绪效应。" },
    { t: "Burwell, R. A., & Shirk, S. R. (2007). Subtypes of rumination in adolescence: Associations between brooding, reflection, depressive symptoms, and coping. J Clin Child Adolesc Psychol, 36(1), 56-65.", u: "https://doi.org/10.1080/15374410709333319", w: "青少年里忧思更毒、反省更中性，是这张卡“不反对思考”的依据。" },
    { t: "Topper, M., Emmelkamp, P. M. G., Watkins, E., & Ehring, T. (2017). Prevention of anxiety disorders and depression by targeting excessive worry and rumination in adolescents and young adults: A randomized controlled trial. Behav Res Ther, 90, 123-136.", u: "https://doi.org/10.1016/j.brat.2016.12.003", w: "针对青少年反刍/担忧的短程预防干预 RCT，本工具干预路线的主要依据。" },
    { t: "Feldhaus, C. G. 等 (2020). Rumination-focused cognitive behavioral therapy decreases anxiety and increases behavioral activation among remitted adolescents. J Child Fam Stud, 29, 1982-1991.", u: "https://doi.org/10.1007/s10826-020-01711-7", w: "缓解期青少年 RFCBT 后行为激活上升。" },
    { t: "Ayduk, Ö., & Kross, E. (2010). Analyzing bad experiences from a self-distancing perspective. Psychol Sci, 21(11), 1656-1663.", u: "https://doi.org/10.1177/0956797610385816", w: "自我抽离重述降低负面感受。" },
    { t: "Kross, E. 等 (2014). Self-talk as a regulatory mechanism: How you do it, and what you say, matter. J Pers Soc Psychol, 106(5), 745-762.", u: "https://doi.org/10.1037/a0035323", w: "用名字+第二人称对话比“我为什么……”更好用。" },
    { t: "Rose, A. J. (2002). Co-rumination in the friendships of girls and boys. Child Development, 73(6), 1830-1843.", u: "https://doi.org/10.1111/1467-8624.00499", w: "一起反复想并不总是支持，它和更多内化症状有关。家长页的依据。" },
    { t: "Ekers, D., Webster, L., Van Straten, A., Cuijpers, P., Richards, D., & Riper, H. (2014). Behavioural activation for depression: an update of meta-analysis of effectiveness and subgroup analysis. PLoS ONE, 9(6), e100100.", u: "https://doi.org/10.1371/journal.pone.0100100", w: "行为激活有效性的元分析更新。" },
    { t: "Pennebaker, J. W., & Beall, S. K. (1986). Confronting a traumatic event: Toward an understanding of inhibition and disease. J Pers Soc Psychol, 50(3), 556-562.", u: "https://doi.org/10.1037/0022-3514.50.3.556", w: "表达性书写范式的原始报告，书写页的出处。" },
    { t: "国家卫生健康委 (2024-12-25) 关于应用“12356”全国统一心理援助热线电话号码的通知", u: "https://baike.baidu.com/item/12356心理援助热线平台/67243261", w: "求助页里的号码、接通时间与运行口径来源；截至 2025-05-01 各地均已开通。" },
    { t: "中科院心理所《中国国民心理健康发展报告（2019—2020）》青少年部分", u: "http://people.com.cn/GB/review/20210817.html", w: "青少年抑郁症状检出率 24.6%（重度 7.4%），小学约一成、初中约三成、高中接近四成；筛查阳性 ≠ 确诊。" }
  ],

  limits: [
    "本工具是自我调节与心理健康教育的辅助，不是诊断、不是治疗、不是治疗师。四个探索环节（RRS-10 自测、识别练习、54321 感官接地、记录与反馈）不作为临床评估依据，也不直接作为干预有效性的证据。如果反刍伴随长期失眠、自伤念头、成绩与人际断崖式下滑，需要专业评估。",
    "工具卡里的动作来自有证据的干预路线（RFCBT、行为激活、自我抽离、短时正念），但把它们做成一张卡片并不代表等效于 8 次正式治疗。",
    "“陪练”有两种：AI 模式（DeepSeek / 豆包）会把你的话发给所选大模型生成回复，它不是真人、不是治疗师，也可能说错；本地流程只是预设脚本，不联网、不理解你。",
    "短时自我报告受当晚状态影响很大，趋势比单点更可信。"
  ]
};

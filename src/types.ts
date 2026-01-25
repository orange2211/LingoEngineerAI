
export type TranslationEngine = 'google' | 'baidu' | 'youdao' | 'gemini';
export type Language = 'en' | 'zh';

export interface WordDetail {
  word: string;
  phonetic: string;
  definition: string;
  example: string;
  translation: string;
  savedAt?: number;
  complexity: number; // 1-5
  proficiency: number; // 1-5
  tags: string[];
}

export interface TranslationResult {
  translatedText: string;
  detectedLanguage: string;
  words?: WordDetail[];
}

export type ViewState = 'translate' | 'vocabulary' | 'image-editor' | 'settings';

export const i18n = {
  en: {
    translate: 'Translate',
    vocabulary: 'Vocabulary',
    imageEdit: 'AI Image Edit',
    settings: 'Settings',
    source: 'Source (Detecting...)',
    clear: 'Clear',
    chars: 'Characters',
    translateBtn: 'Translate',
    result: 'Results will appear here',
    detectedWords: 'Words',
    manualLookup: 'Quick Lookup',
    lookupPlaceholder: 'Type a word...',
    wordAnalysis: 'Select a word to see detailed analysis',
    collect: 'Collect',
    definition: 'Definition',
    chineseTrans: 'Chinese Translation',
    example: 'Example',
    glossary: 'My Glossary',
    glossarySub: 'Review and master technical terms.',
    searchPlaceholder: 'Search words...',
    recentFirst: 'Recent First',
    alphabetical: 'A to Z',
    complexityHigh: 'Complexity (High)',
    proficiencyLow: 'Proficiency (Low)',
    noWords: 'No words found',
    noWordsSub: 'Start translating to collect terms.',
    addedOn: 'Added',
    techVisual: 'Technical Visualization',
    techVisualSub: 'Edit diagrams or apply filters with AI.',
    config: 'Configuration',
    promptLabel: 'Prompt Instruction',
    promptPlaceholder: 'e.g., Change blue boxes to red...',
    uploadBase: 'Upload Base Image',
    changeImage: 'Change Image',
    genTrans: 'Generate Transformation',
    rendering: 'Rendering AI Vision...',
    clickGen: 'Click generate to start',
    download: 'Download Result',
    account: 'Account & Preferences',
    accountSub: 'Configure engines and language.',
    engine: 'Translation Engine',
    engineSub: 'Select the core API for technical translations.',
    lang: 'Language',
    langSub: 'Switch interface between English and Chinese.',
    enterprise: 'Enterprise API Mode',
    enterpriseSub: 'Connect corporate proxy for Enterprise WeChat.',
    configProxy: 'Configure Proxy',
    logout: 'Log out',
    proAccount: 'Pro Account',
    complexity: 'Complexity',
    proficiency: 'Proficiency',
    tags: 'Tags',
    totalWords: 'Total Words',
    avgComplexity: 'Avg. Complexity',
    masteryProgress: 'Mastery Progress',
    allTags: 'All Tags',
    logoutConfirmTitle: 'Sign Out & Reset?',
    logoutConfirmSub: 'This will clear all saved vocabulary and settings. This action cannot be undone.',
    confirm: 'Confirm',
    cancel: 'Cancel',
    // Login
    welcome: 'Welcome back, Engineer',
    loginSub: 'AI-powered communication hub for global software development.',
    enterWorkspace: 'Enter Workspace',
    secureConnection: 'Secure Gemini SSL Active'
  },
  zh: {
    translate: '翻译',
    vocabulary: '生词本',
    imageEdit: 'AI 绘图',
    settings: '设置',
    source: '源文本 (自动检测)',
    clear: '清空',
    chars: '字符数',
    translateBtn: '翻译',
    result: '翻译结果将显示在这里',
    detectedWords: '单词分析',
    manualLookup: '手动查词',
    lookupPlaceholder: '输入单词...',
    wordAnalysis: '点击单词查看详细分析',
    collect: '收藏',
    definition: '英文定义',
    chineseTrans: '中文释义',
    example: '例句',
    glossary: '生词本',
    glossarySub: '复习并掌握你积累的技术词汇。',
    searchPlaceholder: '搜索单词...',
    recentFirst: '按时间',
    alphabetical: '字母表',
    complexityHigh: '按复杂度',
    proficiencyLow: '优先复习不熟',
    noWords: '暂无生词',
    noWordsSub: '开始翻译技术文档来积累词汇吧。',
    addedOn: '添加时间',
    techVisual: '技术绘图',
    techVisualSub: '使用 AI 编辑图表、添加标注或应用滤镜。',
    config: '配置',
    promptLabel: '编辑指令',
    promptPlaceholder: '例如：把蓝色的盒子变成红色...',
    uploadBase: '上传底图',
    changeImage: '更换图片',
    genTrans: '开始转换',
    rendering: 'AI 正在渲染...',
    clickGen: '点击生成开始转换',
    download: '下载结果',
    account: '账户与偏好',
    accountSub: '配置翻译引擎与界面语言。',
    engine: '翻译引擎',
    engineSub: '选择用于技术翻译的核心 API。',
    lang: '界面语言',
    langSub: '切换中英文界面显示。',
    enterprise: '企业 API 模式',
    enterpriseSub: '连接企业代理，支持企业微信剪贴板翻译。',
    configProxy: '配置代理',
    logout: '退出登录',
    proAccount: '高级账户',
    complexity: '复杂度',
    proficiency: '熟练度',
    tags: '标签',
    totalWords: '单词总量',
    avgComplexity: '平均难度',
    masteryProgress: '掌握进度',
    allTags: '所有标签',
    logoutConfirmTitle: '退出登录并重置？',
    logoutConfirmSub: '这将清空所有保存的生词和设置，此操作无法撤销。',
    confirm: '确认退出',
    cancel: '取消',
    // Login
    welcome: '欢迎回来，工程师',
    loginSub: '为全球软件开发打造的 AI 驱动沟通中心。',
    enterWorkspace: '进入工作空间',
    secureConnection: 'Gemini 安全连接已激活'
  }
};

// =============================================================================
// 导航站统一配置文件（860608.xyz · liubojacob）
// 修改这里的链接、分类或搜索引擎，页面会自动同步更新
// =============================================================================

window.NAV_CONFIG = {
  site: {
    title: "葬送のフリーレン",
    subtitle: "BEYOND JOURNEY'S END · 旅の栞",
    jpTag: "葬送のフリーレン · 蒼月草の花畑",
    greeting: "Beyond Journey's End",
    // 子站使用相对路径，整组部署时自动互通；单独部署时可改成绝对地址
    blogUrl: "./860608-blog/",
    radarUrl: "./860608-radar/",
    aiUrl: "./ai-radar/",
    secUrl: "./sec/",
    testUrl: "./test/",
    // 默认关闭 assets/scenes/ 自动探测，避免未放置覆盖图时产生 404；
    // 如需使用 assets/scenes/<id>.{jpg,png,webp} 覆盖图片，改为 true 即可
    enableSceneOverrides: false,
    // 页脚联系方式（留空则不显示邮箱行；如需展示请自行填写）
    contactEmail: "liubojacob@gmail.com",
    // 区块背景图（留空则回退内置 SVG）
    grimoireBg: "./assets/frieren/bluemoon-hill.jpg",
    archImage: "./assets/frieren/frieren-himmel.jpg",
  },

  // 壁纸画廊（03 — SCENIC ARCHIVE）：点击画框可设为首页全屏壁纸（自动保存至浏览器）
  // img 指向 assets/frieren/ 下的图片；删除 img 字段则回退内置原创 SVG 场景
  gallery: [
    { id: "cottage-meadow", name: "Cottage Meadow", cn: "苍月草草原", img: "./assets/frieren/cottage-meadow.jpg" },
    { id: "hero-dawn", name: "Hero Dawn", cn: "晨曦破晓", img: "./assets/frieren/hero-dawn.jpg" },
    { id: "bluemoon-hill", name: "Blue Moon Hill", cn: "蓝月丘陵", img: "./assets/frieren/bluemoon-hill.jpg" },
    { id: "frieren-himmel", name: "Himmel", cn: "辛美尔", img: "./assets/frieren/frieren-himmel.jpg" },
    { id: "frieren-flower", name: "Flower Field", cn: "苍月草花畑", img: "./assets/frieren/frieren-flower.jpg" },
  ],

  // 顶部搜索框可切换的搜索引擎
  searchEngines: [
    { id: "google", name: "Google", short: "GG", url: "https://www.google.com/search?q=", placeholder: "在 Google 中探索..." },
    { id: "bing", name: "Bing", short: "BD", url: "https://www.bing.com/search?q=", placeholder: "在 Bing 中探索..." },
    { id: "baidu", name: "百度", short: "百度", url: "https://www.baidu.com/s?wd=", placeholder: "在百度中探索..." },
    { id: "brave", name: "Brave", short: "BR", url: "https://search.brave.com/search?q=", placeholder: "在 Brave 中探索..." },
    { id: "duckduckgo", name: "DuckDuckGo", short: "DDG", url: "https://duckduckgo.com/?q=", placeholder: "在 DuckDuckGo 中探索..." },
    { id: "yandex", name: "Yandex", short: "YX", url: "https://yandex.com/search/?text=", placeholder: "在 Yandex 中探索..." },
  ],

  // 自托管服务（留空；添加后页面会自动渲染「北方高原哨站」区块）
  services: [],

  bookmarks: [
    {
      id: "grimoire-ai",
      group: "Flamme's Grimoire",
      cn: "大魔法使的智慧",
      code: "01",
      accent: "#4c82c4",
      items: [
        { name: "ChatGPT", abbr: "AI", href: "https://chatgpt.com/" },
        { name: "Claude", abbr: "CL", href: "https://claude.ai/" },
        { name: "Gemini", abbr: "GE", href: "https://gemini.google.com/" },
        { name: "DeepSeek", abbr: "DS", href: "https://chat.deepseek.com/" },
        { name: "Grok", abbr: "XK", href: "https://grok.com/" },
        { name: "Qwen", abbr: "QW", href: "https://chat.qwen.ai/" },
        { name: "Kimi", abbr: "KM", href: "https://kimi.moonshot.cn/" },
        { name: "MiniMax", abbr: "MM", href: "https://agent.minimax.io/" },
        { name: "Perplexity", abbr: "PX", href: "https://www.perplexity.ai/" },
        { name: "HuggingFace", abbr: "HF", href: "https://huggingface.co/" },
        { name: "LMArena", abbr: "LM", href: "https://lmarena.ai/zh" },
        { name: "Bolt", abbr: "BT", href: "https://bolt.new/" },
        { name: "AI-bot", abbr: "AB", href: "https://ai-bot.cn/" },
      ],
    },
    {
      id: "letters",
      group: "Courier Letters",
      cn: "旅途书信与传讯",
      code: "02",
      accent: "#b84b58",
      items: [
        { name: "Gmail", abbr: "GM", href: "https://mail.google.com/" },
        { name: "Outlook", abbr: "OL", href: "https://outlook.live.com/" },
        { name: "QQ Mail", abbr: "QQ", href: "https://mail.qq.com/" },
        { name: "Netease", abbr: "163", href: "https://mail.163.com/" },
      ],
    },
    {
      id: "association",
      group: "Magic Association",
      cn: "大陆魔法协会",
      code: "03",
      accent: "#6366f1",
      items: [
        { name: "GitHub", abbr: "GH", href: "https://github.com/" },
        { name: "Hacker News", abbr: "HN", href: "https://news.ycombinator.com/" },
        { name: "arXiv", abbr: "AX", href: "https://arxiv.org/" },
        { name: "LinuxDo", abbr: "LD", href: "https://linux.do/" },
      ],
    },
    {
      id: "starfall",
      group: "Starfall Memories",
      cn: "半世纪流星与影像",
      code: "04",
      accent: "#8b6fc1",
      items: [
        { name: "YouTube", abbr: "YT", href: "https://youtube.com/" },
        { name: "Bilibili", abbr: "BL", href: "https://www.bilibili.com/" },
        { name: "Sakura Anime", abbr: "SA", href: "https://www.857fans.com/" },
        { name: "NetflixCat", abbr: "NC", href: "https://www.ncat21.com/" },
      ],
    },
    {
      id: "folk-magic",
      group: "Folk Magic",
      cn: "奇妙民间魔法",
      code: "05",
      accent: "#3d8b6e",
      items: [
        { name: "Wallhaven", abbr: "WH", href: "https://wallhaven.cc/" },
        { name: "Unsplash", abbr: "UN", href: "https://unsplash.com/" },
        { name: "Excalidraw", abbr: "EX", href: "https://excalidraw.com/" },
        { name: "PDF24 Tools", abbr: "P24", href: "https://tools.pdf24.org/zh/" },
        { name: "TinyWow", abbr: "TW", href: "https://tinywow.com/" },
        { name: "CyberChef", abbr: "CC", href: "https://gchq.github.io/CyberChef/" },
        { name: "Wormhole", abbr: "WR", href: "https://wormhole.app/" },
        { name: "VirusTotal", abbr: "VT", href: "https://www.virustotal.com/" },
        { name: "UrlScan", abbr: "US", href: "https://urlscan.io/" },
      ],
    },
    {
      id: "plateau",
      group: "Northern Plateau",
      cn: "北方高原哨站",
      code: "06",
      accent: "#5a7d9a",
      items: [
        { name: "Cloudflare", abbr: "CF", href: "https://dash.cloudflare.com/" },
        { name: "Tencent Cloud", abbr: "TC", href: "https://console.cloud.tencent.com/" },
        { name: "Alibaba Cloud", abbr: "AC", href: "https://home.console.aliyun.com/home/dashboard/ProductAndService" },
        { name: "CrowdSec", abbr: "CS", href: "https://app.crowdsec.net/" },
      ],
    },
  ],
};

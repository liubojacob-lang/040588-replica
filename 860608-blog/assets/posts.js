/* 8 篇原创技术文章元数据；正文由 tools/build_blog.py 生成于 archives/<slug>/ */
window.POSTS = [
 {
  "slug": "zero-framework-ai-radar-architecture",
  "title": "零框架、零第三方依赖：用纯静态前端 + Python 标准库打造每日自动更新的 AI 情报站",
  "date": "2026-12-31",
  "category": "AI项目",
  "tags": [
   "静态架构",
   "Python标准库",
   "GitHub Actions",
   "CSS"
  ],
  "excerpt": "复盘 860608.xyz 六大子站的真实工程取舍：如何不引入任何前端打包器与 pip 依赖，靠原子写入、严格 CSP、Node 24 工作流以及 ::before 毛玻璃修复，长期稳定跑起每日自动更新的情报站群。",
  "readMins": 11,
  "chars": 4509,
  "wallpaper": "frieren-01.jpg"
 },
 {
  "slug": "inference-cluster-and-mcp-attack-surfaces",
  "title": "推理集群与 MCP 的新攻击面：从 SGLang 权重传输未授权到 MCP Server 鉴权失守",
  "date": "2026-12-30",
  "category": "AI安全",
  "tags": [
   "AI安全",
   "CVE",
   "SGLang",
   "MCP",
   "Kubeflow"
  ],
  "excerpt": "基于 AI 安全雷达收录的三起 CVSS 9.0–9.9 高危公告（CVE-2026-15978、CVE-2026-95858、CVE-2026-63631），拆解“把内网当认证”在分布式推理、远程 MCP 与模型仓库里是如何失守的。",
  "readMins": 9,
  "chars": 3837,
  "wallpaper": "frieren-02.jpg"
 },
 {
  "slug": "long-context-kv-cache-gqa-to-mla",
  "title": "长上下文显存账：从 GQA、PagedAttention 到 MLA（多头潜在注意力）的 KV Cache 压缩",
  "date": "2026-12-29",
  "category": "AI原理",
  "tags": [
   "大模型原理",
   "KV Cache",
   "MLA",
   "长上下文"
  ],
  "excerpt": "用可手算的字节公式把两条正交的 KV Cache 优化主线讲透：PagedAttention 如何消除显存碎片，MLA 又如何借低秩潜在向量、矩阵吸收与解耦 RoPE 把每 token 占用压到传统 MHA 的 2% 左右。",
  "readMins": 9,
  "chars": 3573,
  "wallpaper": "frieren-03.jpg"
 },
 {
  "slug": "coding-agent-guardrails-and-eval-benchmarks",
  "title": "给 Agent 写的代码上保险：Coding Agent 的评审门禁、防破坏护栏与交付基准",
  "date": "2026-12-28",
  "category": "AI应用",
  "tags": [
   "Coding Agent",
   "工程门禁",
   "评测基准",
   "Agent Skills"
  ],
  "excerpt": "结合 AI 雷达收录的 SessionFarmer 论文（arXiv:2611.02440）与 gstack 工程实践，拆解 Coding Agent 从“能生成代码”走向“可安全合入生产”所需的评测闭环与三层门禁设计。",
  "readMins": 6,
  "chars": 2341,
  "wallpaper": "frieren-04.jpg"
 },
 {
  "slug": "js-agent-sandbox-escape-realm-boundary",
  "title": "Agent 沙盒逃逸边界：为什么 JS 隔离膜拦不住主机域函数（@enclave-vm/core 复盘）",
  "date": "2026-12-27",
  "category": "AI安全",
  "tags": [
   "AI安全",
   "沙盒逃逸",
   "Node.js",
   "Agent运行时"
  ],
  "excerpt": "以 CVSS 10.0 的 CVE-2026-129311 为样本，拆解 Node.js 双 VM 加 Proxy 隔离膜如何在四个安全级别上全部失守，并对照对比 JS 沙盒、WASM、容器与微虚拟机的真实防线。",
  "readMins": 7,
  "chars": 3084,
  "wallpaper": "frieren-05.jpg"
 },
 {
  "slug": "threejs-19-glb-strict-csp-wasm-practice",
  "title": "在严格 CSP 下渲染 19 个 GLB 模型：Three.js、Meshopt WASM 与移动端 HUD 降级实践",
  "date": "2026-12-26",
  "category": "AI项目",
  "tags": [
   "Three.js",
   "WebGL",
   "CSP",
   "WebAssembly"
  ],
  "excerpt": "拆解 860608.xyz/test/ 连续 3D 世界的前端安全与体验实践：18.14 MB 场景资产如何在零 'unsafe-eval' 的严格 CSP 下通过 'wasm-unsafe-eval' 解码，以及如何零侵入完成移动端 HUD 折叠降级。",
  "readMins": 7,
  "chars": 2939,
  "wallpaper": "frieren-06.jpg"
 },
 {
  "slug": "pdf-to-llm-context-parsing-pipeline-cost",
  "title": "复杂 PDF 到 LLM 上下文的最后一公里：文档解析管线的版面还原、分块与成本账",
  "date": "2026-12-25",
  "category": "AI应用",
  "tags": [
   "RAG",
   "文档解析",
   "MinerU",
   "上下文工程"
  ],
  "excerpt": "围绕 GitHub 趋势雷达上的 MinerU（opendatalab/MinerU），拆解朴素 PDF 文本提取为何拖垮 RAG 召回，对比四档解析路线的延迟与千页成本，并给出结构感知分块清单。",
  "readMins": 5,
  "chars": 2171,
  "wallpaper": "frieren-07.jpg"
 },
 {
  "slug": "inference-memory-bandwidth-wall-prefix-and-speculative",
  "title": "推理加速的带宽墙：从 Prefix Caching 到推测解码，哪些场景真的提速省钱",
  "date": "2026-12-24",
  "category": "AI原理",
  "tags": [
   "大模型推理",
   "Roofline",
   "Prefix Caching",
   "推测解码"
  ],
  "excerpt": "用 H100 SXM 的真实硬件参数算出 Prefill 与 Decode 的屋顶线拐点，厘清 Prefix Caching 与推测解码分别移动哪条瓶颈，以及什么并发下优化收益会归零甚至变负。",
  "readMins": 7,
  "chars": 2790,
  "wallpaper": "frieren-08.jpg"
 }
];

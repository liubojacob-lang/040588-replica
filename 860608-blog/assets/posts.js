/* 39 篇文章元数据；正文在 archives/<slug>/ 静态页中 */
window.POSTS = [
 {
  "slug": "t3code-coding-agent-control-plane",
  "title": "T3 Code：把 Claude Code、Codex 与本地编码 Agent 装进跨端统一控制面",
  "date": "2026-12-02",
  "category": "AI项目",
  "tags": [
   "AI",
   "Coding Agent",
   "开源项目"
  ],
  "excerpt": "当开发者同时在终端里跑着 Claude Code、Codex CLI 和 OpenCode 时，痛点很快从“模型够不够聪明”转移到“上下文与审批太割裂”：电脑前启动的长任务一走开就卡在命令行授权提示，不同 Agent 之间的线程与 Git Worktree 无法互通。",
  "readMins": 3,
  "chars": 1306,
  "wallpaper": "frieren-01.jpg"
 },
 {
  "slug": "claude-bughunter-85-redteam-skills",
  "title": "Claude-BugHunter：85 个红队与漏洞挖掘技能如何把 Agent 变成安全研究员",
  "date": "2026-12-01",
  "category": "AI安全",
  "tags": [
   "安全",
   "Agent Skills",
   "Claude Code"
  ],
  "excerpt": "通用大模型直接拿来做渗透测试或代码安全审计，往往存在三个硬伤：缺实战链条经验（只会泛泛背诵 OWASP Top 10）、报告缺乏证据卫生（截图中暴露 Cookie/PII），以及在长任务里轻易被 WAF 或复杂鉴权劝退。",
  "readMins": 3,
  "chars": 1438,
  "wallpaper": "frieren-02.jpg"
 },
 {
  "slug": "impeccable-design-vocabulary-and-slop-detector",
  "title": "Impeccable：给编码 Agent 装上设计词表与 62 条“AI 味”检测器",
  "date": "2026-11-30",
  "category": "AI应用",
  "tags": [
   "前端设计",
   "Agent Skills",
   "Anti-AI-Slop"
  ],
  "excerpt": "只要不给额外约束，几乎所有主流编码 Agent 生成的前端页面都会陷入同一套“AI 审美舒适区”：全站 Inter 字体、紫蓝渐变卡片嵌套卡片、白底配圆角小图标。",
  "readMins": 3,
  "chars": 1170,
  "wallpaper": "frieren-03.jpg"
 },
 {
  "slug": "hallmark-fifty-themes-anti-ai-slop-skill",
  "title": "Hallmark：Together AI 开源的 50 套材质主题与三级门禁设计 Skill",
  "date": "2026-11-29",
  "category": "AI应用",
  "tags": [
   "设计系统",
   "Agent Skills",
   "Together AI"
  ],
  "excerpt": "同样聚焦“去 AI 味（Anti-AI-Slop）”赛道，Together AI 本月开源的 Nutlope/hallmark （总 Star 65,219，月增 +19,575 ）走了一条与词表指令截然不同的架构路线：它把“先画定视觉材质，再逐区施工与冷启动浏览器的像素级复核”固化成了强制工程流水线。",
  "readMins": 3,
  "chars": 1210,
  "wallpaper": "frieren-04.jpg"
 },
 {
  "slug": "openmausbot-local-first-agent-roster-vm",
  "title": "OpenMausBot：给每个 AI 机器人配一台独立虚拟机的本地多智能体桌面",
  "date": "2026-11-28",
  "category": "AI项目",
  "tags": [
   "AI Agent",
   "桌面端",
   "虚拟机沙盒"
  ],
  "excerpt": "2026 年初夏短短七周内，Grok Bot、Meta Muse、OpenAI dots、Cue by Manus 等多款个人 Agent 产品密集登场，但它们有一个共同前提：模型、桌面环境与个人数据全盘托管在厂商云端。",
  "readMins": 2,
  "chars": 1020,
  "wallpaper": "frieren-05.jpg"
 },
 {
  "slug": "hyperframes-html-to-mp4-video-engine",
  "title": "HyperFrames：HeyGen 开源的 HTML 编程式 AI 视频剪辑与渲染引擎",
  "date": "2026-11-27",
  "category": "AI项目",
  "tags": [
   "AI 视频",
   "Agent Skills",
   "HeyGen"
  ],
  "excerpt": "长久以来，开发者想让编码 Agent 自动生成宣传片、产品 Demo 或动态数据图表视频，往往得绕道 Remotion 编写全套 React JSX 工程并配置繁重的打包器——而大模型最擅长的恰恰是零构建的纯 HTML/CSS/JS。",
  "readMins": 3,
  "chars": 1353,
  "wallpaper": "frieren-06.jpg"
 },
 {
  "slug": "magpie-unified-agent-gateway-and-privacy-masking",
  "title": "Magpie：把所有编码订阅池化为一处本地网关，并附带内存级隐私脱敏",
  "date": "2026-11-26",
  "category": "AI项目",
  "tags": [
   "模型网关",
   "隐私保护",
   "Go"
  ],
  "excerpt": "每位多模型重度用户都会遇到同一道窘境：付费订阅按客户端锁死（Claude 订阅只能喂 Claude Code，Codex 只能用 ChatGPT 额度），而一个工位往往装了三四个编码 Agent，每个工具的配置文件格式、Base URL 和环境变量又各不相同。",
  "readMins": 3,
  "chars": 1136,
  "wallpaper": "frieren-07.jpg"
 },
 {
  "slug": "deeptutor-agent-native-learning-workspace",
  "title": "DeepTutor：面向终身学习的 Agent-Native 多模态辅导工作台架构",
  "date": "2026-11-25",
  "category": "AI项目",
  "tags": [
   "多智能体",
   "RAG",
   "AI 教育"
  ],
  "excerpt": "港大 HKUDS 团队开源的 HKUDS/DeepTutor （总 Star 65,168，本月新增 +11,282 ，对应预印本 arXiv:2604.26962）在 2026 年完成了约 20 万行代码的 Agent-Native 重构并迭代至 v1.7.4 。",
  "readMins": 3,
  "chars": 1236,
  "wallpaper": "frieren-08.jpg"
 },
 {
  "slug": "ffmpeg-skill-41-tools-and-mcp-contract",
  "title": "ffmpeg-skill：41 个零云端视频工具与“运行时契约派生”MCP 设计哲学",
  "date": "2026-11-24",
  "category": "AI应用",
  "tags": [
   "FFmpeg",
   "MCP",
   "验证驱动"
  ],
  "excerpt": "让“懂 FFmpeg”的 Agent 直接拼装复杂命令行往往是一场灾难：它会盲猜帧率、挑错容器不兼容的编码器、把明明可以无损 Stream Copy 的片段强行重编码，或者没确认成品画面就直接汇报“已完成”。",
  "readMins": 3,
  "chars": 1189,
  "wallpaper": "frieren-09.jpg"
 },
 {
  "slug": "plannotator-human-in-the-loop-review-surface",
  "title": "Plannotator：让人类留在环路里的 Agent 计划批注与代码审阅台",
  "date": "2026-11-23",
  "category": "AI项目",
  "tags": [
   "人机协同",
   "代码审阅",
   "Agent 工作流"
  ],
  "excerpt": "当编码 Agent 一次性产出几百行实施计划（Plan）或跨十几个文件的 Git Diff 时，在黑底终端里用纯文字敲“第三点改成用 Redis，第 45 行再加个锁”效率极低。本月在 GitHub 新增 +6,417 Star 的 backnotprop/plannotator 为开发者打造了一个本地浏览器端的“人机协同审阅层”。",
  "readMins": 3,
  "chars": 1076,
  "wallpaper": "frieren-10.jpg"
 },
 {
  "slug": "minimind-64m-parameter-budget-vocab-kv-heads-ffn",
  "title": "64M 参数的去向：6400 词表、4 个 KV 头与 2432 的 FFN",
  "date": "2026-11-19",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "仓库自报的 64M 参数量可用默认配置逐模块复现： 4,915,200 + 8 × 7,374,528 + 768 = 63,912,192 ，与 README 标注的 64M 相差 0.14%。这个数字由三处非默认取值决定：词表固定 6400、KV 头数取 q 头数的一半、FFN 宽度按 π 取整到 64 的倍数。",
  "readMins": 14,
  "chars": 6053,
  "wallpaper": "frieren-11.jpg"
 },
 {
  "slug": "cross-encoder-rerank-cost-token-budget",
  "title": "交叉编码器的重排成本：512 token 预算、候选数线性与分块打分",
  "date": "2026-11-18",
  "category": "AI应用",
  "tags": [
   "AI",
   "大模型"
  ],
  "excerpt": "重排阶段的推理成本由候选数与每对输入长度之积决定，模型规模只贡献一个常数因子。BGE 系列的官方 transformers 示例把 max_length 写成 512，本机用同一份 tokenizer 实测，1854 字的技术文档在该预算下只有 35.7% 的字符进入编码器；Cohere 的 reran…",
  "readMins": 12,
  "chars": 4863,
  "wallpaper": "frieren-12.jpg"
 },
 {
  "slug": "flashattention-block-size-sram-exp-cycles",
  "title": "FlashAttention 块大小的来源与失效点：SRAM 账、exp 周期与 256 维降级",
  "date": "2026-11-17",
  "category": "AI原理",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "FlashAttention 的块大小由片上 SRAM 容量与 head_dim 直接决定，FlashAttention 论文 Algorithm 1 把它写成 Bc=⌈M/4d⌉，其中 4 来自每个行块与列块常驻的四块 B×d 数据。",
  "readMins": 14,
  "chars": 6025,
  "wallpaper": "frieren-13.jpg"
 },
 {
  "slug": "deepep-sm-qp-analytical-estimation",
  "title": "DeepEP V2 的 SM 与 QP 解析估计：从 rank 数查表到带宽模型",
  "date": "2026-11-15",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "DeepEP 在 V2 中删掉了按 EP 规模查表的通信配置，SM 与 QP 数量改由带宽配比解析计算（ deep_ep/buffers/ep.py::get_theoretical_num_sms ，v2.5，最近提交 2026-10-21）。",
  "readMins": 14,
  "chars": 6020,
  "wallpaper": "frieren-14.jpg"
 },
 {
  "slug": "rrf-k-consensus-radius-and-window-truncation",
  "title": "RRF 融合常数 k 的取值边界：从 60 到 2 的共识半径变化",
  "date": "2026-11-14",
  "category": "AI应用",
  "tags": [
   "AI",
   "大模型"
  ],
  "excerpt": "RRF（Reciprocal Rank Fusion）只有一个可调常数 k ，它决定排名多深处仍被计入共识。 k=60 时，同时出现在两个列表第 61 位的文档，得分高于只在单个列表排第 1 的文档； k=2 时该临界值降到第 3 位。",
  "readMins": 12,
  "chars": 5224,
  "wallpaper": "frieren-15.jpg"
 },
 {
  "slug": "yarn-rope-correction-range-and-attention-scaling",
  "title": "YaRN 外推的三处参数边界：旋转次数阈值、attention scaling 平方项与 factor 退化",
  "date": "2026-11-13",
  "category": "AI原理",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "YaRN 在 transformers 5.22.2 中只做两件事：按原始上下文内完成的旋转次数把逆频率轴切成三段，再给 cos/sin 乘一个标量。三段的边界由 rope_theta 与原始训练长度决定， factor 只改变被插值段的压缩比。",
  "readMins": 16,
  "chars": 6657,
  "wallpaper": "frieren-16.jpg"
 },
 {
  "slug": "prefix-cache-cache-salt-hash-chain-isolation",
  "title": "cache_salt 加在第 0 个块：前缀缓存的租户隔离与哈希碰撞边界",
  "date": "2026-11-12",
  "category": "AI安全",
  "tags": [
   "AI",
   "大模型",
   "AI安全"
  ],
  "excerpt": "vLLM v0.33.0 的 prefix cache 默认开启， CacheConfig.enable_prefix_caching 的默认值为 True ；块哈希由父块哈希、块内 token 与若干额外键组成， cache_salt 只在该请求的第 0 个块参与计算。",
  "readMins": 11,
  "chars": 4461,
  "wallpaper": "frieren-17.jpg"
 },
 {
  "slug": "codex-security-deep-scan-budget-dedup",
  "title": "扫描预算即调度参数：Codex Security 的 Deep 批次、96 小时上限与去重合并",
  "date": "2026-11-11",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "Codex Security 把仓库漏洞扫描实现为受预算约束的作业调度：Deep 模式的发现期限是强制截止，默认值与上限同为 5760 分钟（96 小时）；批次之间按源码位置、引用代码与弱点描述三项合并；Standard 模式的时间参数只是建议值，默认不设。",
  "readMins": 11,
  "chars": 4533,
  "wallpaper": "frieren-18.jpg"
 },
 {
  "slug": "binary-quantization-correction-factor-and-rescore",
  "title": "二值量化的 0.8 修正因子与 1/√D 误差界：rescore 由间距比决定",
  "date": "2026-11-10",
  "category": "AI应用",
  "tags": [
   "AI",
   "大模型"
  ],
  "excerpt": "一比特量化把单位向量每一维压成一个符号位。1024 维向量的检索码为 128 字节，float32 需要 4096 字节，压缩比 32 倍。代价落在内积估计上：误差随维度按 1/√D 收缩，量级可解析。D=1024、采用实测修正因子时，单条内积估计的标准差为 0.024，ε0=1.9 对应的置信半宽为 0.045。",
  "readMins": 11,
  "chars": 4568,
  "wallpaper": "frieren-19.jpg"
 },
 {
  "slug": "harness2-recursive-agent-harnessing",
  "title": "Harness² 的两层递归：八个可编辑组件与基准闭环",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "项目是什么 google-research/harness2 是 2026-10-06 新建的 Agent harness 优化框架，论文编号 arXiv:2610.14224，约 2.3 万 star。",
  "readMins": 7,
  "chars": 2754,
  "wallpaper": "frieren-20.jpg"
 },
 {
  "slug": "indra-ocr-1m-param-cpu-pipeline",
  "title": "76 MB 的 CPU OCR：Indra 的脚本分路、文本层策略与精度边界",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "项目是什么 datalab-to/indra 是 2026-10-13 新建的 OCR 项目，把 PDF 与图片转成 Markdown、纯文本或带坐标框的 JSON。",
  "readMins": 6,
  "chars": 2569,
  "wallpaper": "frieren-21.jpg"
 },
 {
  "slug": "deepinfer-offline-inference-env-switches",
  "title": "DeepInfer 开源了什么：离线推理的环境变量开关与服务化缺口",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "项目是什么 deepseek-ai/DeepInfer 是 DeepSeek 在 2026-10-16 新建并开源的推理框架，仓库说明其用于支撑 DeepSeek 的大规模生产服务，本次开源的是其中的 离线推理 部分，约 2.6 万 star。",
  "readMins": 6,
  "chars": 2511,
  "wallpaper": "frieren-22.jpg"
 },
 {
  "slug": "claude-mem-hooks-worker-three-step-search",
  "title": "hook 写入、worker 观察、三段检索：claude-mem 的上下文预算与边界",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "项目是什么 thedotmack/claude-mem 是一个给编码 Agent 做跨会话记忆的插件，2026-11-10 位于 GitHub Trending 周榜第 6、月榜第 6。",
  "readMins": 7,
  "chars": 2927,
  "wallpaper": "frieren-23.jpg"
 },
 {
  "slug": "agent-browser-ref-lifecycle-config-trust",
  "title": "ref 绑在 DOM 节点上：agent-browser 的快照循环与配置信任边界",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "项目是什么 vercel-labs/agent-browser 是 Vercel Labs 出品的 Rust 命令行浏览器，2026-11-10 位于 GitHub Trending 日榜第 7、周榜第 8。",
  "readMins": 8,
  "chars": 3161,
  "wallpaper": "frieren-24.jpg"
 },
 {
  "slug": "agent-skills-progressive-disclosure-trigger-eval",
  "title": "description 承担全部触发责任：Agent Skills 的三级加载与触发回归",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "项目是什么 anthropics/skills 是 Anthropic 官方的 Agent Skills 示例库与规范入口，2026-11-10 位居 GitHub Trending 日榜第 1、周榜第 3。",
  "readMins": 6,
  "chars": 2638,
  "wallpaper": "frieren-25.jpg"
 },
 {
  "slug": "svdquant-w4a4-low-rank-branch-diffusion",
  "title": "W4A16 对扩散模型无效：SVDQuant 用 16 位低秩分支吸收离群值",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "SVDQuant 的出发点是一条否定结论：对扩散模型做权重 4-bit、激活 16-bit 的量化，加速为零。12B 的 FLUX.1 上，它把权重与激活同时压到 4 bit（W4A4），显存降到 BF16 版本的 1/3.5，在 16 GB 笔记本 4090 上比 NF4 的 W4A16 基线快 3.0 倍。",
  "readMins": 7,
  "chars": 3072,
  "wallpaper": "frieren-26.jpg"
 },
 {
  "slug": "sageattention2-int4-qk-fp22-accumulator",
  "title": "INT4 的 QK^T 与 13 位尾数的 FP8 累加器：SageAttention2 的两个精度陷阱",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "注意力有两个矩阵乘：QK^T 决定分数，PV 决定输出。SageAttention 把前者压到 INT8、后者压到 FP8，在 RTX4090 上峰值 341 TOPS，比 FlashAttention2 快约 2.1 倍；升级到 SageAttention2 后 QK^T 换成 INT4、PV 换成…",
  "readMins": 8,
  "chars": 3244,
  "wallpaper": "frieren-27.jpg"
 },
 {
  "slug": "kimi-k3-single-cpu-mxfp4-expert-cache",
  "title": "8 GB 内存跑 2.78 万亿参数：MXFP4 直接乘与 0% 命中的专家缓存",
  "date": "2026-11-10",
  "category": "AI项目",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "一个 2.78 万亿参数的 MoE 模型，摊开是 1.56 TB 的 96 个分片；用一份 176 KB 的 C99 代码在单颗 CPU 上跑完，8 GB 内存的机器上每个 token 26.5 秒，峰值常驻 8.24 GB。同一份权重在 128 GB 以上的机器上降到 5.6 秒，输出逐字节一致，只换时钟。",
  "readMins": 8,
  "chars": 3202,
  "wallpaper": "frieren-28.jpg"
 },
 {
  "slug": "fp8-training-tile-scaling-128-element-accumulation",
  "title": "FP8 训练的精度来源：1×128 分块缩放与 128 元素累加",
  "date": "2026-11-09",
  "category": "AI原理",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "论文称，Fprop、Dgrad、Wgrad 三个 GEMM 全部以 FP8 执行时，理论算力相对 BF16 翻倍。DeepSeek-V3 在 16B 与 230B 两个 MoE 规模上对比了 FP8 与 BF16 训练，分别跑完 1.33T 与约 0.9T token 后，FP8 模型的损失相对误差始终…",
  "readMins": 10,
  "chars": 4201,
  "wallpaper": "frieren-29.jpg"
 },
 {
  "slug": "moe-routing-balance-aux-loss-floor",
  "title": "辅助损失的下界是 top-k：MoE 路由均衡的两种作用点",
  "date": "2026-11-08",
  "category": "AI原理",
  "tags": [
   "AI",
   "大模型"
  ],
  "excerpt": "辅助损失的返回值下界等于 top-k。transformers 的 Mixtral 实现中， load_balancing_loss_func 在 8 专家、top-2、完全均衡的路由上返回 2.0，在均衡塌陷到两个专家各占一个槽位时返回 8.0，0 不可达。把绝对值当作均衡程度的度量会读错方向，可用的信号只有相对 top_k 的偏离量。",
  "readMins": 9,
  "chars": 3733,
  "wallpaper": "frieren-30.jpg"
 },
 {
  "slug": "control-token-llama3-chat-template-encode",
  "title": "控制 token 属于词表而非文本：Llama-3 聊天模板的角色边界与 encode 行为",
  "date": "2026-11-08",
  "category": "AI安全",
  "tags": [
   "AI",
   "大模型",
   "AI安全"
  ],
  "excerpt": "Llama-3 的对话结构由 <|start_header_id|> 、 <|end_header_id|> 、 <|eot_id|> 划界，这三个字符串在词表里是独立 id：128006、128007、128009。",
  "readMins": 10,
  "chars": 4294,
  "wallpaper": "frieren-01.jpg"
 },
 {
  "slug": "gguf-q4-k-m-superblock-144-bytes",
  "title": "Q4_K_M 不是 4.5 bit：GGUF 超级块的 144 字节与两级尺度",
  "date": "2026-11-06",
  "category": "AI项目",
  "tags": [
   "开源项目",
   "大模型",
   "AI"
  ],
  "excerpt": "Q4_K_M 在模型文件名里被当成「4.5 bit/权重」。按 llama.cpp 的取型规则逐张量推算，一个 Llama-3-8B 结构的 Q4_K_M 文件落在约 4.89 bpw。 _M 后缀并不指向一种独立的量化格式；它是一组按张量类别与层号分配位宽的规则，作用在 block_q4_K 这个 144 字节的超级块之上。",
  "readMins": 9,
  "chars": 3788,
  "wallpaper": "frieren-02.jpg"
 },
 {
  "slug": "prompt-caching-hit-rate-and-cost",
  "title": "缓存命中率不是相似度：提示缓存的账，和四种把它打掉的写法",
  "date": "2026-11-06",
  "category": "AI应用",
  "tags": [
   "AI",
   "大模型"
  ],
  "excerpt": "缓存命中与否，取决于你能否完整复用某个已经落盘的前缀单元，而不是「前缀有多少重合」。DeepSeek 的上下文缓存默认开启，命中价是未命中价的 1/50，但只要把时间戳这类每次都变的东西放在最前面，命中率就是 0，而且不会有任何报错。 一、命中的单位是「前缀单元」，不是「前缀」 KV cache 只依赖前缀，这一点决定了缓存能成立。",
  "readMins": 6,
  "chars": 2407,
  "wallpaper": "frieren-03.jpg"
 },
 {
  "slug": "speculative-decoding-bandwidth-bound-limits",
  "title": "猜 token 却不改分布：推测解码的收益从哪来，又在哪里归零",
  "date": "2026-11-05",
  "category": "AI原理",
  "tags": [
   "AI",
   "大模型"
  ],
  "excerpt": "推测解码（speculative decoding）不改输出分布，它只是把\"每步搬一遍权重\"换成\"每步算 γ+1 个位置\"。收益上限由显存带宽决定，不由算法决定。所以大批量场景下装了它基本没有变化，这不是配置错了。",
  "readMins": 7,
  "chars": 2875,
  "wallpaper": "frieren-04.jpg"
 },
 {
  "slug": "indirect-prompt-injection-why-filters-fail",
  "title": "一封没人点开的邮件就够了：间接提示注入为什么过滤不掉",
  "date": "2026-11-05",
  "category": "AI安全",
  "tags": [
   "AI安全",
   "大模型",
   "AI"
  ],
  "excerpt": "提示注入不是\"还没修好的 bug\"，而是指令和外部数据共用同一个 token 流必然长出来的权限问题。2025 年 10 月 OpenAI、Anthropic、DeepMind 十四位作者合写的一篇论文，把 12 个已发表防御全部打穿，多数破防率超过 90%——而这些防御原本自报的成功率接近 0。",
  "readMins": 6,
  "chars": 2649,
  "wallpaper": "frieren-05.jpg"
 },
 {
  "slug": "constrained-decoding-json-mode-tradeoffs",
  "title": "让模型只输出合法 JSON：约束解码做了什么，代价是什么",
  "date": "2026-11-04",
  "category": "AI应用",
  "tags": [
   "AI",
   "大模型"
  ],
  "excerpt": "JSON mode 不是提示词写得好，而是每一步采样之前把非法 token 的概率直接改成 0。它能保证语法合法，但也会改变生成路径——最坏的情况是把链式推理一起切掉。 提示词为什么管不住 JSON 模型每一步只做一件事：从当前分布里采一个 token。提示词只是让合规 token 的概率变高，没有把违规 token 的概率变成 0。",
  "readMins": 7,
  "chars": 2821,
  "wallpaper": "frieren-06.jpg"
 },
 {
  "slug": "kv-cache-paged-attention-memory-math",
  "title": "KV cache 才是显存黑洞：PagedAttention 到底解决了什么",
  "date": "2026-11-04",
  "category": "AI原理",
  "tags": [
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "8B 模型用 fp16 存权重只有 16 GB，一张 80 GB 的卡却经常只能维持个位数并发。缺口不在权重，在 KV cache，以及推理框架为它预留、却永远用不上的那部分空间。PagedAttention 解决的不是「算得快」，而是让这块缓存不再有虚耗的零头。",
  "readMins": 6,
  "chars": 2504,
  "wallpaper": "frieren-07.jpg"
 },
 {
  "slug": "model-weights-are-code-pickle-safetensors",
  "title": "加载模型就是执行代码：pickle、safetensors 与扫描器的信任边界",
  "date": "2026-11-04",
  "category": "AI安全",
  "tags": [
   "AI安全",
   "AI",
   "大模型",
   "开源项目"
  ],
  "excerpt": "torch.load(\"model.bin\") 这一行执行的不只是\"读文件\"。字节被交给 unpickler，而 unpickler 会按文件内容去调用任意函数。真正要防的不是\"权重里藏了后门\"，而是\"这个权重文件已经在你的机器上跑过东西\"。safetensors 被推成默认格式，不是因为它校验更严，而是因为它没有反序列化钩子这一层。",
  "readMins": 8,
  "chars": 3245,
  "wallpaper": "frieren-08.jpg"
 },
 {
  "slug": "lightpanda-zig-headless-browser-for-ai-agents",
  "title": "Lightpanda：用 Zig 从零写的无头浏览器，为什么它比 Chrome 更适合 AI Agent",
  "date": "2026-11-03",
  "category": "AI项目",
  "tags": [
   "AI",
   "开源项目"
  ],
  "excerpt": "Chrome 给 Agent 的是一整台浏览器，而 Agent 通常只需要 DOM 和 JS 执行结果。Lightpanda 用 Zig 重写了一个浏览器，砍掉渲染和多媒体，只留解析与执行。官方基准里抓 933 个页面，它的峰值内存是 123MB，Chrome 是 2GB。",
  "readMins": 3,
  "chars": 1360,
  "wallpaper": "frieren-09.jpg"
 }
];

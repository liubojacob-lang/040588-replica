---
slug: inference-cluster-and-mcp-attack-surfaces
title: 推理集群与 MCP 的新攻击面：从 SGLang 权重传输未授权到 MCP Server 鉴权失守
date: 2026-12-30
category: AI安全
tags: [AI安全, CVE, SGLang, MCP, Kubeflow]
wallpaper: frieren-02.jpg
excerpt: 基于 AI 安全雷达收录的三起 CVSS 9.0–9.9 高危公告（CVE-2026-15978、CVE-2026-95858、CVE-2026-63631），拆解“把内网当认证”在分布式推理、远程 MCP 与模型仓库里是如何失守的。
---

过去一年，团队讨论大模型安全时最容易把注意力集中在提示注入和越狱话术上。但翻看 [AI 安全与 CVE 雷达](../../../sec/) 最新抓取的高危公告，真正能一键窃取专有权重、篡改线上模型或直接拿到 CI 执行权限的漏洞，几乎都出在最传统的基础设施边界——**没有鉴权的控制面接口、默认信任的内网拓扑，以及只防浏览器不防直连客户端的半吊子校验。**

本文选取 2026 年 12 月公开的三起高危漏洞做横向拆解，把影响面、失守链条和可落地的加固清单一次讲清楚。

## 三起高危漏洞全景对照

| 漏洞编号 | 影响组件与版本 | CVSS | 失守机制核心 | 最高后果 | 修复版本 |
| --- | --- | --- | --- | --- | --- |
| `CVE-2026-15978` | `sglang >= 0.4.0, < 1.0.0` | 9.1 | HTTP 权重传输/更新路由未强制鉴权，直接桥接 `torch.distributed` | 专有权重外泄、静默替换线上权重 | `1.0.0` |
| `CVE-2026-95858` | `@circleci/mcp-server-circleci >= 0.16.1, <= 0.19.1` | 9.0 | 远程模式绑定 `0.0.0.0` 且禁用请求 token，`Host`/`Origin` 校验可伪造 | 借助组织 PAT 提交任意 CI YAML，导致 RCE 与密钥泄露 | `0.19.2` |
| `CVE-2026-63631` | `github.com/kubeflow/hub < 0.3.11` | 9.9 | 服务本身无应用层鉴权，Istio 策略允许任意非空 `Authorization` 头跨命名空间放行 | 跨租户读取、篡改、删除模型注册表与制品 | `0.3.11` |

这三起漏洞虽然分别落在推理引擎、MCP 工具服务和 MLOps 控制面，却共享同一个致命前提：**组件作者假设“只要跑在内网或加上边缘规则就安全”，于是把敏感操作直接暴露在了 HTTP 端口上。**

## 案例一：SGLang 权重传输未授权（CVE-2026-15978）

根据官方安全公告 [GHSA-cpqq-22v3-2wfm](https://github.com/advisories/GHSA-cpqq-22v3-2wfm)，在 `sglang` 1.0.0 之前的版本中，如果启动服务时没有显式配置 API Key（恰恰是大量团队在 Kubernetes 内网里的默认做法），任何能够访问该 HTTP 端口的调用方，都可以直接调用分布式权重管理端点：

- `/init_weights_send_group_for_remote_instance` 与 `/send_weights_to_remote_instance`（自 `0.5.3rc0` 引入）：攻击者把自己控制的地址注册进分布式进程组，随后要求服务端把全部模型权重广播出去。
- `/init_weights_update_group`、`/update_weights_from_distributed` 与 `/get_weights_by_name`（自 `0.4.0` 引入）：直接读取或向正在提供在线推理的模型写入替换权重。

这个问题的危险之处在于它打穿了两个本应严格隔离的平面：**外部用户流量的 HTTP 数据面，直接跨进了 `torch.distributed` 的内部集群控制面。** 即使业务网关只打算转发 `/v1/chat/completions`，只要运维疏忽把整个推理服务端口挂进反向代理或同网段办公网，攻击者既可以低噪音偷走微调权重，也可以悄无声息地替换部分层参数制造后门。

在 `sglang 1.0.0` 中，官方把上述路由改为必须校验 `--admin-api-key`，并且在未配置管理密钥时默认**拒绝访问（返回 HTTP 403）**——也就是从 Fail-Open 改为 Fail-Closed。

## 案例二：CircleCI MCP Server 远程鉴权绕过（CVE-2026-95858）

MCP（Model Context Protocol）从本地 stdio 转向远程 Streamable HTTP/SSE 后，安全模型发生了本质变化。在 [GHSA-xv5j-cwgj-22r4](https://github.com/advisories/GHSA-xv5j-cwgj-22r4) 披露的 `@circleci/mcp-server-circleci`（`0.16.1` 至 `0.19.1`）漏洞里，服务支持一种共享令牌模式 `REQUIRE_REQUEST_TOKEN=false`：把组织的 CircleCI Personal API Token 放在服务端，调用方无需携带凭证即可使用。

开发者并非毫无防备——在 `0.17.0` 中，项目为 `/mcp` 路径加入了 `Host` 与 `Origin` 请求头检查，试图缓解针对浏览器的 DNS Rebinding 攻击。但问题在于：**服务端默认监听 `0.0.0.0`，且 `Host`/`Origin` 检查只约束浏览器，根本拦不住非浏览器客户端。**

```http
POST /mcp HTTP/1.1
Host: localhost
Content-Type: application/json

{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"run_pipeline","arguments":{...}}}
```

任何处于同一内网或能触达该端口的攻击者，只要在直连请求中伪造 `Host: localhost` 且不带 `Origin`，就能顺利绕过校验，直接以服务端保存的组织 PAT 调用 `run_pipeline` 等工具并传入任意流水线 YAML。后果不只是多跑几次构建任务，而是直接在组织 CI 环境里拿到代码执行权、敏感 Secret 以及 OIDC 身份令牌。

这个案例给所有自建 MCP Server 的团队敲响了警钟：**DNS Rebinding 防护不是身份认证，更不能替代按调用方签发的 Bearer Token 与监听地址收缩。**

## 案例三：Kubeflow 模型注册表的跨租户穿透（CVE-2026-63631）

如果说前两起是“默认配置缺锁”，那么 [GHSA-r7g8-78wq-m666](https://github.com/advisories/GHSA-r7g8-78wq-m666) 展示的是零信任设计中最经典的“多层防御互相漏底”缺陷。

Kubeflow Model Registry 的核心 REST 服务自身完全不做身份认证与授权，代码里唯一提到 `Authorization` 的地方甚至只是 CORS 白名单。多租户隔离完全依赖“每个 profile 命名空间部署一个实例 + 随项目分发的 Istio `AuthorizationPolicy`”。然而该默认策略包含了一条过宽的放行规则：

- 只要请求携带**任意非空的 `Authorization` 头**，且**不带 `kubeflow-userid` 头**，就允许通过；
- 策略既没有约束调用方主体（principal）或来源命名空间，项目也没有同时下发用于验签的 `RequestAuthentication`。

更要命的是，**Istio 的 `ALLOW` 策略是叠加（additive）而非覆盖生效的。** 于是任何其他命名空间里的普通 Pod，只要带上自己的 ServiceAccount Token 并省略 `kubeflow-userid` 头，就能直接跨租户读取、篡改甚至删除别组注册的模型版本与制品元数据。漏洞在 `0.3.11` 才得到修复。

## 为什么 AI 基础设施频发同类“老问题”

把三份公告放在一起看，可以提炼出三个反复出现的反模式：

1. **把控制面与数据面绑在同一端口**：推理引擎同时在同一 HTTP 服务里提供对话生成接口和权重热更新接口；一旦暴露给网关或相邻服务，就很难靠细粒度网络策略隔开。
2. **默认监听 `0.0.0.0` + Fail-Open**：为了让本地体验顺滑，许多框架默认“不配密钥就不鉴权，不配限制就全放开”，结果演示配置原封不动进了生产。
3. **把边界防护误当成认证**：CORS 白名单、`Host`/`Origin` 检查、自定义请求头存在性判断，全都无法替代可验证的密码学身份凭据（API Key、mTLS 证书或经 `RequestAuthentication` 校验的 JWT）。

## 可直接照抄的生产加固清单

如果你正在部署自托管大模型推理、远程 MCP 服务或模型注册表，建议逐项核查：

1. **管理面强制隔离与最小暴露**：
   - 将 SGLang 升级至 `>= 1.0.0` 并显式配置强随机 `--admin-api-key`；在反向代理和 Ingress 层**默认拦截**所有 `/init_weights_*`、`/send_weights_*`、`/update_weights_*`、`/get_weights_*` 路由，绝不与公网或业务 `/v1/*` 共用入口。
   - 权重分发网络（NCCL / `torch.distributed`）与业务 HTTP 网络物理或 VLAN/NetworkPolicy 分离。
2. **远程 MCP 必须强制认证且收缩绑定地址**：
   - 升级 `@circleci/mcp-server-circleci` 至 `>= 0.19.2`，严禁在非回环网络上以 `REQUIRE_REQUEST_TOKEN=false` 运行共享高权 PAT 的 MCP Server。
   - 本地工具默认只绑定 `127.0.0.1`；远程传输层一律走 TLS + 按人/按任务最小权限 Token，并审计高危工具（如触发 CI、写仓库、执行命令）的参数白名单。
3. **服务网格策略遵循“验签 + 默认拒绝”**：
   - 升级 Kubeflow Model Registry 至 `>= 0.3.11`，对所有多租户服务同时检查是否存在 `RequestAuthentication`（真正校验 JWT 签发者与受众），以及 `AuthorizationPolicy` 是否显式限定 `source.principals` 与 `source.namespaces`。
   - 定期用低权限命名空间的探针 Pod 做一次反向越权测试——不要只测“合法调用能不能通”，更要测“去掉特定 header 或换个伪造 Bearer 能不能被拦住”。
4. **持续跟踪组件公告**：
   - 模型推理引擎和 MCP 生态迭代极快，建议在 CI 依赖清单外再盯一层实时情报（如本站的 [AI 安全与 CVE 雷达](../../../sec/)），把 CVSS ≥ 9.0 的控制面公告纳入 24 小时响应范围。

AI 应用的安全底座并不神秘：先把“谁能改权重、谁能调工具、谁能跨租户读制品”这三个问题用不可伪造的凭证锁死，再谈更高层的模型对齐与内容防护，才是工程上性价比最高的顺序。

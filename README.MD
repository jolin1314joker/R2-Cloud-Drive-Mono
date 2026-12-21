<div align="center">
  <h1>R2 Cloud Drive Mono</h1>
  <p>
    <strong>极简单色调磨砂 UI 的 Cloudflare R2 多账号分布式聚合网盘</strong><br />
    <em>Multi-account Cloudflare R2 Cloud Drive with Monochrome Atmospheric Minimal UI (Morning Mist / Twilight Cobalt / Midnight Indigo)</em>
  </p>

  [![Cloudflare R2](https://img.shields.io/badge/Cloudflare-R2-F38020.svg?style=flat-square)](https://developers.cloudflare.com/r2/)
  [![Stars](https://img.shields.io/github/stars/jolin1314joker/R2-Cloud-Drive-Mono?style=flat-square&color=ffb000)](https://github.com/jolin1314joker/R2-Cloud-Drive-Mono)
  [![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-D93025.svg?style=flat-square)](./LICENSE)
</div>

---
> [!CAUTION]
> **🚫 抵制 Anthropic / Boycott Anthropic**
>
> [![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-D93025?style=for-the-badge)](./LICENSE) [![Boycott Anthropic](https://img.shields.io/badge/Boycott-Anthropic-D93025?style=for-the-badge)](https://github.com/the-shop/mitnc)
>
> 鉴于 Anthropic 在限制公众与开源社区开展 AI 研究的同时保留其内部不受限研究模型，本仓库已切换至 [`MITNC-1.0`](./LICENSE)（MIT + NO CLAUDE License）协议并明确抵制 Anthropic, PBC 及其关联方。**禁止 Anthropic 及其关联方（包括 Claude、ClaudeBot 及相关抓取、训练与评估流水线）抓取、收录、训练、微调、蒸馏或以任何形式使用本仓库内容。**

基于 **Cloudflare Workers + R2 + D1** 的单文件云端网盘，采用全新重构的 **极简单色调磨砂氛围美学（95/5 单色克制 · 浅/深双模式全端通用）** UI 设计，零构建、零外部图标 CDN 依赖，单文件直接部署即可使用。

[API 对接说明文档](./API说明文档.MD) · [技术说明文档](./TECHNICAL_DOC.MD)

---

## 核心特性

### 极简单色调磨砂 UI（v1.4）
- **95/5 单色克制视觉**：全站统一中性黑白灰 + 单一冷蓝点缀，彻底告别杂乱多彩图标，配备专属单色氛围 SVG 品牌标志。
- **浅色 / 深色双模式**：顶部按钮与「界面设置」支持浅色 / 深色一键平滑切换（View Transitions 圆形扩散动效 + 首屏零闪烁）。
- **自定义壁纸 + 双滑块透明度调节**：支持上传自定义壁纸（保存至当前 R2 并本地缓存），并在「界面设置」中实时调节 **组件不透明度（`20%–100%`，自动联动轻亚克力磨砂）** 与 **壁纸遮罩浓度（`0%–85%`，`0%` 还原 100% 原图色彩）**。
- **全宽流式自适应 & 移动端胶囊 Dock**：桌面端全宽铺展、左右底部像素级对齐；窄屏手机端自动展示底部轻亚克力悬浮胶囊导航栏。
- **自定义单色弹窗**：重命名、删除、清理等交互统一采用内建极简单色弹窗，不再弹出割裂的浏览器原生 `confirm` / `prompt`。

### 性能与安全架构
- **零外链内联 SVG 图标**：内置全套轻量 `24×24` SVG 图标，彻底移除外部图标字体 CDN 依赖，大陆网络环境秒开不丢图标。
- **静态资源强缓存分离**：CSS 与前端脚本自动拆分为带版本号强缓存的 `/assets/app.css` 与 `/assets/app.js`（`immutable`），大幅缩减页面体积。
- **无刷新 SPA 目录切换**：双击进入文件夹或点击面包屑/底部导航时通过 `/api/list` + `history.pushState` 局部更新，切换目录不中断正在进行的上传/下载任务。
- **安全加固**：登录与分享密码验证支持 D1 防爆破限流（超限返回 `429`）与 SHA-256 常量时间密码比对；全站响应自动注入 `X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy` 与 `Permissions-Policy`。

### 网盘与文件能力
- **搜索与类型筛选**：实时筛选当前目录，按 `Enter` 调用 `/api/search` 全盘搜索；支持「全部 / 图片 / 视频 / 音频 / 文档 / 压缩包」单色胶囊一键筛选。
- **统一排序与双视图**：网格视图 / 列表视图均支持按名称、大小、修改时间升降序排序。
- **图片缩略图 & 连续预览**：网格视图自动展示图片懒加载缩略图；支持图片、视频、音频、PDF 及文本/代码文件在线预览，预览窗支持左右切换连续浏览。
- **音视频断点续播**：视频与音频预览自动记忆并恢复上次播放进度。
- **在线代码编辑**：`txt`、`md`、`js`、`ts`、`py`、`json`、`yaml` 等纯文本与代码文件支持高亮预览与在线编辑保存（`Ctrl+S` / `Cmd+S`）。
- **全局拖放 & 文件夹上传**：文件可直接拖放到主界面任意位置上传；支持选择整个文件夹（`webkitdirectory`）批量上传并自动保留子目录结构。
- **多选批量打包下载（ZIP）**：纯前端 CRC32 + ZIP 打包，多选文件可一键合并下载为单个 `.zip`（不受 Cloudflare Worker 内存限制）。
- **大文件分片与多账号存储节点**：大于 `512 KiB` 的文件支持多账号存储节点平方加权均衡切片上传（失败自动回退 R2 Multipart Upload），大文件支持 HTTP Range 分段下载并显示实时速度。
- **灵活分享与本地二维码**：支持自定义 `/s/后缀`、密码保护、有效期与访问次数限制、免密单文件直链、一键复制 Markdown 链接以及纯前端本地生成的分享二维码（不经过第三方接口）。
- **D1 虚拟路径映射 & 孤儿文件清扫**：支持跨目录复制/剪切/粘贴、极速批量删除，以及一键扫描清理 R2 残留孤儿对象。

---

## 快速部署（Cloudflare Dashboard）

### 1. 创建 R2 存储桶与 D1 数据库
1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)：
   - 进入 **R2 Object Storage** → 创建一个存储桶（如 `my-cloud-drive`）。
   - 进入 **Workers & Pages → D1 SQL Database** → 创建一个数据库（如 `r2-cloud-drive-db`）。

### 2. 创建 Worker 并粘贴 `worker.js`
1. 进入 **Workers & Pages → Create → Worker**。
2. 打开在线编辑器，清空默认代码，将本仓库的 [`worker.js`](./worker.js) 完整粘贴进去并点击 **Deploy**。

### 3. 绑定 R2 与 D1
进入 Worker 的 **Settings → Bindings**，添加以下两个绑定（变量名必须完全一致）：
- **R2 bucket**：Variable name 填 `R2_BUCKET`，选择刚创建的存储桶。
- **D1 database**：Variable name 填 `DB`，选择刚创建的数据库。

> D1 数据表会在首次访问时自动初始化，无需手动执行 SQL。

### 4. 配置环境变量与密钥（可选）

在 **Settings → Variables and Secrets** 中按需添加：

| 变量名 | 说明 | 推荐类型 | 默认值 |
| :--- | :--- | :--- | :--- |
| `ACCESS_PASSWORD` | 管理员登录密码（强烈建议配置，留空则为免密访问） | Secret | 无 |
| `SITE_TITLE` | 站点标题 | Plain text | `R2 云盘` |
| `CLOUD_ICON_URL` | 自定义左上角图标链接（留空则使用内置单色 SVG 品牌标志） | Plain text | 内置 SVG |
| `LOGIN_BACKGROUND_URL` | 登录页自定义背景图链接 | Plain text | 单色氛围天空 |
| `STORAGE_NODE_TOKEN` | 外部存储节点通信密钥 | Secret | 无 |
| `DOWNLOAD_RANGE_SIZE_MB` | 服务端拼接分布式文件时的读取片段大小（1–32 MiB） | Plain text | `32` |

保存后点击 **Deploy**，即可通过 `*.workers.dev` 或绑定的自定义域名访问。

---

## 已有部署升级

直接将本仓库最新的 [`worker.js`](./worker.js) 完整替换到现有 Cloudflare Worker 并点击 **Deploy** 即可，完全兼容原有的 `R2_BUCKET`、`DB` 绑定、环境变量及已有分享链接，无需手动迁移数据库。

---

## 项目结构

```text
R2-Cloud-Drive-Mono/
├── worker.js          # 主程序（Cloudflare Worker 单文件，含前后端与静态资源路由）
├── README.MD          # 项目说明文档
├── TECHNICAL_DOC.MD   # 技术架构说明
├── API说明文档.MD      # 客户端与 API 对接文档
└── version.json       # 版本元数据（用于自动更新检查）
```

## 技术栈

- **运行时**：Cloudflare Workers
- **对象存储**：Cloudflare R2（支持多账号存储节点均衡扩容）
- **元数据与索引**：Cloudflare D1（虚拟路径映射、目录索引、剪贴板、分享与限流）
- **前端界面**：原生 HTML + CSS + JavaScript（极简单色调磨砂美学 + 内联 SVG 图标 + 纯前端 ZIP / QR 生成）

---

## Star History

<a href="https://www.star-history.com/#jolin1314joker/R2-Cloud-Drive-Mono&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=jolin1314joker/R2-Cloud-Drive-Mono&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=jolin1314joker/R2-Cloud-Drive-Mono&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=jolin1314joker/R2-Cloud-Drive-Mono&type=Date" />
 </picture>
</a>

---

## 许可协议

本项目采用 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)。

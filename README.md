# Resume Power Station

> 给大学生和求职者使用的免费 AI 简历优化与生成工具。上传简历、填写目标岗位，系统会完成简历解析、岗位匹配分析、优化建议、版本回显和 Markdown / Word / PDF 导出。

![License](https://img.shields.io/badge/license-MIT-green)
![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Vite-149eca)
![Backend](https://img.shields.io/badge/backend-Fastify%20%2B%20TypeScript-111827)
![Database](https://img.shields.io/badge/storage-MySQL%20%2B%20Redis-0f9f9a)

## 预览

### 首页

![首页](docs/images/home.png)

### 免费优化

![免费优化](docs/images/optimizer.png)

### 登录鉴权

![登录鉴权](docs/images/auth.png)

## 项目定位

Resume Power Station 不是一个简单的 Prompt 页面，而是一套前后端分离的简历处理系统：

- 前端负责上传、进度展示、表单交互、结果回显、编辑导出和一键生成简历体验。
- 后端负责登录注册、邮箱验证码、服务端次数校验、简历解析、AI 调用、历史记录、版本恢复和导出服务。
- 鉴权、免费次数、验证码频控都放在服务端校验，避免只靠前端状态导致接口被刷。

## 功能特性

- 账号体系：支持邮箱验证码注册登录、密码登录、找回密码。
- JWT 登录态：服务端签发 HttpOnly Cookie，三天未登录自动过期。
- 邮箱验证码：验证码存入 Redis，默认 5 分钟有效，支持邮箱与 IP 维度限流。
- 免费次数：每日免费次数由服务端根据用户身份实时计算。
- 简历解析：支持 PDF / Word / Markdown / TXT，PDF 使用坐标解析增强版面还原。
- AI 分析：兼容 OpenAI 格式接口，可接 DeepSeek、OpenAI 或中转网关。
- 流式进度：解析与优化支持 SSE 进度反馈，避免用户长时间空等。
- 历史记录：保存用户优化历史，支持查看、回显、恢复和归档。
- 一键生成：支持模板选择、AI 生成 Markdown 简历，并导出 Word / PDF。
- 导出能力：支持 Markdown、Word、PDF，适配 LapisCV 风格简历输出。

## 技术栈

| 模块 | 技术 |
| --- | --- |
| 前端 | React 19、Vite、TypeScript、Ant Design、Lucide React、Framer Motion |
| 后端 | Fastify、TypeScript、Prisma、Zod、Nodemailer |
| 数据 | MySQL、Redis |
| AI | OpenAI-compatible Chat Completions API |
| 文档导出 | Markdown、DOCX、PDF |

## 架构概览

```mermaid
flowchart LR
  User["用户浏览器"] --> Front["front: React + Vite"]
  Front --> API["back: Fastify API"]
  API --> MySQL["MySQL: 用户 / 简历 / 历史版本"]
  API --> Redis["Redis: 验证码 / 限流"]
  API --> SMTP["SMTP: 邮箱验证码"]
  API --> AI["OpenAI-compatible AI Provider"]
  API --> Export["Markdown / Word / PDF 导出"]
```

## 目录结构

```text
resume-power-station/
├─ front/          # React + Vite 前端应用
├─ back/           # Fastify + TypeScript 后端服务
├─ docs/images/    # README 截图资源
└─ README.md       # 仓库总览文档
```

## 快速开始

### 环境要求

- Node.js 20+
- MySQL 8+
- Redis 6+
- SMTP 邮箱服务，例如 163 邮箱授权码
- DeepSeek / OpenAI-compatible API Key

### 启动后端

```bash
cd back
npm install
copy .env.example .env
npm run prisma:generate
npm run prisma:push
npm run dev
```

后端默认监听 `http://localhost:3001`。

### 启动前端

```bash
cd front
npm install
copy .env.example .env
npm run dev
```

前端默认监听 `http://localhost:3000` 或 Vite 输出的本地端口。

## 配置说明

后端配置集中在 `back/.env.example`。实际部署时复制为 `.env` 并填写真实参数，`.env` 已被 `.gitignore` 忽略，不会提交到仓库。

关键配置包括：

- `DATABASE_URL`：MySQL 连接地址。
- `REDIS_URL`：Redis 连接地址。
- `JWT_SECRET`：JWT 签名密钥，生产环境必须替换为高强度随机串。
- `COOKIE_SECRET`：Cookie 签名密钥。
- `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`：邮箱验证码发送配置。
- `OPENAI_API_KEY` / `OPENAI_BASE_URL`：AI 服务商配置。
- `DAILY_OPTIMIZE_LIMIT`：普通用户每日免费优化次数。

## 常用命令

```bash
# 前端构建
cd front
npm run build

# 后端构建
cd back
npm run build

# Prisma Client 生成
cd back
npm run prisma:generate

# 同步数据库结构
cd back
npm run prisma:push
```

## 部署建议

- 前端使用静态资源部署，构建产物来自 `front/dist`。
- 后端以 Node.js 服务部署，建议使用 PM2、Docker 或系统服务守护进程。
- 生产环境必须启用 HTTPS，并将 Cookie `secure` 与 CORS 域名配置为真实线上域名。
- MySQL 与 Redis 不建议暴露公网端口。
- AI Key、SMTP 授权码、JWT 密钥等敏感参数只放在服务器 `.env` 中。

## 文档入口

- 前端说明：[front/README.md](front/README.md)
- 后端说明：[back/README.md](back/README.md)
- 后端接口文档：[back/docs/API.md](back/docs/API.md)
- 前后端数据契约：[back/docs/FRONTEND_DATA_CONTRACT.md](back/docs/FRONTEND_DATA_CONTRACT.md)
- 历史记录接口：[back/docs/HISTORY_API.md](back/docs/HISTORY_API.md)
- AI 性能优化记录：[back/docs/AI_OPTIMIZATION_PERFORMANCE.md](back/docs/AI_OPTIMIZATION_PERFORMANCE.md)

## 提交规范

提交日志遵循 Conventional Commits：

```text
<type>(<scope>): <subject>
```

示例：

```text
feat(auth): 完成邮箱验证码注册登录
fix(ai): 修复流式优化返回格式异常
docs(repo): 重写仓库首页文档
```

## 许可

本项目按仓库实际 License 文件为准。若用于二次开发，请保留相关开源组件与第三方模板的许可说明。

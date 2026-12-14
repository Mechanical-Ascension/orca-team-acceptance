# Orca 共同作品验收项目

独立的 Vite 前端 + Node 24 后端，用于 A1 组长、A2 组员在协作版 Orca 中协同修改、审批和预览。仅含合成数据，不实现聊天、审批或标注平台。

## 本地运行

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

默认 `http://127.0.0.1:19280`。Node HTTP 与 Vite/HMR 使用同一端口；`PORT`、`HOST` 可由运行环境设置。通过原生代理访问自定义域名时，将域名加入逗号分隔的 `PREVIEW_ALLOWED_HOSTS`；不要使用允许所有域名的配置。

```sh
npm test
npm run build
npm start
```

生产模式必须已有 `dist/index.html` 和 `dist/release.json`，否则拒绝启动。构建结果不提交到 Git。版本页 `/#version` 和 `GET /api/health` 显示实际运行模式、commit、部署 ID、构建与启动时间。本地尚未建立 Git 仓库时 commit 为 `null`，不会伪造提交。

## 双机协同验收

1. 两端打开同一个公网预览入口，分别添加 `?member=A1`、`?member=A2`。这些标签只是合成页面提示，不代表 Orca 成员身份。
2. A1 增加计数、输入备注和打开弹窗；A2 应保持自己的状态。分别切换 `#materials`、`#version` 和 `?view=details`，另一端画面不跟随。
3. 开发预览中修改 `src/version.js` 的版本或文案。两端自动 HMR 更新，已有备注、计数与弹窗保留，文档加载次数不增加；这是开发服务，不用静态截图代替。
4. 使用 Orca 原生 Grab/Annotate/Draw 检查卡片。query/hash 切换后旧标注应重新验证定位；共享、作者颜色与两个发送出口由 Orca 提供。
5. 在“资料”打开 Markdown、SVG 和 JSON。在“版本”读取后端，核对当前 commit 与原生部署记录。
6. 组员提交 PR，指定维护者批准并合并；CI 成功后由原生发布 controller 创建独立部署。部署成功才切换默认预览；失败继续保留旧版本。

正式部署使用构建产物；未合并开发预览使用 `npm run dev`，保留热更新。两种运行模式在版本页明确区分。

## 原生发布 controller 配置

已按现有 `PreviewReleasePolicy` 与 `controller-config.mjs` / `deployment-command.mjs` 对齐。controller 从固定提交创建原生 worktree，按顺序执行 `steps`，随后运行 `start`。命令必须使用已验证的**绝对可执行路径**和参数数组，不能填 shell 拼接字符串。

以下为项目命令片段；将 `/opt/node24/bin/node`、npm CLI 路径替换为服务器上已核验的 Node 24 安装路径。配置由运维侧保存，不放团队 token 或 GitHub 凭据进仓库。

```json
{
  "steps": [
    { "file": "/opt/node24/bin/node", "args": ["/opt/node24/lib/node_modules/npm/bin/npm-cli.js", "ci", "--ignore-scripts", "--no-audit", "--no-fund"] },
    { "file": "/opt/node24/bin/node", "args": ["--test", "test/server.test.mjs"] },
    { "file": "/opt/node24/bin/node", "args": ["scripts/build.mjs"] }
  ],
  "start": { "file": "/opt/node24/bin/node", "args": ["server/index.mjs"] }
}
```

worker 已提供 `PORT`、`HOST=127.0.0.1`、`ORCA_PREVIEW_ID`、`ORCA_PREVIEW_COMMIT`。构建把 commit 写入未跟踪的 `dist/release.json`；启动时若构建 commit 与部署 commit 不符则失败。服务根路径返回真实前端，`GET /api/health` 返回后端状态；原生部署代理仍负责可信的部署响应头与成员访问控制。

`PreviewReleasePolicy.checks` 应绑定本仓库第一次真实 CI 后读取的 check 名称 `acceptance` 和 GitHub App ID，不能编造 ID。维护者的 Orca membership 与 GitHub 用户 ID 也由真实身份核对。此目录尚未创建 Git 仓库、远程、PR 或服务器服务。

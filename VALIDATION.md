# 本地验证记录

2026-12-14（中国时间）。本目录尚未建立 Git 仓库、远程或服务器部署；这里只记录可复跑的本机验证。

- Node `24.24.0`、Vite `8.4.2`。
- 独立 `npm ci --ignore-scripts --no-audit --no-fund` 成功，安装 16 个包；`package-lock.json` 可用于干净安装。依赖目录是此项目自己的普通目录。
- `node --test test/server.test.mjs`：2 项通过。真实 HTTP 检查部署身份、静态输出、API 方法、目录越界和错误 commit；缺少构建产物时拒绝生产启动。
- `node scripts/build.mjs`：生产构建成功。没有项目 Git 提交时 `dist/release.json.commit=null`。
- 生产 HTTP 冒烟：根页、`GET /api/health`、资料清单和三个资料文件均成功。
- 两个独立 headless Edge context 访问同一真实 Node/Vite 服务：A1 计数/备注/弹窗不改变 A2；query/hash 路由互不跟随；修改 `src/version.js` 后两端 HMR 计数变为 1，文档加载次数保持 1，A1 交互状态保留。
- HMR 验证后源码已恢复 `acceptance-r1`；验证浏览器与服务已关闭。

双页面验证脚本与原始结果保存在工作台的 `evidence/20261214-team-resume/verify-acceptance-project.mjs`、`acceptance-project-result.json` 和 `acceptance-project-browser.log`。这些本机检查不替代真实 A1/A2 公网、维护者批准、GitHub CI、原生自动发布或真实 Bot 验收。

import './style.css'
import { WORK_VERSION, REVIEW_TEXT } from './version.js'

const previous = import.meta.hot?.data.state
const state = previous ?? { count: 0, note: '', dialog: false, hmrUpdates: 0, version: WORK_VERSION, reviewText: REVIEW_TEXT }
const controller = new AbortController()
if (!previous) {
  state.documentLoads = Number(sessionStorage.getItem('orca-acceptance-loads') || 0) + 1
  sessionStorage.setItem('orca-acceptance-loads', String(state.documentLoads))
}
const root = document.querySelector('#app')
if (!root.firstElementChild) root.innerHTML = `
  <main>
    <header><p class="eyebrow">ORCA · 多人协作验收作品</p><h1>同一份作品，各自浏览</h1>
      <p class="lead">前端、后端接口和项目资料来自同一个运行服务。</p>
      <div class="badges"><span id="member"></span><span>作品 <strong id="work-version"></strong></span>
      <span>HMR <strong id="hmr-count"></strong></span><span>文档加载 <strong id="document-loads"></strong></span></div>
    </header>
    <nav aria-label="作品页面"><a href="#overview">作品</a><a href="#materials">资料</a><a href="#version">版本</a></nav>
    <section id="overview"><article id="review-card"><p class="eyebrow">01 / 独立交互</p>
      <h2 id="review-title">前端交互卡片</h2><p id="review-text"></p>
      <div class="actions"><button id="increment">本页计数 +1</button><output id="counter">0</output>
      <button id="open-dialog" class="secondary">打开本页弹窗</button></div>
      <label for="note">本页备注</label><textarea id="note" rows="3" placeholder="例如：A1 检查留白，A2 检查接口"></textarea>
      <p class="hint">计数、备注、弹窗和路由仅属于当前页面。共同标注使用 Orca 原生入口。</p>
    </article><article><p class="eyebrow">02 / 查询路由</p><h2>同一路径，不同页面状态</h2>
      <div class="actions"><button id="query-overview" class="secondary">查询视图：概览</button><button id="query-details" class="secondary">查询视图：详情</button></div>
      <p id="query-view"></p><code id="current-route"></code></article></section>
    <section id="materials" hidden><article><h2>共同资料与作品</h2>
      <ul><li><a href="/shared/project-note.md">项目说明 Markdown</a></li><li><a href="/shared/sample-work.svg">作品 SVG</a></li><li><a href="/shared/api-contract.json">后端接口约定 JSON</a></li></ul>
      <img src="/shared/sample-work.svg" width="720" height="240" alt="合成作品：前端、后端与资料三个模块"></article></section>
    <section id="version" hidden><article><h2>当前实际运行版本</h2><button id="refresh-health" class="secondary">重新读取后端</button>
      <p id="health-status" role="status">尚未读取</p><pre id="health-result"></pre>
      <p class="hint">正式预览以部署 commit 和部署 ID 为准；开发模式保留真实热更新。</p></article></section>
    <footer>验收内容均为合成数据。此作品不包含账号、聊天、任务或审批平台。</footer>
    <dialog id="local-dialog"><h2>当前页面的弹窗</h2><p>其他成员的页面应保持自己的状态。</p><button id="close-dialog">关闭弹窗</button></dialog>
  </main>`

const element = (id) => document.getElementById(id)
const listen = (target, name, action) => target.addEventListener(name, action, { signal: controller.signal })
function paint() {
  const params = new URLSearchParams(location.search)
  const member = params.get('member')?.slice(0, 30) || '访客'
  element('member').textContent = `${member} · 独立页面`
  element('work-version').textContent = state.version
  element('review-text').textContent = state.reviewText
  element('counter').textContent = String(state.count)
  element('note').value = state.note
  element('hmr-count').textContent = String(state.hmrUpdates)
  element('document-loads').textContent = String(state.documentLoads)
  const selected = ['materials', 'version'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview'
  for (const name of ['overview', 'materials', 'version']) element(name).hidden = name !== selected
  document.querySelectorAll('nav a').forEach((link) => link.setAttribute('aria-current', link.hash === `#${selected}` ? 'page' : 'false'))
  element('query-view').textContent = params.get('view') === 'details' ? '当前为详情视图：检查同 selector 在不同查询路由中的标注定位。' : '当前为概览视图。'
  element('current-route').textContent = `${location.pathname}${location.search}${location.hash}`
  const dialog = element('local-dialog')
  if (state.dialog && !dialog.open) dialog.showModal()
  if (!state.dialog && dialog.open) dialog.close()
}
function queryView(view) {
  const url = new URL(location.href)
  url.searchParams.set('view', view)
  history.pushState({}, '', url)
  paint()
}
async function readHealth() {
  element('health-status').textContent = '正在读取后端'
  try {
    const response = await fetch('/api/health', { cache: 'no-store', signal: controller.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    element('health-result').textContent = JSON.stringify(await response.json(), null, 2)
    element('health-status').textContent = '后端健康检查成功'
  } catch (error) {
    if (error.name !== 'AbortError') element('health-status').textContent = `读取失败：${error.message}`
  }
}
listen(element('increment'), 'click', () => { state.count++; paint() })
listen(element('note'), 'input', (event) => { state.note = event.target.value })
listen(element('open-dialog'), 'click', () => { state.dialog = true; paint() })
listen(element('close-dialog'), 'click', () => { state.dialog = false; paint() })
listen(element('local-dialog'), 'cancel', () => { state.dialog = false })
listen(element('local-dialog'), 'close', () => { state.dialog = false })
listen(element('query-overview'), 'click', () => queryView('overview'))
listen(element('query-details'), 'click', () => queryView('details'))
listen(element('refresh-health'), 'click', readHealth)
listen(window, 'hashchange', paint)
listen(window, 'popstate', paint)
paint()
if (!previous) readHealth()
if (import.meta.hot) {
  import.meta.hot.data.state = state
  import.meta.hot.accept('./version.js', (next) => {
    if (!next) return
    state.version = next.WORK_VERSION
    state.reviewText = next.REVIEW_TEXT
    state.hmrUpdates++
    paint()
  })
  import.meta.hot.dispose(() => controller.abort())
}

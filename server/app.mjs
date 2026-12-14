import { createServer } from 'node:http'
import { readFile, realpath, stat } from 'node:fs/promises'
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png' }

export async function createPreviewServer({ development = false, root = projectRoot, environment = process.env } = {}) {
  const deploymentId = environment.ORCA_PREVIEW_ID || null
  const requestedCommit = environment.ORCA_PREVIEW_COMMIT || null
  if (deploymentId && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(deploymentId)) throw new Error('Invalid deployment ID')
  if (requestedCommit && !/^[a-f0-9]{40}$/.test(requestedCommit)) throw new Error('Invalid deployment commit')
  const release = development ? { commit: requestedCommit, builtAt: null } : JSON.parse(await readFile(join(root, 'dist/release.json'), 'utf8'))
  if (requestedCommit && release.commit !== requestedCommit) throw new Error('Built commit does not match deployment commit')
  if (!development) await stat(join(root, 'dist/index.html'))
  const staticRoot = development ? null : await realpath(join(root, 'dist'))
  const startedAt = new Date().toISOString()
  let vite
  const server = createServer((request, response) => { void handle(request, response).catch(() => { response.writeHead(500); response.end('Preview request failed') }) })
  function json(response, status, data) {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    response.end(JSON.stringify(data))
  }
  async function handle(request, response) {
    if (deploymentId) response.setHeader('x-orca-preview-deployment', deploymentId)
    if (release.commit) response.setHeader('x-orca-preview-commit', release.commit)
    response.setHeader('x-content-type-options', 'nosniff')
    const url = new URL(request.url || '/', 'http://127.0.0.1')
    if (url.pathname.startsWith('/api/')) {
      if (request.method !== 'GET') { response.setHeader('allow', 'GET'); return json(response, 405, { error: 'GET required' }) }
      if (url.pathname === '/api/health') return json(response, 200, { ok: true, service: 'orca-team-preview-acceptance', mode: development ? 'development' : 'production', deploymentId, commit: release.commit, builtAt: release.builtAt, startedAt })
      if (url.pathname === '/api/materials') return json(response, 200, { materials: ['/shared/project-note.md', '/shared/sample-work.svg', '/shared/api-contract.json'] })
      return json(response, 404, { error: 'Unknown API' })
    }
    if (vite) return vite.middlewares(request, response, () => { response.writeHead(404); response.end('Not found') })
    if (!['GET', 'HEAD'].includes(request.method)) { response.setHeader('allow', 'GET, HEAD'); response.writeHead(405); response.end(); return }
    let pathname
    try { pathname = decodeURIComponent(url.pathname) } catch { response.writeHead(400); response.end(); return }
    if (pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').some((part) => part === '..' || part.startsWith('.'))) { response.writeHead(403); response.end(); return }
    const target = join(staticRoot, pathname === '/' ? 'index.html' : pathname)
    try {
      const actual = await realpath(target)
      const local = relative(staticRoot, actual)
      if (local.startsWith('..') || isAbsolute(local) || !(await stat(actual)).isFile()) { response.writeHead(403); response.end(); return }
      const bytes = await readFile(actual)
      response.writeHead(200, { 'content-type': contentTypes[extname(actual)] || 'application/octet-stream', 'content-length': bytes.length, 'cache-control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-store' })
      response.end(request.method === 'HEAD' ? undefined : bytes)
    } catch (error) {
      if (['ENOENT', 'ENOTDIR'].includes(error.code)) { response.writeHead(404); response.end('Not found'); return }
      throw error
    }
  }
  if (development) {
    const { createServer: createViteServer } = await import('vite')
    vite = await createViteServer({ root, configFile: false, server: { middlewareMode: true, allowedHosts: (environment.PREVIEW_ALLOWED_HOSTS || '').split(',').filter(Boolean), hmr: { server } }, appType: 'spa' })
  }
  return {
    server,
    async listen(port = 19280, host = '127.0.0.1') {
      await new Promise((done, fail) => { server.once('error', fail); server.listen(port, host, () => { server.off('error', fail); done() }) })
      return `http://${host}:${server.address().port}`
    },
    async close() {
      await vite?.close()
      server.closeAllConnections()
      if (server.listening) await new Promise((done, fail) => server.close((error) => error ? fail(error) : done()))
    }
  }
}

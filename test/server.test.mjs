import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createPreviewServer } from '../server/app.mjs'

test('serves a matching release over real HTTP and keeps application source outside the preview', async () => {
  const root = await mkdtemp(join(tmpdir(), 'orca-preview-http-'))
  const commit = 'a'.repeat(40)
  const deploymentId = 'b2028fd5-746a-4899-a31d-446fbaea76d9'
  let app
  try {
    await mkdir(join(root, 'dist'))
    await writeFile(join(root, 'dist/index.html'), '<h1>Synthetic release</h1>')
    await writeFile(join(root, 'dist/release.json'), JSON.stringify({ commit, builtAt: '2026-12-14T00:00:00.000Z' }))
    await writeFile(join(root, 'private.txt'), 'must not be served')
    app = await createPreviewServer({ root, environment: { ORCA_PREVIEW_ID: deploymentId, ORCA_PREVIEW_COMMIT: commit } })
    const origin = await app.listen(0)
    const response = await fetch(origin)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('x-orca-preview-deployment'), deploymentId)
    assert.equal(response.headers.get('x-orca-preview-commit'), commit)
    assert.match(await response.text(), /Synthetic release/)
    const health = await (await fetch(`${origin}/api/health`)).json()
    assert.equal(health.ok, true)
    assert.equal(health.commit, commit)
    assert.equal(health.mode, 'production')
    assert.equal((await fetch(`${origin}/api/health`, { method: 'POST' })).status, 405)
    assert.equal((await fetch(`${origin}/api/missing`)).status, 404)
    assert.equal((await fetch(`${origin}/private.txt`)).status, 404)
    assert.equal((await fetch(`${origin}/%2e%2e%2fprivate.txt`)).status, 403)
    assert.equal((await fetch(`${origin}/.env`)).status, 403)
    await assert.rejects(createPreviewServer({ root, environment: { ORCA_PREVIEW_COMMIT: 'b'.repeat(40) } }), /does not match/)
  } finally {
    await app?.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('does not report a ready production server without built frontend output', async () => {
  const root = await mkdtemp(join(tmpdir(), 'orca-preview-empty-'))
  try { await assert.rejects(createPreviewServer({ root, environment: {} }), { code: 'ENOENT' }) }
  finally { await rm(root, { recursive: true, force: true }) }
})

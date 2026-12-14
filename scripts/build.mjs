import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { build } from 'vite'
import { projectRoot } from '../server/app.mjs'

let commit = process.env.ORCA_PREVIEW_COMMIT || process.env.GITHUB_SHA || null
if (!commit) {
  try {
    const gitRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (resolve(gitRoot) === projectRoot) commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {}
}
if (commit && !/^[a-f0-9]{40}$/.test(commit)) throw new Error('Invalid build commit')
await build({ root: projectRoot, configFile: false })
await writeFile(join(projectRoot, 'dist/release.json'), JSON.stringify({ commit, builtAt: new Date().toISOString() }, null, 2))

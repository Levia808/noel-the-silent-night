import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const cli = path.join(root, 'node_modules', 'gltfpack', 'cli.js')
for (const lod of ['high', 'low']) {
  const input = path.join(root, '.work', 'terrain', `alpine-ranges-${lod}.glb`)
  const output = path.join(root, 'public', `alpine-ranges-${lod}.glb`)
  execFileSync(process.execPath, [cli, '-i', input, '-o', output, '-cc', '-vp', '16', '-si', lod === 'high' ? '0.29' : '0.25', '-se', '0.00022'], { stdio: 'inherit' })
}

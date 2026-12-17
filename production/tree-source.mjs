import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three/webgpu'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { fir, starGeometry } = await server.ssrLoadModule('/src/scene/fir.ts')
  const { signals } = await server.ssrLoadModule('/src/scene/common.ts')
  const { tree } = fir(
    new T.Scene(),
    { fir: new T.Texture(), bark: new T.Texture(), powder: new T.Texture() },
    signals(),
    2,
  )
  const star = new T.Mesh(starGeometry())
  star.position.y = 13.08
  star.scale.set(0.82, 1.04, 0.69)
  tree.add(star)
  const parts = [
    'Trunk',
    'Boughs',
    'Branches',
    'Cable',
    'Hooks',
    'Caps',
    'Tinsel',
    'Snow',
    'Needles',
    'Gold',
    'Gold II',
    'Silver',
    'Glass',
    'Crystal',
    'Finials',
    'Bells',
    'Stars',
    'Lights',
    'Crown',
  ]
  if (tree.children.length !== parts.length) throw Error('Update the Blender part map')
  mkdirSync('.work', { recursive: true })
  const data = tree.children.map((mesh, i) => {
    const g = mesh.geometry
    mesh.updateMatrix()
    return {
      name: parts[i],
      vertices: Array.from(g.attributes.position.array),
      uv: Array.from(g.attributes.uv?.array ?? []),
      faces: g.index
        ? Array.from(g.index.array)
        : Array.from({ length: g.attributes.position.count }, (_, i) => i),
      transforms: Array.from(mesh.instanceMatrix?.array ?? mesh.matrix.elements),
    }
  })
  writeFileSync('.work/tree.json', JSON.stringify(data))
} finally {
  await server.close()
}

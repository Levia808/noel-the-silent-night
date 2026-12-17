import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const files = readdirSync('public',{recursive:true,encoding:'utf8'}).sort()
  .filter(p=>/\.(glb|hdr|webp|png|bin)$/.test(p) && p!=='reflection.webp')
const assets=Object.fromEntries(files.map(p=>{
  const data=readFileSync('public/'+p)
  return [p.replaceAll('\\','/'),{size:data.length,sha:createHash('sha256').update(data).digest('hex')}]
}))
export default defineConfig({
  base: './', define:{__NOEL_ASSETS__:JSON.stringify(assets)},
  build: { emptyOutDir: true, chunkSizeWarningLimit: 1600 },
})
